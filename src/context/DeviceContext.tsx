import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { getAudioDevices } from "../features/device/audioManager";

interface DeviceContextValue {
  inputDevices: MediaDeviceInfo[];
  outputDevices: MediaDeviceInfo[];
  microphone: MediaStream | null;
  audioOutput: AudioContext | null;
  getDevices: () => Promise<void>;
}

const deviceContext = createContext<DeviceContextValue | null>(null);

export const DeviceContextProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [microphone] = useState<MediaStream | null>(null);
  const [audioOutput] = useState<AudioContext | null>(null);

  const getDevices = useCallback(async () => {
    try {
      const devices = await getAudioDevices();
      setInputDevices(devices.inputs);
      setOutputDevices(devices.outputs);
    } catch (error) {
      console.error("Failed to fetch audio devices:", error);
    }
  }, []);

  return (
    <deviceContext.Provider
      value={{
        inputDevices,
        outputDevices,
        microphone,
        audioOutput,
        getDevices,
      }}
    >
      {children}
    </deviceContext.Provider>
  );
};

export const useDeviceContext = (): DeviceContextValue => {
  const context = useContext(deviceContext);
  if (!context) {
    throw new Error(
      "useDeviceContext must be used within a DeviceContextProvider",
    );
  }
  return context;
};
