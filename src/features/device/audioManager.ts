type SinkAwareAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

let microphoneStream: MediaStream | null = null;
let audioContext: AudioContext | null = null;

export interface AudioDeviceList {
  inputs: MediaDeviceInfo[];
  outputs: MediaDeviceInfo[];
}

export async function getAudioDevices(): Promise<AudioDeviceList> {
  const permissionStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
  });

  permissionStream.getTracks().forEach((track) => track.stop());

  const devices = await navigator.mediaDevices.enumerateDevices();

  return {
    inputs: devices.filter((de) => de.kind === "audioinput"),
    outputs: devices.filter((de) => de.kind === "audiooutput"),
  };
}

export async function selectMicrophone(deviceId: string): Promise<MediaStream> {
  if (microphoneStream) {
    microphoneStream.getTracks().forEach((track) => track.stop());
  }

  microphoneStream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId === "default" ? true : { deviceId: { exact: deviceId } },
  });

  return microphoneStream;
}

export async function selectOutputDevice(
  deviceId: string,
): Promise<AudioContext> {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  const sinkContext = audioContext as SinkAwareAudioContext;

  if (typeof sinkContext.setSinkId !== "function") {
    throw new Error(
      "Output device selection is unsupported in this Chromium version",
    );
  }

  await sinkContext.setSinkId(deviceId === "default" ? "" : deviceId);
  return audioContext;
}

export async function playTestSound(): Promise<void> {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.frequency.value = 440;
  gain.gain.value = 0.15;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.5);

  // Clean up nodes after playback ends
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}
