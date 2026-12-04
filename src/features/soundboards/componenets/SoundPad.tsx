import React, { useEffect, useRef, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { SoundItem } from "../hooks/useSoundboard";

export interface PadViewModel extends SoundItem {
  keybind: string;
  category: string;
  duration: string;
  elapsed: string | null;
  progress: number;
  bars: number[];
  active: boolean;
}

interface SoundPadProps {
  pads: PadViewModel[];
  allowOverlap: boolean;
  onToggleOverlap: () => void;
  onPlayPad: (sound: SoundItem) => void;
  onSeekPad: (id: string, progress: number) => void;
  onRenamePad: (id: string, newName: string) => Promise<void>;
  onDeletePad: (id: string) => Promise<void>;
  onAddSound: () => void;
}

const SoundPad: React.FC<SoundPadProps> = ({
  pads,
  allowOverlap,
  onToggleOverlap,
  onPlayPad,
  onSeekPad,
  onRenamePad,
  onDeletePad,
  onAddSound,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingId]);

  const startRename = (pad: PadViewModel) => {
    setConfirmDeleteId(null);
    setEditingId(pad.id);
    setDraftName(pad.name);
  };

  const cancelRename = () => {
    setEditingId(null);
    setDraftName("");
  };

  const commitRename = async (pad: PadViewModel) => {
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === pad.name) {
      cancelRename();
      return;
    }

    setBusyId(pad.id);
    try {
      await onRenamePad(pad.id, trimmed);
      cancelRename();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeletePad(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="workspace">
      <div className="workspace-inner">
        <div className="workspace-meta">
          <span className="workspace-meta-left">
            <span className="live-dot" aria-hidden="true" />
            BANK 01 · MAIN DECK
          </span>
          <div className="workspace-meta-right">
            <button
              type="button"
              role="switch"
              aria-checked={allowOverlap}
              className={
                allowOverlap
                  ? "overlap-toggle overlap-toggle--on"
                  : "overlap-toggle"
              }
              title="Allow multiple sounds to play at the same time"
              onClick={onToggleOverlap}
            >
              <span className="overlap-dot" aria-hidden="true" />
              <span>OVERLAP</span>
            </button>
            <span>
              {pads.length} {pads.length === 1 ? "PAD" : "PADS"} LOADED
            </span>
          </div>
        </div>

        <section className="pad-grid" aria-label="Soundboard pads">
          {pads.map((pad) => {
            const isEditing = editingId === pad.id;
            const isConfirmingDelete = confirmDeleteId === pad.id;
            const isBusy = busyId === pad.id;

            return (
              <div
                key={pad.id}
                role="button"
                tabIndex={0}
                aria-label={`Play ${pad.name}`}
                onClick={() => {
                  if (!isEditing && !isConfirmingDelete && !isBusy) {
                    onPlayPad(pad);
                  }
                }}
                onKeyDown={(e) => {
                  if (isEditing || isConfirmingDelete) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPlayPad(pad);
                  }
                }}
                className={
                  pad.active
                    ? "pad pad--active"
                    : isEditing || isConfirmingDelete
                      ? "pad pad--editing"
                      : "pad"
                }
              >
                <div className="pad-top">
                  <span className="pad-key">{pad.keybind}</span>

                  <div
                    className="pad-top-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isEditing && !isConfirmingDelete && (
                      <div className="pad-actions">
                        <button
                          type="button"
                          className="pad-action-btn"
                          title={`Rename ${pad.name}`}
                          aria-label={`Rename ${pad.name}`}
                          onClick={() => startRename(pad)}
                        >
                          <Pencil size={11} strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          className="pad-action-btn pad-action-btn--danger"
                          title={`Delete ${pad.name}`}
                          aria-label={`Delete ${pad.name}`}
                          onClick={() => {
                            cancelRename();
                            setConfirmDeleteId(pad.id);
                          }}
                        >
                          <Trash2 size={11} strokeWidth={2} />
                        </button>
                      </div>
                    )}

                    <span className="pad-wave" aria-hidden="true">
                      {pad.bars.map((height, idx) => (
                        <span key={idx} style={{ height: `${height}px` }} />
                      ))}
                    </span>
                  </div>
                </div>

                <div className="pad-bottom">
                  {isEditing ? (
                    <form
                      className="pad-rename-form"
                      onClick={(e) => e.stopPropagation()}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void commitRename(pad);
                      }}
                    >
                      <input
                        ref={inputRef}
                        type="text"
                        className="pad-rename-input"
                        value={draftName}
                        maxLength={80}
                        disabled={isBusy}
                        aria-label="New sound name"
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Escape") {
                            cancelRename();
                          }
                        }}
                      />
                      <button
                        type="submit"
                        className="pad-inline-btn pad-inline-btn--accent"
                        disabled={isBusy}
                        title="Save name"
                        aria-label="Save name"
                      >
                        <Check size={12} strokeWidth={2.2} />
                      </button>
                      <button
                        type="button"
                        className="pad-inline-btn"
                        disabled={isBusy}
                        title="Cancel rename"
                        aria-label="Cancel rename"
                        onClick={cancelRename}
                      >
                        <X size={12} strokeWidth={2.2} />
                      </button>
                    </form>
                  ) : isConfirmingDelete ? (
                    <div
                      className="pad-delete-confirm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="pad-delete-label">Remove pad?</span>
                      <div className="pad-delete-actions">
                        <button
                          type="button"
                          className="pad-delete-btn pad-delete-btn--confirm"
                          disabled={isBusy}
                          onClick={() => void handleDelete(pad.id)}
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          className="pad-delete-btn"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <span className="pad-title" title={pad.name}>
                        {pad.name}
                      </span>
                      <span className="pad-sub">
                        <span>{pad.category}</span>
                        <span>
                          {pad.active && pad.elapsed
                            ? `${pad.elapsed} / ${pad.duration}`
                            : pad.duration}
                        </span>
                      </span>
                    </>
                  )}
                </div>

                {pad.active && (
                  <div
                    className="pad-slider"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <input
                      type="range"
                      min={0}
                      max={1000}
                      step={1}
                      value={Math.round(pad.progress * 1000)}
                      aria-label={`Seek ${pad.name}`}
                      className="pad-slider-input"
                      style={
                        {
                          "--pad-progress": `${(pad.progress * 100).toFixed(2)}%`,
                        } as React.CSSProperties
                      }
                      onChange={(e) =>
                        onSeekPad(pad.id, Number(e.target.value) / 1000)
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}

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
