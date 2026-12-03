import React from "react";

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

const SoundPad = () => {
  return (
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
  );
};

export default SoundPad;
