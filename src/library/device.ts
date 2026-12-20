import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Candidate } from './importer';
import { extensionOf, namesFromFile, UNKNOWN_ALBUM } from './tags';

/** One row of Android's own music index. */
interface DeviceSong {
  uri: string;
  name: string;
  title?: string;
  artist?: string;
  album?: string;
  albumId: string;
  durationMs: number;
  size: number;
  type: string;
  path: string;
}

/** Implemented in android/app/src/main/java/com/getcapacitor/myapp/MusicLibraryPlugin.java */
interface MusicLibraryPlugin {
  /** Asks for audio access if needed, then lists every song Android knows about. */
  scan(): Promise<{ songs: DeviceSong[] }>;
  /** Base64 image, missing when the song has no artwork. */
  artwork(options: { uri: string }): Promise<{ image?: string }>;
}

const MusicLibrary = registerPlugin<MusicLibraryPlugin>('MusicLibrary');

export const isNativeApp = Capacitor.isNativePlatform();

/** URL the WebView can stream a content:// file from without copying it. */
export function deviceAudioUrl(uri: string): string {
  return Capacitor.convertFileSrc(uri);
}

async function loadArtwork(uri: string): Promise<Blob | undefined> {
  const { image } = await MusicLibrary.artwork({ uri });
  if (!image) return undefined;
  const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: 'image/jpeg' });
}

export async function scanDevice(): Promise<Candidate[]> {
  const { songs } = await MusicLibrary.scan();
  // One artwork lookup per album, not per song.
  const artwork = new Map<string, Promise<Blob | undefined>>();

  return songs.map(
    (song): Candidate => ({
      source: { kind: 'device', uri: song.uri },
      name: song.name,
      size: song.size,
      path: song.path,
      read: async () => (await fetch(deviceAudioUrl(song.uri))).blob(),
      describe: async () => {
        if (!artwork.has(song.albumId)) {
          artwork.set(song.albumId, loadArtwork(song.uri).catch(() => undefined));
        }
        const guess = namesFromFile(song.name);
        return {
          title: song.title || guess.title,
          artist: song.artist || guess.artist,
          album: song.album || UNKNOWN_ALBUM,
          duration: Math.round(song.durationMs / 1000),
          type: song.type || `audio/${extensionOf(song.name)}`,
          lossless: /flac|wav|alac|aiff/.test(song.type),
          cover: await artwork.get(song.albumId),
        };
      },
    }),
  );
}
