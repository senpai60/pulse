import { useEffect, useState } from "react";
import { RotateCw, Volume2 } from "lucide-react";
import { useDeviceContext } from "./context/DeviceContext";
import { DeviceDropdown } from "./components/DeviceDropdown";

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

interface SoundPad {
  keybind: string;
  label: string;
  category: string;
  duration: string;
  bars: number[];
  active?: boolean;
}

const PADS: SoundPad[] = [
  {
    keybind: "1",
    label: "808 Sub",
    category: "BASS",
    duration: "0.8s",
    bars: [5, 11, 8, 13, 6],
    active: true,
  },
  {
    keybind: "2",
    label: "Rimshot",
    category: "PERC",
    duration: "0.3s",
    bars: [4, 9, 5, 7, 3],
  },
  {
    keybind: "3",
    label: "Airhorn",
    category: "FX",
    duration: "1.4s",
    bars: [7, 12, 10, 11, 6],
  },
  {
    keybind: "4",
    label: "Chime",
    category: "UI",
    duration: "0.9s",
    bars: [3, 8, 12, 6, 4],
  },
  {
    keybind: "5",
    label: "Click",
    category: "UI",
    duration: "0.1s",
    bars: [6, 10, 4, 8, 5],
  },
  {
    keybind: "6",
    label: "Glitch",
    category: "FX",
    duration: "0.6s",
    bars: [9, 5, 12, 7, 10],
  },
  {
    keybind: "7",
    label: "Vinyl Stop",
    category: "FX",
    duration: "1.1s",
    bars: [4, 7, 6, 9, 5],
  },
  {
    keybind: "8",
    label: "Applause",
    category: "CROWD",
    duration: "2.4s",
    bars: [6, 10, 8, 11, 7],
  },
  {
    keybind: "Q",
    label: "Ping",
    category: "ALERT",
    duration: "0.4s",
    bars: [3, 9, 6, 5, 3],
  },
  {
    keybind: "W",
    label: "Whoosh",
    category: "TRANS",
    duration: "0.7s",
    bars: [4, 8, 12, 9, 4],
  },
  {
    keybind: "E",
    label: "Shutter",
    category: "SFX",
    duration: "0.2s",
    bars: [8, 12, 5, 9, 4],
  },
];

const App = () => {
  const { getDevices, inputDevices, outputDevices } = useDeviceContext();
  const [selectedInputId, setSelectedInputId] = useState("default");
  const [selectedOutputId, setSelectedOutputId] = useState("default");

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

          <button type="button" className="btn-add">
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

      <main className="workspace">
        <div className="workspace-inner">
          <div className="workspace-meta">
            <span className="workspace-meta-left">
              <span className="live-dot" aria-hidden="true" />
              BANK 01 · MAIN DECK
            </span>
            <span>11 / 12 PADS LOADED</span>
          </div>

          <section className="pad-grid" aria-label="Soundboard pads">
            {PADS.map((pad) => (
              <button
                key={pad.keybind}
                type="button"
                className={pad.active ? "pad pad--active" : "pad"}
              >
                <div className="pad-top">
                  <span className="pad-key">{pad.keybind}</span>
                  <span className="pad-wave" aria-hidden="true">
                    {pad.bars.map((height, idx) => (
                      <span key={idx} style={{ height: `${height}px` }} />
                    ))}
                  </span>
                </div>

                <div className="pad-bottom">
                  <span className="pad-title">{pad.label}</span>
                  <span className="pad-sub">
                    <span>{pad.category}</span>
                    <span>{pad.duration}</span>
                  </span>
                </div>

                {pad.active && (
                  <div className="pad-progress" aria-hidden="true">
                    <div className="pad-progress-fill" />
                  </div>
                )}
              </button>
            ))}

            <button type="button" className="pad pad--empty">
              <svg
                width="18"
                height="18"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 3V13M3 8H13"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>Drop audio</span>
            </button>
          </section>
        </div>
      </main>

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
