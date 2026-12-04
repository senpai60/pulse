import { useEffect, useState } from "react";
import { RotateCw, Volume2 } from "lucide-react";
import { useDeviceContext } from "./context/DeviceContext";
import { DeviceDropdown } from "./components/DeviceDropdown";
import { useSoundboard } from "./features/soundboards/hooks/useSoundboard";

import {
  selectMicrophone,
  selectOutputDevice,
} from "./features/device/audioManager";

import {
  startAudioEngine,
  changeInputDevice,
  changeOutputDevice,
  playTestSound,
  playSound,
  stopAudioEngine,
  isAudioEngineRunning,
} from "./features/device/audioEngine";
import SoundPad from "./features/soundboards/componenets/SoundPad";

interface SoundPad {
  keybind: string;
  label: string;
  category: string;
  duration: string;
  bars: number[];
  active?: boolean;
}

const App = () => {
  const { getDevices, inputDevices, outputDevices } = useDeviceContext();
  const [selectedInputId, setSelectedInputId] = useState("default");
  const [selectedOutputId, setSelectedOutputId] = useState("default");

  const { pads, importSounds, playPad, stopAll } =
    useSoundboard(selectedOutputId);

  const handleImportSounds = async () => {
    try {
      setError(null);
      const added = await importSounds();
      if (added.length > 0) {
        setStatus(`Added ${added.length} sound${added.length > 1 ? "s" : ""}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import audio");
    }
  };

  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [engineRunning, setEngineRunning] = useState(false);

  const handleStartAudio = async () => {
    try {
      setError(null);
      setStatus("Starting audio engine...");

      await startAudioEngine(selectedInputId, selectedOutputId);

      setEngineRunning(true);
      setStatus("Audio engine running");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio startup failed");
    }
  };

  useEffect(() => {
    getDevices();

    const handleDeviceChange = () => getDevices();

    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener(
        "devicechange",
        handleDeviceChange,
      );
    };
  }, [getDevices]);

  const handleSelectInput = async (deviceId: string) => {
    setError(null);

    try {
      if (engineRunning) {
        await changeInputDevice(deviceId);
      }

      setSelectedInputId(deviceId);
      setStatus("Input updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Input failed");
    }
  };

  const handleSelectOutput = async (deviceId: string) => {
    setError(null);

    try {
      if (engineRunning) {
        await changeOutputDevice(deviceId);
      }

      setSelectedOutputId(deviceId);
      setStatus("Output updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Output failed");
    }
  };

  const handleTestOutput = async () => {
    setError(null);
    setStatus("Testing output...");
    try {
      await playTestSound();
      setStatus("Test tone played");
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Audio playback failed");
    }
  };

  const handleRefreshDevices = async () => {
    setError(null);
    setStatus("Refreshing...");
    try {
      await getDevices();
      setStatus("Devices updated");
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Failed to load devices");
    }
  };
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="app-brand">
            <span className="app-mark" aria-hidden="true">
              <span className="app-bars">
                <span />
                <span />
                <span />
              </span>
            </span>
            <span>
              pulse<span className="app-dot">.</span>
            </span>
          </div>

          <div className="bank-tabs" role="tablist" aria-label="Sound banks">
            <button
              type="button"
              className="bank-tab bank-tab--active"
              role="tab"
              aria-selected="true"
            >
              Main
            </button>
            <button
              type="button"
              className="bank-tab"
              role="tab"
              aria-selected="false"
            >
              Stream
            </button>
            <button
              type="button"
              className="bank-tab"
              role="tab"
              aria-selected="false"
            >
              SFX
            </button>
          </div>
        </div>

        <div className="topbar-right">
          <div className="search-pill" aria-hidden="true">
            <span className="search-pill-left">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <circle
                  cx="7"
                  cy="7"
                  r="4.75"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M10.5 10.5L13.5 13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>Search pads...</span>
            </span>
            <span className="kbd">⌘K</span>
          </div>

          <button
            onClick={handleImportSounds}
            type="button"
            className="btn-add"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M8 3V13M3 8H13"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            Add Sound
          </button>
        </div>
      </header>

      <SoundPad
        pads={pads}
        onPlayPad={playPad}
        onAddSound={handleImportSounds}
      />

      <footer className="dock">
        <div className="dock-left">
          <DeviceDropdown
            tag="IN"
            ariaLabel="Input device"
            devices={inputDevices}
            selectedId={selectedInputId}
            fallbackLabel="Default Mic"
            fallbackItemPrefix="Microphone"
            level={42}
            onSelect={handleSelectInput}
          />

          <DeviceDropdown
            tag="OUT"
            ariaLabel="Output device"
            devices={outputDevices}
            selectedId={selectedOutputId}
            fallbackLabel="Default Speakers"
            fallbackItemPrefix="Speaker"
            level={68}
            onSelect={handleSelectOutput}
          />
        </div>

        <div className="dock-right">
          {(error || status) && (
            <span
              className={
                error ? "dock-feedback dock-feedback--error" : "dock-feedback"
              }
              title={error ?? status ?? undefined}
            >
              {error ?? status}
            </span>
          )}

          <div className="volume-control" aria-label="Master volume">
            <span>VOL</span>
            <div className="volume-track">
              <div className="volume-fill" />
            </div>
            <span className="volume-value">76%</span>
          </div>

          <button
            type="button"
            onClick={async () => {
              if (engineRunning) {
                await stopAudioEngine();
                setEngineRunning(false);
                setStatus("Audio engine stopped");
              } else {
                await handleStartAudio();
              }
            }}
          >
            {engineRunning ? "Stop Audio" : "Start Audio"}
          </button>

          <button type="button" className="btn-stop">
            Stop All
            <span className="kbd">Esc</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default App;
