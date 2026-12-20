import type { Playlist, Track } from '../types';
import { sameBytes } from './blobs';
import { storeCover } from './covers';
import {
  deleteTracks,
  loadAudio,
  loadPlaylists,
  loadStoredTracks,
  patchTrack,
  savePlaylists,
  saveTrack,
  type StoredTrack,
} from './db';

interface LibraryData {
  tracks: Track[];
  playlists: Playlist[];
}

/**
 * Older versions kept audio and full-size art inside each track record, and every rescan added
 * the whole library again under new ids. This splits those records and merges the repeats.
 */
export async function loadAndMigrate(): Promise<LibraryData> {
  const tracks: Track[] = [];
  for (const record of await loadStoredTracks()) {
    tracks.push(record.source ? record : await splitRecord(record));
  }
  return mergeRepeats(tracks, await loadPlaylists());
}

async function splitRecord(record: StoredTrack): Promise<Track> {
  const { file, coverBlob, hasEmbeddedCover, formatLabel, ...rest } = record as StoredTrack & {
    hasEmbeddedCover?: boolean;
    formatLabel?: string;
  };
  const track: Track = { ...rest, source: { kind: 'copy' } };
  try {
    if (coverBlob) track.coverId = await storeCover(coverBlob);
    await saveTrack(track, file);
  } catch (error) {
    // Most likely out of space. The old record is untouched and still plays.
    console.warn(`Could not migrate ${record.name}`, error);
  }
  return track;
}

async function mergeRepeats(tracks: Track[], playlists: Playlist[]): Promise<LibraryData> {
  const replacedBy = new Map<string, string>();
  const survivors = new Map<string, Track[]>();
  // Oldest first, so the original record of each song is the one that stays.
  for (const track of [...tracks].sort((a, b) => a.addedAt - b.addedAt)) {
    const key = `${track.name}|${track.size}`;
    const candidates = survivors.get(key) ?? [];
    const original = await findIdentical(track, candidates);
    if (!original) {
      survivors.set(key, [...candidates, track]);
      continue;
    }
    original.playCount += track.playCount;
    original.isFavorite ||= track.isFavorite;
    original.lastPlayedAt = Math.max(original.lastPlayedAt ?? 0, track.lastPlayedAt ?? 0) || null;
    replacedBy.set(track.id, original.id);
  }
  if (replacedBy.size === 0) return { tracks, playlists };

  const kept = [...survivors.values()].flat();
  const merged = playlists.map((playlist) => ({
    ...playlist,
    trackIds: [...new Set(playlist.trackIds.map((id) => replacedBy.get(id) ?? id))],
  }));
  // Everything must point at the originals before the repeats are deleted.
  const originals = new Set(replacedBy.values());
  for (const { id, playCount, isFavorite, lastPlayedAt } of kept) {
    if (originals.has(id)) await patchTrack(id, { playCount, isFavorite, lastPlayedAt });
  }
  await savePlaylists(merged);
  await deleteTracks([...replacedBy.keys()]);
  return { tracks: kept, playlists: merged };
}

async function findIdentical(track: Track, candidates: Track[]): Promise<Track | undefined> {
  for (const candidate of candidates) {
    const [a, b] = await Promise.all([loadAudio(candidate.id), loadAudio(track.id)]);
    if (a && b && (await sameBytes(a, b))) return candidate;
  }
  return undefined;
}
