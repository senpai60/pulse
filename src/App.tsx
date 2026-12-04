import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { useDeviceContext } from "./context/DeviceContext";
import { DeviceDropdown } from "./components/DeviceDropdown";
import { useSoundboard } from "./features/soundboards/hooks/useSoundboard";

import {
  startAudioEngine,
  changeInputDevice,
  changeOutputDevice,
  stopAudioEngine,
  getEngineSignalLevels,
} from "./features/device/audioEngine";
import SoundPad from "./features/soundboards/componenets/SoundPad";

const App = () => {
  const { getDevices, inputDevices, outputDevices } = useDeviceContext();
  const [selectedInputId, setSelectedInputId] = useState("default");
  const [selectedOutputId, setSelectedOutputId] = useState("default");

  const {
    pads,
    playingId,
    importSounds,
    renameSound,
    deleteSound,
    playPad,
    seekPad,
    stopAll,
    getPadOutputLevel,
  } = useSoundboard(selectedOutputId);

  const [isMaximized, setIsMaximized] = useState(false);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);

  useEffect(() => {
    const controls = window.windowControls;
    if (!controls) return;

    void controls.isMaximized().then(setIsMaximized);
    return controls.onMaximizedChange(setIsMaximized);
  }, []);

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

  const handleRenamePad = async (id: string, newName: string) => {
    try {
      setError(null);
      const updated = await renameSound(id, newName);
      setStatus(`Renamed to "${updated.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename sound");
      throw err;
    }
  };

  const handleDeletePad = async (id: string) => {
    try {
      setError(null);
      await deleteSound(id);
      setStatus("Sound deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete sound");
      throw err;
    }
  };

  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [engineRunning, setEngineRunning] = useState(false);

  useEffect(() => {
    if (!engineRunning && !playingId) {
      setInputLevel(0);
      setOutputLevel(0);
      return;
    }

    let frameId = 0;

    const updateMeters = () => {
      const engineLevels = getEngineSignalLevels();
      const padOutput = getPadOutputLevel();
      const nextInput = engineLevels.input;
      const nextOutput = Math.max(engineLevels.output, padOutput);

      setInputLevel((prev) =>
        nextInput >= prev ? nextInput : prev * 0.78 < 1 ? 0 : prev * 0.78,
      );
      setOutputLevel((prev) =>
        nextOutput >= prev ? nextOutput : prev * 0.78 < 1 ? 0 : prev * 0.78,
      );

      frameId = window.requestAnimationFrame(updateMeters);
    };

    frameId = window.requestAnimationFrame(updateMeters);
    return () => window.cancelAnimationFrame(frameId);
  }, [engineRunning, playingId, getPadOutputLevel]);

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

          <div className="window-controls" aria-label="Window controls">
            <button
              type="button"
              className="win-btn"
              title="Minimize"
              aria-label="Minimize window"
              onClick={() => void window.windowControls?.minimize()}
            >
              <Minus size={13} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="win-btn"
              title={isMaximized ? "Restore" : "Maximize"}
              aria-label={isMaximized ? "Restore window" : "Maximize window"}
              onClick={() =>
                void window.windowControls
                  ?.toggleMaximize()
                  .then(setIsMaximized)
              }
            >
              {isMaximized ? (
                <Copy size={11} strokeWidth={2} />
              ) : (
                <Square size={11} strokeWidth={2} />
              )}
            </button>
            <button
              type="button"
              className="win-btn win-btn--close"
              title="Close"
              aria-label="Close window"
              onClick={() => void window.windowControls?.close()}
            >
              <X size={13} strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      <SoundPad
        pads={pads}
        onPlayPad={playPad}
        onSeekPad={seekPad}
        onRenamePad={handleRenamePad}
        onDeletePad={handleDeletePad}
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
            level={inputLevel}
            onSelect={handleSelectInput}
          />

          <DeviceDropdown
            tag="OUT"
            ariaLabel="Output device"
            devices={outputDevices}
            selectedId={selectedOutputId}
            fallbackLabel="Default Speakers"
            fallbackItemPrefix="Speaker"
            level={outputLevel}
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
            className="btn-dock"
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

          <button type="button" className="btn-stop" onClick={stopAll}>
            Stop All
            <span className="kbd">Esc</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default App;
