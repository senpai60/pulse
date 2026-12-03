type SinkAwareAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

let context: AudioContext | null = null;
let masterGain: GainNode | null = null;

let micStream: MediaStream | null = null;
let micSource: MediaStreamAudioSourceNode | null = null;
let micGain: GainNode | null = null;

let isRunning = false;

// Create ONE persistent audio context
function getAudioContext() {
  if (!context) {
    context = new AudioContext({
      latencyHint: "interactive",
    });

    masterGain = context.createGain();
    masterGain.gain.value = 1;

    masterGain.connect(context.destination);
  }

  return context;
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

// Capture microphone and connect it to mixer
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

  // Capture new microphone first
  const newStream = await navigator.mediaDevices.getUserMedia({
    audio: constraints,
  });

  const newSource = audio.createMediaStreamSource(newStream);
  const newGain = audio.createGain();

  newGain.gain.value = 1;

  newSource.connect(newGain);
  newGain.connect(masterGain!);

  // Disconnect old microphone only after new one works
  micSource?.disconnect();
  micStream?.getTracks().forEach((track) => track.stop());

  micStream = newStream;
  micSource = newSource;
  micGain = newGain;

  return newStream;
}

// Route mixer to selected output
export async function changeOutputDevice(deviceId: string) {
  const audio = getAudioContext();
  const sinkContext = audio as SinkAwareAudioContext;

  if (!sinkContext.setSinkId) {
    throw new Error("Output selection is unsupported");
  }

  await sinkContext.setSinkId(deviceId === "default" ? "" : deviceId);
}

// Play a sound through the SAME mixer
export async function playSound(file: File) {
  const audio = getAudioContext();

  await audio.resume();

  const buffer = await file.arrayBuffer();
  const decoded = await audio.decodeAudioData(buffer);

  const source = audio.createBufferSource();

  source.buffer = decoded;
  source.connect(masterGain!);

  source.onended = () => {
    source.disconnect();
  };

  source.start();

  return source;
}

// Test the selected output
export async function playTestSound() {
  const audio = getAudioContext();

  await audio.resume();

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.frequency.value = 440;
  gain.gain.value = 0.12;

  oscillator.connect(gain);
  gain.connect(masterGain!);

  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };

  oscillator.start();
  oscillator.stop(audio.currentTime + 0.5);
}

// Microphone volume
export function setMicrophoneVolume(value: number) {
  if (!context || !micGain) return;

  micGain.gain.setTargetAtTime(value, context.currentTime, 0.01);
}

// Stop microphone and all active sounds
export async function stopAudioEngine() {
  if (micSource) {
    micSource.disconnect();
    micSource = null;
  }

  micStream?.getTracks().forEach((track) => track.stop());
  micStream = null;
  micGain = null;

  if (context) {
    await context.close();
    context = null;
    masterGain = null;
  }

  isRunning = false;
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
