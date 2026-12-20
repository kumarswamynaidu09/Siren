import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { openAudio, type PlayableAudio } from '../library/audioSource';
import { loadPlayerSettings, savePlayerSettings } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import type { RepeatMode, Track } from '../types';

interface Player {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  error: string | null;
  play: (track: Track, queue?: Track[]) => void;
  playQueueIndex: (index: number) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  dismissError: () => void;
}

interface PlaybackPosition {
  currentTime: number;
  duration: number;
}

interface Queue {
  ids: string[];
  index: number;
}

// Position changes several times a second, so it has its own context.
const PlayerContext = createContext<Player | null>(null);
const PositionContext = createContext<PlaybackPosition>({ currentTime: 0, duration: 0 });

const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' };
const RESTART_AFTER_SECONDS = 3;

/** A play counts after 25 seconds, or 40% of a short track. */
function countsAsPlay(audio: HTMLAudioElement): boolean {
  return audio.currentTime > 25 || audio.currentTime / audio.duration > 0.4;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { trackById, coverUrl, recordPlay } = useLibrary();
  const [audio] = useState(() => new Audio());
  const [queue, setQueue] = useState<Queue>({ ids: [], index: -1 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [position, setPosition] = useState<PlaybackPosition>({ currentTime: 0, duration: 0 });
  const [error, setError] = useState<string | null>(null);

  const loaded = useRef<PlayableAudio | null>(null);
  const loadId = useRef(0);
  const counted = useRef(false);

  const currentTrack = trackById.get(queue.ids[queue.index]) ?? null;
  const currentId = currentTrack?.id;

  const start = useCallback(
    async (next: Queue) => {
      const track = trackById.get(next.ids[next.index]);
      if (!track) return;
      const thisLoad = ++loadId.current;
      counted.current = false;
      audio.pause();
      setQueue(next);
      setPosition({ currentTime: 0, duration: track.duration });
      setError(null);
      try {
        const opened = await openAudio(track);
        if (thisLoad !== loadId.current) {
          opened.release();
          return;
        }
        loaded.current?.release();
        loaded.current = opened;
        audio.src = opened.url;
        await audio.play();
      } catch (cause) {
        // Skipping to another song aborts the pending play(); that is not a failure.
        if (thisLoad !== loadId.current || (cause as DOMException).name === 'AbortError') return;
        console.warn(`Could not play ${track.name}`, cause);
        const reason = cause instanceof DOMException ? 'The file may have moved.' : '';
        setError(`Can't play "${track.title}". ${reason || (cause as Error).message}`);
      }
    },
    [audio, trackById],
  );

  const play = useCallback(
    (track: Track, tracks?: Track[]) => {
      const ids = tracks ? tracks.map((t) => t.id) : queue.ids;
      const index = ids.indexOf(track.id);
      if (index >= 0) start({ ids, index });
      else start({ ids: [...ids, track.id], index: ids.length });
    },
    [queue.ids, start],
  );

  const playQueueIndex = useCallback(
    (index: number) => start({ ids: queue.ids, index }),
    [queue.ids, start],
  );

  const next = useCallback(() => {
    const { ids, index } = queue;
    if (ids.length === 0) return;
    if (isShuffle && ids.length > 1) {
      // Pick from the other songs, so the same one never plays twice in a row.
      const pick = Math.floor(Math.random() * (ids.length - 1));
      start({ ids, index: pick >= index ? pick + 1 : pick });
    } else if (index + 1 < ids.length) {
      start({ ids, index: index + 1 });
    } else if (repeatMode === 'all') {
      start({ ids, index: 0 });
    }
  }, [isShuffle, queue, repeatMode, start]);

  const seek = useCallback(
    (seconds: number) => {
      audio.currentTime = seconds;
      setPosition((current) => ({ ...current, currentTime: seconds }));
    },
    [audio],
  );

  const previous = useCallback(() => {
    const { ids, index } = queue;
    if (audio.currentTime > RESTART_AFTER_SECONDS) seek(0);
    else if (index > 0) start({ ids, index: index - 1 });
    else if (repeatMode === 'all') start({ ids, index: ids.length - 1 });
    else seek(0);
  }, [audio, queue, repeatMode, seek, start]);

  const togglePlay = useCallback(() => {
    if (!audio.paused) audio.pause();
    else if (currentId && audio.src) audio.play().catch(() => {});
    else start({ ...queue, index: Math.max(0, queue.index) });
  }, [audio, currentId, queue, start]);

  const playNext = useCallback((track: Track) => {
    setQueue(({ ids, index }) => ({
      ids: [...ids.slice(0, index + 1), track.id, ...ids.slice(index + 1)],
      index,
    }));
  }, []);

  const removeFromQueue = useCallback(
    (removed: number) => {
      const ids = queue.ids.filter((_, i) => i !== removed);
      if (removed === queue.index) {
        // The song being removed is the one playing, so move on to what follows it.
        if (removed < ids.length) start({ ids, index: removed });
        else {
          audio.pause();
          setQueue({ ids, index: -1 });
        }
        return;
      }
      setQueue({ ids, index: removed < queue.index ? queue.index - 1 : queue.index });
    },
    [audio, queue, start],
  );

  const clearQueue = useCallback(() => {
    setQueue(({ ids, index }) =>
      index >= 0 ? { ids: [ids[index]], index: 0 } : { ids: [], index: -1 },
    );
  }, []);

  // Audio element events
  useEffect(() => {
    const listeners: Partial<Record<keyof HTMLMediaElementEventMap, () => void>> = {
      play: () => setIsPlaying(true),
      pause: () => setIsPlaying(false),
      durationchange: () => {
        const { duration } = audio;
        if (Number.isFinite(duration)) setPosition((current) => ({ ...current, duration }));
      },
      timeupdate: () => {
        const { currentTime } = audio;
        setPosition((current) => ({ ...current, currentTime }));
        if (!counted.current && currentId && countsAsPlay(audio)) {
          counted.current = true;
          recordPlay(currentId);
        }
      },
      ended: () => {
        if (repeatMode !== 'one') return next();
        counted.current = false;
        audio.play().catch(() => {});
      },
    };
    const entries = Object.entries(listeners);
    for (const [event, listener] of entries) audio.addEventListener(event, listener);
    return () => {
      for (const [event, listener] of entries) audio.removeEventListener(event, listener);
    };
  }, [audio, currentId, next, recordPlay, repeatMode]);

  // Drop songs that were removed from the library, stopping if one of them was playing.
  useEffect(() => {
    const ids = queue.ids.filter((id) => trackById.has(id));
    if (ids.length === queue.ids.length) return;
    if (!currentId) audio.pause();
    const removedBefore = queue.ids
      .slice(0, queue.index)
      .filter((id) => !trackById.has(id)).length;
    setQueue({ ids, index: currentId ? queue.index - removedBefore : -1 });
  }, [audio, currentId, queue, trackById]);

  // Remembered settings
  const settingsLoaded = useRef(false);
  useEffect(() => {
    loadPlayerSettings().then((settings) => {
      if (settings) {
        setIsShuffle(settings.isShuffle);
        setRepeatMode(settings.repeatMode);
      }
      settingsLoaded.current = true;
    });
  }, []);
  useEffect(() => {
    if (settingsLoaded.current) savePlayerSettings({ isShuffle, repeatMode });
  }, [isShuffle, repeatMode]);

  // Lock screen and notification controls
  const artwork = currentTrack ? coverUrl(currentTrack) : undefined;
  const { title, artist, album } = currentTrack ?? {};
  useEffect(() => {
    if (!('mediaSession' in navigator) || !title) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album,
      artwork: artwork ? [{ src: artwork, sizes: '512x512' }] : [],
    });
  }, [title, artist, album, artwork]);
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const { mediaSession } = navigator;
    mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    mediaSession.setActionHandler('play', togglePlay);
    mediaSession.setActionHandler('pause', togglePlay);
    mediaSession.setActionHandler('previoustrack', previous);
    mediaSession.setActionHandler('nexttrack', next);
    mediaSession.setActionHandler('seekto', ({ seekTime }) => seek(seekTime ?? 0));
  }, [isPlaying, next, previous, seek, togglePlay]);

  const player = useMemo<Player>(
    () => ({
      currentTrack,
      queue: queue.ids.map((id) => trackById.get(id)).filter((t): t is Track => t !== undefined),
      currentIndex: queue.index,
      isPlaying,
      isShuffle,
      repeatMode,
      error,
      play,
      playQueueIndex,
      togglePlay,
      next,
      previous,
      seek,
      toggleShuffle: () => setIsShuffle((on) => !on),
      toggleRepeat: () => setRepeatMode((mode) => NEXT_REPEAT[mode]),
      playNext,
      removeFromQueue,
      clearQueue,
      dismissError: () => setError(null),
    }),
    [
      clearQueue,
      currentTrack,
      error,
      isPlaying,
      isShuffle,
      next,
      play,
      playNext,
      playQueueIndex,
      previous,
      queue,
      removeFromQueue,
      repeatMode,
      seek,
      togglePlay,
      trackById,
    ],
  );

  return (
    <PlayerContext.Provider value={player}>
      <PositionContext.Provider value={position}>{children}</PositionContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): Player {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('usePlayer must be used within a PlayerProvider');
  return player;
}

export function usePlaybackPosition(): PlaybackPosition {
  return useContext(PositionContext);
}
