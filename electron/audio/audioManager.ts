let microphoneStream: any = null;
let audioContext: any = null;

export async function getAudioDevices() {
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

export async function selectMicrophone(deviceId: any) {
  if (microphoneStream) {
    microphoneStream.getTracks().forEach((track: any) => track.stop());
  }

  microphoneStream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId === "default" ? true : { deviceId: { exact: deviceId } },
  });

  return microphoneStream;
}

export async function selectOutputDevice(deviceId: any) {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  if (!audioContext.setSinkId) {
    throw new Error("Output device selection is unsupported");
  }

  await audioContext.setSinkId(deviceId === "default" ? "" : deviceId);
  return audioContext;
}

export async function playTestSound() {
  if (!audioContext) {
    audioContext = new AudioContext();
  }

  await audioContext.resume();

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.frequency.value = 440;
  gain.gain.value = 0.15;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();

  oscillator.stop(audioContext.currentTime + 0.5);
}
