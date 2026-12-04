import { createMeterBuffer, readAnalyserLevel } from "./audioMeter";

type SinkAwareAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export interface ActivePadPlayback {
  id: string;
  duration: number;
  currentTime: number;
  progress: number;
}

interface InternalPadPlayback {
  id: string;
  source: AudioBufferSourceNode;
  buffer: AudioBuffer;
  startedAt: number;
  offset: number;
}

const SAMPLE_RATE = 48000;

let context: AudioContext | null = null;
let masterGain: GainNode | null = null;
let soundboardGain: GainNode | null = null;
let micGain: GainNode | null = null;

let outputAnalyser: AnalyserNode | null = null;
let outputMeterBuffer: ReturnType<typeof createMeterBuffer> | null = null;

let micStream: MediaStream | null = null;
let micSource: MediaStreamAudioSourceNode | null = null;
let inputAnalyser: AnalyserNode | null = null;
let inputMeterBuffer: ReturnType<typeof createMeterBuffer> | null = null;

let isRunning = false;
let currentOutputDeviceId = "default";

const decodedBufferCache = new Map<string, AudioBuffer>();
const activePadPlaybacks = new Map<string, InternalPadPlayback>();

// Create ONE persistent 48 kHz AudioContext and central mixer bus:
// [micGain] ────────┐
//                   ├──▶ [masterGain] ──▶ [outputAnalyser] ──▶ destination
// [soundboardGain] ─┘
function getAudioContext(): AudioContext {
  if (!context) {
    context = new AudioContext({
      latencyHint: "interactive",
      sampleRate: SAMPLE_RATE,
    });

    masterGain = context.createGain();
    masterGain.gain.value = 1;

    soundboardGain = context.createGain();
    soundboardGain.gain.value = 1;

    micGain = context.createGain();
    micGain.gain.value = 1;

    outputAnalyser = context.createAnalyser();
    outputAnalyser.fftSize = 256;
    outputAnalyser.smoothingTimeConstant = 0.65;
    outputMeterBuffer = createMeterBuffer(outputAnalyser);

    soundboardGain.connect(masterGain);
    micGain.connect(masterGain);
    masterGain.connect(outputAnalyser);
    masterGain.connect(context.destination);

    if (currentOutputDeviceId !== "default") {
      void applyOutputDevice(context, currentOutputDeviceId).catch(() => {});
    }
  }

  return context;
}

async function applyOutputDevice(audio: AudioContext, deviceId: string) {
  const sinkContext = audio as SinkAwareAudioContext;
  if (typeof sinkContext.setSinkId !== "function") {
    throw new Error("Output selection is unsupported");
  }

  await sinkContext.setSinkId(deviceId === "default" ? "" : deviceId);
}

// Start the complete audio engine
export async function startAudioEngine(
  inputDeviceId: string,
  outputDeviceId: string,
) {
  const audio = getAudioContext();

  await audio.resume();

  await changeOutputDevice(outputDeviceId);
  await changeInputDevice(inputDeviceId);

  isRunning = true;

  return {
    sampleRate: audio.sampleRate,
    baseLatency: audio.baseLatency,
    outputLatency: audio.outputLatency ?? null,
  };
}

// Capture microphone and connect it to the mic GainNode on the mixer
export async function changeInputDevice(deviceId: string) {
  const audio = getAudioContext();

  const constraints: MediaTrackConstraints = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  };

  if (deviceId !== "default") {
    constraints.deviceId = { exact: deviceId };
  }

  const newStream = await navigator.mediaDevices.getUserMedia({
    audio: constraints,
  });

  const newSource = audio.createMediaStreamSource(newStream);
  const newAnalyser = audio.createAnalyser();

  newAnalyser.fftSize = 256;
  newAnalyser.smoothingTimeConstant = 0.65;

  newSource.connect(micGain!);
  micGain!.connect(newAnalyser);

  // Disconnect old microphone only after new one works
  micSource?.disconnect();
  inputAnalyser?.disconnect();
  micStream?.getTracks().forEach((track) => track.stop());

  micStream = newStream;
  micSource = newSource;
  inputAnalyser = newAnalyser;
  inputMeterBuffer = createMeterBuffer(newAnalyser);

  return newStream;
}

// Route central master mixer to selected output
export async function changeOutputDevice(deviceId: string) {
  currentOutputDeviceId = deviceId || "default";
  const audio = getAudioContext();
  await applyOutputDevice(audio, currentOutputDeviceId);
}

async function decodeSoundBytes(
  id: string,
  bytes: Uint8Array,
): Promise<AudioBuffer> {
  const cached = decodedBufferCache.get(id);
  if (cached) return cached;

  const audio = getAudioContext();
  // Copy slice so decodeAudioData detaches only a fresh ArrayBuffer.
  const arrayBuffer = bytes.slice().buffer;
  const decoded = await audio.decodeAudioData(arrayBuffer);

  decodedBufferCache.set(id, decoded);
  return decoded;
}

