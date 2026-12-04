import { useCallback, useEffect, useRef, useState } from "react";
import {
  createMeterBuffer,
  readAnalyserLevel,
} from "../../device/audioMeter";

type SinkAwareAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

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
  const [playbackProgress, setPlaybackProgress] = useState<{
    id: string;
    currentTime: number;
    duration: number;
  } | null>(null);
  const [durations, setDurations] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const padContextRef = useRef<AudioContext | null>(null);
  const padAnalyserRef = useRef<AnalyserNode | null>(null);
  const padMeterBufferRef = useRef<ReturnType<typeof createMeterBuffer> | null>(
    null,
  );
  const padSourceRef = useRef<MediaElementAudioSourceNode | null>(null);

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
      padSourceRef.current?.disconnect();
      padSourceRef.current = null;
      if (padContextRef.current) {
        void padContextRef.current.close();
        padContextRef.current = null;
      }
      padAnalyserRef.current = null;
      padMeterBufferRef.current = null;
    };
  }, []);

  const ensurePadAudioGraph = useCallback(async () => {
    if (!padContextRef.current) {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      analyser.connect(ctx.destination);

      padContextRef.current = ctx;
      padAnalyserRef.current = analyser;
      padMeterBufferRef.current = createMeterBuffer(analyser);
    }

    const ctx = padContextRef.current;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const sinkCtx = ctx as SinkAwareAudioContext;
    if (typeof sinkCtx.setSinkId === "function") {
      await sinkCtx
        .setSinkId(outputDeviceId === "default" ? "" : outputDeviceId)
        .catch(() => {});
    }

    return {
      ctx,
      analyser: padAnalyserRef.current!,
    };
  }, [outputDeviceId]);

  useEffect(() => {
    const ctx = padContextRef.current as SinkAwareAudioContext | null;
    if (!ctx || typeof ctx.setSinkId !== "function") return;
    void ctx
      .setSinkId(outputDeviceId === "default" ? "" : outputDeviceId)
      .catch(() => {});
  }, [outputDeviceId]);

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
    padSourceRef.current?.disconnect();
    padSourceRef.current = null;
    setPlayingId(null);
    setPlaybackProgress(null);
  }, []);

  useEffect(() => {
    if (!playingId) return;

    let frameId = 0;

    const tick = () => {
      const audio = audioRef.current;
      if (audio) {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        setPlaybackProgress({
          id: playingId,
          currentTime: audio.currentTime,
          duration,
        });
      }
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [playingId]);

  const seekPad = useCallback(
    (id: string, progress: number) => {
      if (playingId !== id || !audioRef.current) return;
      const duration = audioRef.current.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      const clamped = Math.max(0, Math.min(1, progress));
      const nextTime = clamped * duration;
      audioRef.current.currentTime = nextTime;
      setPlaybackProgress({ id, currentTime: nextTime, duration });
    },
    [playingId],
  );

  const playPad = useCallback(
    async (sound: SoundItem) => {
      if (playingId === sound.id) {
        stopAll();
        return;
      }

      stopAll();

      const url = await getAudioUrl(sound);
      const audio = new Audio(url);
      const { ctx, analyser } = await ensurePadAudioGraph();
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      padSourceRef.current = source;

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) {
          setDurations((prev) => ({
            ...prev,
            [sound.id]: `${audio.duration.toFixed(1)}s`,
          }));
        }
      };

      audio.onended = () => {
        source.disconnect();
        if (padSourceRef.current === source) {
          padSourceRef.current = null;
        }
        setPlayingId((current) => (current === sound.id ? null : current));
        setPlaybackProgress((current) =>
          current?.id === sound.id ? null : current,
        );
      };

      audio.onerror = () => {
        source.disconnect();
        if (padSourceRef.current === source) {
          padSourceRef.current = null;
        }
        setPlayingId((current) => (current === sound.id ? null : current));
        setPlaybackProgress((current) =>
          current?.id === sound.id ? null : current,
        );
      };

      audioRef.current = audio;
      setPlayingId(sound.id);
      setPlaybackProgress({
        id: sound.id,
        currentTime: 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      });
      await audio.play();
    },
    [ensurePadAudioGraph, getAudioUrl, playingId, stopAll],
  );

  const getPadOutputLevel = useCallback(() => {
    if (!playingId || !padAnalyserRef.current || !padMeterBufferRef.current) {
      return 0;
    }
    return readAnalyserLevel(padAnalyserRef.current, padMeterBufferRef.current);
  }, [playingId]);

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

  const pads = sounds.map((sound, index) => {
    const isActive = playingId === sound.id;
    const activeState =
      isActive && playbackProgress?.id === sound.id ? playbackProgress : null;
    const progress =
      activeState && activeState.duration > 0
        ? Math.min(1, Math.max(0, activeState.currentTime / activeState.duration))
        : 0;

    return {
      ...sound,
      keybind: KEYBINDS[index] ?? String(index + 1),
      category: sound.extension.replace(".", "").toUpperCase() || "AUDIO",
      duration: durations[sound.id] ?? "--",
      elapsed: activeState ? `${activeState.currentTime.toFixed(1)}s` : null,
      progress,
      bars: generateBars(sound.id),
      active: isActive,
    };
  });

  return {
    pads,
    loading,
    playingId,
    importSounds,
    renameSound,
    deleteSound,
    playPad,
    seekPad,
    stopAll,
    getPadOutputLevel,
  };
}
