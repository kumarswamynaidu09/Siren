import type { Track, TrackSource } from '../types';
import { newId } from '../utils/id';
import { sameBytes } from './blobs';
import { storeCover } from './covers';
import { loadAudio, patchTrack, replaceCopy, saveTrack } from './db';
import { extensionOf, type AudioDetails } from './tags';

/** A song found by a scan, before anything has been saved. */
export interface Candidate {
  source: TrackSource;
  name: string;
  size: number;
  path: string;
  read: () => Promise<Blob>;
  describe: () => Promise<AudioDetails>;
}

export interface ImportResult {
  added: number;
  alreadyInLibrary: number;
  failed: number;
  /** Bytes released by swapping stored copies for links to the original files. */
  freed: number;
  outOfSpace: boolean;
}

/** Identifies the original file, or null for songs that only exist as a copy inside Siren. */
function locationOf(source: TrackSource): string | null {
  switch (source.kind) {
    case 'device':
      return source.uri;
    case 'folder':
      return `${source.folderId}/${source.path}`;
    case 'copy':
      return null;
  }
}

function sameRoot(a: TrackSource, b: TrackSource): boolean {
  if (a.kind === 'folder' && b.kind === 'folder') return a.folderId === b.folderId;
  return a.kind === 'device' && b.kind === 'device';
}

const fingerprint = (song: { name: string; size: number }) => `${song.name}|${song.size}`;

/**
 * Adds scanned songs to the library without storing any song twice. A song Siren holds a copy of
 * is switched to the original file and the copy deleted, after comparing the two byte for byte.
 */
export async function importSongs(
  candidates: Candidate[],
  library: Track[],
  onProgress: (done: number, total: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = {
    added: 0,
    alreadyInLibrary: 0,
    failed: 0,
    freed: 0,
    outOfSpace: false,
  };
  const known = new Set(library.map((track) => locationOf(track.source)));
  const scanned = new Set(candidates.map((song) => locationOf(song.source)));
  const byFingerprint = new Map<string, Pick<Track, 'id' | 'source'>[]>();
  const remember = (track: Track) => {
    const key = fingerprint(track);
    const { id, source } = track;
    byFingerprint.set(key, [...(byFingerprint.get(key) ?? []), { id, source }]);
  };
  library.forEach(remember);

  /** Returns true when the library already covers this song. */
  const reconcile = async (song: Candidate): Promise<boolean> => {
    const location = locationOf(song.source);
    if (location && known.has(location)) return true;

    for (const track of byFingerprint.get(fingerprint(song)) ?? []) {
      if (track.source.kind === 'copy') {
        const copy = await loadAudio(track.id);
        if (!copy || !(await sameBytes(copy, await song.read()))) continue;
        if (song.source.kind !== 'copy') {
          await replaceCopy(track.id, { source: song.source, path: song.path });
          track.source = song.source;
          result.freed += song.size;
        }
        return true;
      }
      if (song.source.kind === 'copy') return true;
      const moved = sameRoot(track.source, song.source) && !scanned.has(locationOf(track.source));
      if (moved) {
        await patchTrack(track.id, { source: song.source, path: song.path });
        track.source = song.source;
        return true;
      }
    }
    return false;
  };

  const add = async (song: Candidate, addedAt: number) => {
    const { cover, ...details } = await song.describe();
    const { duration } = details;
    const track: Track = {
      ...details,
      id: newId(),
      name: song.name,
      size: song.size,
      extension: extensionOf(song.name),
      path: song.path,
      addedAt,
      lastPlayedAt: null,
      playCount: 0,
      isFavorite: false,
      bitrate: duration > 0 ? Math.round((song.size * 8) / duration / 1000) : undefined,
      coverId: cover && (await storeCover(cover)),
      source: song.source,
    };
    await saveTrack(track, song.source.kind === 'copy' ? await song.read() : undefined);
    remember(track);
    result.added++;
  };

  const startedAt = Date.now();
  for (const [index, song] of candidates.entries()) {
    try {
      if (await reconcile(song)) result.alreadyInLibrary++;
      // Counting down keeps "recently added" in scan order.
      else await add(song, startedAt - index);
    } catch (error) {
      if ((error as DOMException).name === 'QuotaExceededError') {
        result.outOfSpace = true;
        break;
      }
      console.warn(`Could not import ${song.name}`, error);
      result.failed++;
    }
    onProgress(index + 1, candidates.length);
  }
  return result;
}
