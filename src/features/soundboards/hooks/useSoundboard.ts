import { useCallback, useEffect, useRef, useState } from "react";

export interface SoundItem {
  id: string;
  name: string;
  originalName: string;
  fileName: string;
  extension: string;
  createdAt: string;
}

const KEYBINDS = ["1", "2", "3", "4", "5", "6", "7", "8", "Q", "W", "E", "R"];

const MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".flac": "audio/flac",
};

const audioUrlCache = new Map();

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

export function useSoundboard(outputDeviceId = "default") {
  const [sounds, setSounds] = useState<SoundItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [durations, setDurations] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);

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
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const getAudioUrl = useCallback(async (sound: SoundItem) => {
    const cached = audioUrlCache.get(sound.id);
    if (cached) return cached as string;

    const bytes = (await window.ipcRenderer.invoke(
      "soundboard:get-audio",
      sound.id,
    )) as Uint8Array;

    const mimeType = MIME_MAP[sound.extension.toLowerCase()] || "audio/mpeg";
    const blob = new Blob([bytes.slice()], { type: mimeType });
    const url = URL.createObjectURL(blob);

    audioUrlCache.set(sound.id, url);
    return url;
  }, []);

  const stopAll = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingId(null);
  }, []);

  const playPad = useCallback(
    async (sound: SoundItem) => {
      if (playingId === sound.id) {
        stopAll();
        return;
      }

      stopAll();

      const url = await getAudioUrl(sound);
      const audio = new Audio(url);

      if (
        outputDeviceId &&
        outputDeviceId !== "default" &&
        "setSinkId" in audio
      ) {
        await (
          audio as HTMLAudioElement & {
            setSinkId: (id: string) => Promise<void>;
          }
        )
          .setSinkId(outputDeviceId)
          .catch(() => {});
      }

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) {
          setDurations((prev) => ({
            ...prev,
            [sound.id]: `${audio.duration.toFixed(1)}s`,
          }));
        }
      };

      audio.onended = () => {
        setPlayingId((current) => (current === sound.id ? null : current));
      };

      audio.onerror = () => {
        setPlayingId((current) => (current === sound.id ? null : current));
      };

      audioRef.current = audio;
      setPlayingId(sound.id);
      await audio.play();
    },
    [getAudioUrl, outputDeviceId, playingId, stopAll],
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
      if (playingId === id) {
        stopAll();
      }

      await window.ipcRenderer.invoke("soundboard:delete", id);

      const cachedUrl = audioUrlCache.get(id);
      if (cachedUrl) {
        URL.revokeObjectURL(cachedUrl);
        audioUrlCache.delete(id);
      }

      setSounds((prev) => prev.filter((item) => item.id !== id));
      setDurations((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [playingId, stopAll],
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
        playPad(sounds[padIndex]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playPad, sounds, stopAll]);

  const pads = sounds.map((sound, index) => ({
    ...sound,
    keybind: KEYBINDS[index] ?? String(index + 1),
    category: sound.extension.replace(".", "").toUpperCase() || "AUDIO",
    duration: durations[sound.id] ?? "--",
    bars: generateBars(sound.id),
    active: playingId === sound.id,
  }));

  return {
    pads,
    loading,
    playingId,
    importSounds,
    renameSound,
    deleteSound,
    playPad,
    stopAll,
  };
}
