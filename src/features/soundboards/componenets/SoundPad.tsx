import React from "react";
import { SoundItem } from "../hooks/useSoundboard";

export interface PadViewModel extends SoundItem {
  keybind: string;
  category: string;
  duration: string;
  bars: number[];
  active: boolean;
}

interface SoundPadProps {
  pads: PadViewModel[];
  onPlayPad: (sound: SoundItem) => void;
  onAddSound: () => void;
}

const SoundPad: React.FC<SoundPadProps> = ({ pads, onPlayPad, onAddSound }) => {
  return (
    <main className="workspace">
      <div className="workspace-inner">
        <div className="workspace-meta">
          <span className="workspace-meta-left">
            <span className="live-dot" aria-hidden="true" />
            BANK 01 · MAIN DECK
          </span>
          <span>
            {pads.length} {pads.length === 1 ? "PAD" : "PADS"} LOADED
          </span>
        </div>

        <section className="pad-grid" aria-label="Soundboard pads">
          {pads.map((pad) => (
            <button
              key={pad.id}
              type="button"
              onClick={() => onPlayPad(pad)}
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
                <span className="pad-title">{pad.name}</span>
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

          <button type="button" className="pad pad--empty" onClick={onAddSound}>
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
            <span>Add audio</span>
          </button>
        </section>
      </div>
    </main>
  );
};

export default SoundPad;