function startBufferNode(
  id: string,
  buffer: AudioBuffer,
  offsetSeconds: number,
  onEndedCallback?: (endedId: string) => void,
): number {
  const audio = getAudioContext();

  const previous = activePadPlaybacks.get(id);
  if (previous) {
    activePadPlaybacks.delete(id);
    previous.source.onended = null;
    try {
      previous.source.stop();
    } catch {
      // Ignore already-stopped source
    }
    previous.source.disconnect();
  }

  const clampedOffset = Math.max(0, Math.min(offsetSeconds, buffer.duration));
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(soundboardGain!);

  const entry: InternalPadPlayback = {
    id,
    source,
    buffer,
    startedAt: audio.currentTime,
    offset: clampedOffset,
  };

  activePadPlaybacks.set(id, entry);

  source.onended = () => {
    const current = activePadPlaybacks.get(id);
    if (current?.source === source) {
      activePadPlaybacks.delete(id);
      source.disconnect();
      onEndedCallback?.(id);
    }
  };

  source.start(0, clampedOffset);
  return buffer.duration;
}

// Zero-latency soundboard pad playback via AudioBufferSourceNode
export async function playSoundPad(
  id: string,
  bytes?: Uint8Array,
  onEndedCallback?: (endedId: string) => void,
  options?: { exclusive?: boolean },
): Promise<{ duration: number }> {
  const audio = getAudioContext();

  if (audio.state === "suspended") {
    await audio.resume();
  }

  let buffer = decodedBufferCache.get(id);
  if (!buffer) {
    if (!bytes) {
      throw new Error("Audio data is required to decode pad");
    }
    buffer = await decodeSoundBytes(id, bytes);
  }

  if (options?.exclusive) {
    for (const activeId of Array.from(activePadPlaybacks.keys())) {
      if (activeId !== id) {
        stopSoundPad(activeId);
      }
    }
  }

  const duration = startBufferNode(id, buffer, 0, onEndedCallback);
  return { duration };
}

export function hasDecodedPadBuffer(id: string): boolean {
  return decodedBufferCache.has(id);
}

export function evictDecodedPadBuffer(id: string): void {
  stopSoundPad(id);
  decodedBufferCache.delete(id);
}

export function seekSoundPad(
  id: string,
  progress: number,
  onEndedCallback?: (endedId: string) => void,
): number | null {
  const entry = activePadPlaybacks.get(id);
  if (!entry) return null;

  const clamped = Math.max(0, Math.min(1, progress));
  const nextOffset = clamped * entry.buffer.duration;

  startBufferNode(id, entry.buffer, nextOffset, onEndedCallback);
  return nextOffset;
}

export function stopSoundPad(id: string): void {
  const entry = activePadPlaybacks.get(id);
  if (!entry) return;

  activePadPlaybacks.delete(id);
  entry.source.onended = null;
  try {
    entry.source.stop();
  } catch {
    // Ignore already-stopped source
  }
  entry.source.disconnect();
}

export function stopAllSoundPads(): void {
  for (const id of Array.from(activePadPlaybacks.keys())) {
    stopSoundPad(id);
  }
}

export function getActivePadPlaybacks(): Record<string, ActivePadPlayback> {
  if (!context) return {};

  const now = context.currentTime;
  const snapshot: Record<string, ActivePadPlayback> = {};

  for (const [id, entry] of activePadPlaybacks.entries()) {
    const duration = entry.buffer.duration;
    const currentTime = Math.min(
      duration,
      Math.max(0, entry.offset + (now - entry.startedAt)),
    );
    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

    snapshot[id] = {
      id,
      duration,
      currentTime,
      progress,
    };
  }

  return snapshot;
}

// Test the selected output via soundboard bus
export async function playTestSound() {
  const audio = getAudioContext();

  await audio.resume();

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.frequency.value = 440;
  gain.gain.value = 0.12;

  oscillator.connect(gain);
  gain.connect(soundboardGain!);

  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };

  oscillator.start();
  oscillator.stop(audio.currentTime + 0.5);
}

// Separate GainNode volume controls
export function setMicrophoneVolume(value: number) {
  if (!context || !micGain) return;
  micGain.gain.setTargetAtTime(value, context.currentTime, 0.01);
}

export function setSoundboardVolume(value: number) {
  if (!context || !soundboardGain) return;
  soundboardGain.gain.setTargetAtTime(value, context.currentTime, 0.01);
}

export function setMasterVolume(value: number) {
  if (!context || !masterGain) return;
  masterGain.gain.setTargetAtTime(value, context.currentTime, 0.01);
}

// Stop microphone input (keep central mixer available for pads)
export async function stopAudioEngine() {
  if (micSource) {
    micSource.disconnect();
    micSource = null;
  }

  inputAnalyser?.disconnect();
  micStream?.getTracks().forEach((track) => track.stop());
  micStream = null;
  inputAnalyser = null;
  inputMeterBuffer = null;

  isRunning = false;
}

export function getEngineSignalLevels(): { input: number; output: number } {
  return {
    input:
      isRunning && inputAnalyser && inputMeterBuffer
        ? readAnalyserLevel(inputAnalyser, inputMeterBuffer)
        : 0,
    output:
      outputAnalyser && outputMeterBuffer
        ? readAnalyserLevel(outputAnalyser, outputMeterBuffer)
        : 0,
  };
}

export function isAudioEngineRunning() {
  return isRunning;
}

export function getAudioLatency() {
  if (!context) return null;

  return {
    sampleRate: context.sampleRate,
    baseLatency: context.baseLatency,
    outputLatency: context.outputLatency ?? null,
  };
}

export function getMasterBusNode(): GainNode | null {
  return masterGain;
}
