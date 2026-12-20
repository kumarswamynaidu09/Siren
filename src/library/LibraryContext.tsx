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
import type { Playlist, Track, UserProfile } from '../types';
import { newId } from '../utils/id';
import {
  deleteCover,
  deleteTracks,
  LIKED_SONGS,
  loadCovers,
  loadProfile,
  patchTrack,
  savePlaylists,
  saveProfile,
} from './db';
import { importSongs, type Candidate, type ImportResult } from './importer';
import { loadAndMigrate } from './migrate';

interface Library {
  isLoading: boolean;
  tracks: Track[];
  trackById: Map<string, Track>;
  playlists: Playlist[];
  profile: UserProfile;
  coverUrl: (track: Track) => string | undefined;
  importTracks: (
    songs: Candidate[],
    onProgress: (done: number, total: number) => void,
  ) => Promise<ImportResult>;
  removeTrack: (id: string) => Promise<void>;
  recordPlay: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  deletePlaylist: (id: string) => Promise<void>;
  addToPlaylist: (playlistId: string, trackIds: string[]) => Promise<void>;
  setProfileName: (name: string) => Promise<void>;
}

const LibraryContext = createContext<Library | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [profile, setProfile] = useState<UserProfile>({ name: '' });
  const [coverUrls, setCoverUrls] = useState(new Map<string, string>());

  // Actions read these so that several in a row never work from stale state.
  const tracksRef = useRef(tracks);
  const playlistsRef = useRef(playlists);

  const showTracks = useCallback((next: Track[]) => {
    tracksRef.current = next;
    setTracks(next);
  }, []);

  const showPlaylists = useCallback((next: Playlist[]) => {
    playlistsRef.current = next;
    setPlaylists(next);
  }, []);

  const refreshCovers = useCallback(async () => {
    const covers = await loadCovers();
    setCoverUrls((current) => {
      const next = new Map(current);
      for (const [id, image] of covers) {
        if (!next.has(id)) next.set(id, URL.createObjectURL(image));
      }
      return next;
    });
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const library = await loadAndMigrate();
        showTracks(library.tracks);
        showPlaylists(library.playlists);
        setProfile(await loadProfile());
        await refreshCovers();
      } catch (error) {
        console.error('Could not load the library', error);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [refreshCovers, showPlaylists, showTracks]);

  const actions = useMemo(() => {
    const updateTrack = async (id: string, changes: Partial<Track>) => {
      showTracks(tracksRef.current.map((t) => (t.id === id ? { ...t, ...changes } : t)));
      await patchTrack(id, changes);
    };

    const updatePlaylists = async (change: (playlists: Playlist[]) => Playlist[]) => {
      showPlaylists(change(playlistsRef.current));
      await savePlaylists(playlistsRef.current);
    };

    const setPlaylistTracks = (playlistId: string, change: (ids: string[]) => string[]) =>
      updatePlaylists((all) =>
        all.map((playlist) =>
          playlist.id === playlistId
            ? { ...playlist, trackIds: change(playlist.trackIds), updatedAt: Date.now() }
            : playlist,
        ),
      );

    const setFavorite = async (id: string, isFavorite: boolean) => {
      await updateTrack(id, { isFavorite });
      await setPlaylistTracks(LIKED_SONGS, (ids) => {
        const others = ids.filter((other) => other !== id);
        return isFavorite ? [id, ...others] : others;
      });
    };

    return {
      importTracks: async (
        songs: Candidate[],
        onProgress: (done: number, total: number) => void,
      ) => {
        if (songs.some((song) => song.source.kind === 'copy')) {
          // Ask the browser not to evict copied songs when the disk fills up.
          await navigator.storage?.persist?.();
        }
        const result = await importSongs(songs, tracksRef.current, onProgress);
        const library = await loadAndMigrate();
        showTracks(library.tracks);
        showPlaylists(library.playlists);
        await refreshCovers();
        return result;
      },

      removeTrack: async (id: string) => {
        const coverId = tracksRef.current.find((track) => track.id === id)?.coverId;
        showTracks(tracksRef.current.filter((track) => track.id !== id));
        await deleteTracks([id]);
        if (coverId && !tracksRef.current.some((track) => track.coverId === coverId)) {
          await deleteCover(coverId);
        }
        await updatePlaylists((all) =>
          all.map((playlist) => ({
            ...playlist,
            trackIds: playlist.trackIds.filter((trackId) => trackId !== id),
          })),
        );
      },

      recordPlay: async (id: string) => {
        const track = tracksRef.current.find((t) => t.id === id);
        if (!track) return;
        await updateTrack(id, { playCount: track.playCount + 1, lastPlayedAt: Date.now() });
      },

      toggleFavorite: async (id: string) => {
        const track = tracksRef.current.find((t) => t.id === id);
        if (track) await setFavorite(id, !track.isFavorite);
      },

      createPlaylist: async (name: string, description = '') => {
        const now = Date.now();
        const playlist: Playlist = {
          id: newId(),
          name,
          description,
          trackIds: [],
          createdAt: now,
          updatedAt: now,
        };
        await updatePlaylists((all) => [...all, playlist]);
        return playlist;
      },

      deletePlaylist: (id: string) =>
        updatePlaylists((all) => all.filter((p) => p.id !== id || p.isSystem)),

      addToPlaylist: async (playlistId: string, trackIds: string[]) => {
        if (playlistId === LIKED_SONGS) {
          for (const id of trackIds) await setFavorite(id, true);
          return;
        }
        await setPlaylistTracks(playlistId, (ids) => [...new Set([...ids, ...trackIds])]);
      },

      setProfileName: async (name: string) => {
        setProfile({ name });
        await saveProfile({ name });
      },
    };
  }, [refreshCovers, showPlaylists, showTracks]);

  const library = useMemo<Library>(
    () => ({
      ...actions,
      isLoading,
      tracks,
      trackById: new Map(tracks.map((track) => [track.id, track])),
      playlists,
      profile,
      coverUrl: (track) => (track.coverId ? coverUrls.get(track.coverId) : undefined),
    }),
    [actions, coverUrls, isLoading, playlists, profile, tracks],
  );

  return <LibraryContext.Provider value={library}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): Library {
  const library = useContext(LibraryContext);
  if (!library) throw new Error('useLibrary must be used within a LibraryProvider');
  return library;
}
