import type { Period, Track } from '../types';

const DAY = 86_400_000;
const PERIOD_MS: Record<Period, number> = { week: 7 * DAY, month: 30 * DAY, all: Infinity };

/** Songs that have been played, most played first, optionally only those heard recently. */
export function rotation(tracks: Track[], period: Period = 'all'): Track[] {
  const since = Date.now() - PERIOD_MS[period];
  return tracks
    .filter((track) => track.playCount > 0 && (track.lastPlayedAt ?? 0) >= since)
    .sort(
      (a, b) => b.playCount - a.playCount || (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0),
    );
}

export function recentlyPlayed(tracks: Track[]): Track[] {
  return tracks
    .filter((track) => track.lastPlayedAt !== null)
    .sort((a, b) => b.lastPlayedAt! - a.lastPlayedAt!);
}

export function recentlyAdded(tracks: Track[]): Track[] {
  return [...tracks].sort((a, b) => b.addedAt - a.addedAt);
}

export function search(tracks: Track[], query: string): Track[] {
  const text = query.trim().toLowerCase();
  if (!text) return tracks;
  return tracks.filter((track) =>
    [track.title, track.artist, track.album, track.name].some((field) =>
      field.toLowerCase().includes(text),
    ),
  );
}

export function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export interface TrackGroup {
  key: string;
  name: string;
  tracks: Track[];
}

export function groupTracks(
  tracks: Track[],
  keyOf: (track: Track) => string,
  nameOf: (track: Track) => string = keyOf,
): TrackGroup[] {
  const groups = new Map<string, TrackGroup>();
  for (const track of tracks) {
    const key = keyOf(track);
    const group = groups.get(key);
    if (group) group.tracks.push(track);
    else groups.set(key, { key, name: nameOf(track), tracks: [track] });
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}
