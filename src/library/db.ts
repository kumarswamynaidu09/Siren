import { del, delMany, get, getMany, keys, set, setMany, update } from 'idb-keyval';
import type { Playlist, RepeatMode, Track, UserProfile } from '../types';

const TRACK = 'siren_track_';
const AUDIO = 'siren_audio_';
const COVER = 'siren_cover_';
const FOLDER = 'siren_folder_';
const PLAYLISTS = 'siren_playlists';
const PLAYER_SETTINGS = 'siren_playback_state';
const PROFILE = 'siren_user_profile';

export const LIKED_SONGS = 'liked_songs';

/** Tracks saved by older versions kept the audio and cover inside the record. */
export type StoredTrack = Track & { file?: Blob; coverBlob?: Blob };

async function idsWithPrefix(prefix: string): Promise<string[]> {
  return (await keys())
    .filter((key): key is string => typeof key === 'string' && key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
}

// Tracks

export async function loadStoredTracks(): Promise<StoredTrack[]> {
  const ids = await idsWithPrefix(TRACK);
  const records = await getMany<StoredTrack>(ids.map((id) => TRACK + id));
  return records.filter((record): record is StoredTrack => record !== undefined);
}

/** Saves a track, and its audio when Siren has to hold a copy, in one transaction. */
export function saveTrack(track: Track, audio?: Blob): Promise<void> {
  const entries: [string, unknown][] = [[TRACK + track.id, track]];
  if (audio) entries.push([AUDIO + track.id, audio]);
  return setMany(entries);
}

export async function patchTrack(id: string, changes: Partial<Track>): Promise<void> {
  if ((await get(TRACK + id)) === undefined) return;
  await update<Track>(TRACK + id, (track) => ({ ...track!, ...changes }));
}

/** Points a track at the original file and deletes the copy Siren was holding. */
export async function replaceCopy(
  id: string,
  changes: Pick<Track, 'source' | 'path'>,
): Promise<void> {
  await update<StoredTrack>(TRACK + id, (stored) => {
    const { file, coverBlob, ...track } = stored!;
    return { ...track, ...changes };
  });
  await del(AUDIO + id);
}

export function deleteTracks(ids: string[]): Promise<void> {
  return delMany(ids.flatMap((id) => [TRACK + id, AUDIO + id]));
}

export async function loadAudio(trackId: string): Promise<Blob | undefined> {
  return (await get<Blob>(AUDIO + trackId)) ?? (await get<StoredTrack>(TRACK + trackId))?.file;
}

// Covers

export async function loadCovers(): Promise<Map<string, Blob>> {
  const ids = await idsWithPrefix(COVER);
  const blobs = await getMany<Blob>(ids.map((id) => COVER + id));
  const covers = new Map<string, Blob>();
  ids.forEach((id, i) => {
    const blob = blobs[i];
    if (blob) covers.set(id, blob);
  });
  return covers;
}

export async function hasCover(id: string): Promise<boolean> {
  return (await get(COVER + id)) !== undefined;
}

export function saveCover(id: string, image: Blob): Promise<void> {
  return set(COVER + id, image);
}

export function deleteCover(id: string): Promise<void> {
  return del(COVER + id);
}

// Folders the user has granted access to (desktop Chrome and Edge)

export async function loadFolders(): Promise<Map<string, FileSystemDirectoryHandle>> {
  const ids = await idsWithPrefix(FOLDER);
  const handles = await getMany<FileSystemDirectoryHandle>(ids.map((id) => FOLDER + id));
  return new Map(ids.map((id, i) => [id, handles[i]!]));
}

export function loadFolder(id: string): Promise<FileSystemDirectoryHandle | undefined> {
  return get(FOLDER + id);
}

export function saveFolder(id: string, handle: FileSystemDirectoryHandle): Promise<void> {
  return set(FOLDER + id, handle);
}

// Playlists

export async function loadPlaylists(): Promise<Playlist[]> {
  const stored = (await get<Playlist[]>(PLAYLISTS)) ?? [];
  if (stored.some((playlist) => playlist.id === LIKED_SONGS)) return stored;
  const now = Date.now();
  const liked: Playlist = {
    id: LIKED_SONGS,
    name: 'Liked Songs',
    description: 'Songs you marked as favorites',
    trackIds: [],
    createdAt: now,
    updatedAt: now,
    isSystem: true,
  };
  return [liked, ...stored];
}

export function savePlaylists(playlists: Playlist[]): Promise<void> {
  return set(PLAYLISTS, playlists);
}

// Settings

export async function loadProfile(): Promise<UserProfile> {
  return { name: (await get<UserProfile>(PROFILE))?.name ?? '' };
}

export function saveProfile(profile: UserProfile): Promise<void> {
  return set(PROFILE, profile);
}

export interface PlayerSettings {
  isShuffle: boolean;
  repeatMode: RepeatMode;
}

export function loadPlayerSettings(): Promise<PlayerSettings | undefined> {
  return get(PLAYER_SETTINGS);
}

export function savePlayerSettings(settings: PlayerSettings): Promise<void> {
  return set(PLAYER_SETTINGS, settings);
}
