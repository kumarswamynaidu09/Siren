/** Where a track's audio lives. Only `copy` takes up space inside Siren. */
export type TrackSource =
  | { kind: 'device'; uri: string }
  | { kind: 'folder'; folderId: string; path: string }
  | { kind: 'copy' };

export interface Track {
  id: string;
  /** File name, including extension. */
  name: string;
  title: string;
  artist: string;
  album: string;
  /** Seconds. */
  duration: number;
  /** Bytes. */
  size: number;
  type: string;
  extension: string;
  /** Folder the file sits in. */
  path: string;
  addedAt: number;
  lastPlayedAt: number | null;
  playCount: number;
  isFavorite: boolean;
  coverId?: string;
  /** kbps */
  bitrate?: number;
  sampleRate?: number;
  bitDepth?: number;
  lossless?: boolean;
  source: TrackSource;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  isSystem?: boolean;
}

export interface UserProfile {
  name: string;
}

export type RepeatMode = 'off' | 'all' | 'one';
export type NavTab = 'home' | 'library' | 'rotation' | 'playlists';
export type Period = 'all' | 'month' | 'week';
