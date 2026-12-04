import { useCallback, useEffect, useState } from "react";
import {
  evictDecodedPadBuffer,
  getActivePadPlaybacks,
  hasDecodedPadBuffer,
  playSoundPad,
  seekSoundPad,
  stopAllSoundPads,
  stopSoundPad,
  type ActivePadPlayback,
} from "../../device/audioEngine";

export interface SoundItem {
  id: string;
  name: string;
  originalName: string;
  fileName: string;
  extension: string;
  createdAt: string;
}

const KEYBINDS = ["1", "2", "3", "4", "5", "6", "7", "8", "Q", "W", "E", "R"];

function generateBars(seed: string): number[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return Array.from({ length: 5 }, (_, idx) => {
    const val = ((hash >> (idx * 3)) & 0x7) + 4;
    return Math.min(13, val);
  });
}

export function useSoundboard() {
  const [sounds, setSounds] = useState<SoundItem[]>([]);
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [playbacks, setPlaybacks] = useState<Record<string, ActivePadPlayback>>(
    {},
  );
  const [durations, setDurations] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadLibrary = useCallback(async () => {
    try {
      const list = (await window.ipcRenderer.invoke(
        "soundboard:list",
      )) as SoundItem[];
      setSounds(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    return () => {
      stopAllSoundPads();
    };
  }, []);

  const syncPlaybackSnapshot = useCallback(() => {
    const snapshot = getActivePadPlaybacks();
    setPlaybacks(snapshot);
    setActiveIds(Object.keys(snapshot));
  }, []);

  const handlePadEnded = useCallback(
    (endedId: string) => {
      setActiveIds((prev) => prev.filter((id) => id !== endedId));
      setPlaybacks((prev) => {
        if (!(endedId in prev)) return prev;
        const next = { ...prev };
        delete next[endedId];
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (activeIds.length === 0) return;

    let frameId = 0;

    const tick = () => {
      const snapshot = getActivePadPlaybacks();
      setPlaybacks(snapshot);

      const nextIds = Object.keys(snapshot);
      if (nextIds.length === 0) {
        setActiveIds([]);
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [activeIds.length]);

  const stopAll = useCallback(() => {
    stopAllSoundPads();
    setActiveIds([]);
    setPlaybacks({});
  }, []);

  const playPad = useCallback(
    async (sound: SoundItem) => {
      if (activeIds.includes(sound.id)) {
        stopSoundPad(sound.id);
        syncPlaybackSnapshot();
        return;
      }

      let bytes: Uint8Array | undefined;
      if (!hasDecodedPadBuffer(sound.id)) {
        bytes = (await window.ipcRenderer.invoke(
          "soundboard:get-audio",
          sound.id,
        )) as Uint8Array;
      }

      const { duration } = await playSoundPad(sound.id, bytes, handlePadEnded, {
        exclusive: !allowOverlap,
      });

      if (Number.isFinite(duration)) {
        setDurations((prev) => ({
          ...prev,
          [sound.id]: `${duration.toFixed(1)}s`,
        }));
      }

      syncPlaybackSnapshot();
    },
    [activeIds, allowOverlap, handlePadEnded, syncPlaybackSnapshot],
  );

  const toggleOverlap = useCallback(() => {
    setAllowOverlap((prev) => !prev);
  }, []);

  const seekPad = useCallback(
    (id: string, progress: number) => {
      const result = seekSoundPad(id, progress, handlePadEnded);
      if (result !== null) {
        syncPlaybackSnapshot();
      }
    },
    [handlePadEnded, syncPlaybackSnapshot],
  );

  const importSounds = useCallback(async () => {
    const imported = (await window.ipcRenderer.invoke(
      "soundboard:import",
    )) as SoundItem[];

    if (imported && imported.length > 0) {
      setSounds((prev) => [...prev, ...imported]);
    }
    return imported;
  }, []);

  const renameSound = useCallback(async (id: string, newName: string) => {
    const updated = (await window.ipcRenderer.invoke(
      "soundboard:rename",
      id,
      newName,
    )) as SoundItem;

    setSounds((prev) =>
      prev.map((item) => (item.id === id ? updated : item)),
    );
    return updated;
  }, []);

  const deleteSound = useCallback(
    async (id: string) => {
      evictDecodedPadBuffer(id);
      syncPlaybackSnapshot();

      await window.ipcRenderer.invoke("soundboard:delete", id);

      setSounds((prev) => prev.filter((item) => item.id !== id));
      setDurations((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [syncPlaybackSnapshot],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Escape") {
        stopAll();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const pressed = e.key.toUpperCase();
      const padIndex = KEYBINDS.indexOf(pressed);
      if (padIndex !== -1 && sounds[padIndex]) {
        e.preventDefault();
        void playPad(sounds[padIndex]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playPad, sounds, stopAll]);

  const pads = sounds.map((sound, index) => {
    const playback = playbacks[sound.id];
    const isActive = activeIds.includes(sound.id) || Boolean(playback);

    return {
      ...sound,
      keybind: KEYBINDS[index] ?? String(index + 1),
      category: sound.extension.replace(".", "").toUpperCase() || "AUDIO",
      duration: durations[sound.id] ?? "--",
      elapsed: playback ? `${playback.currentTime.toFixed(1)}s` : null,
      progress: playback ? playback.progress : 0,
      bars: generateBars(sound.id),
      active: isActive,
    };
  });

  return {
    pads,
    loading,
    activeCount: activeIds.length,
    allowOverlap,
    toggleOverlap,
    importSounds,
    renameSound,
    deleteSound,
    playPad,
    seekPad,
    stopAll,
  };
}
