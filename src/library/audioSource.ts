import type { Track } from '../types';
import { loadAudio } from './db';
import { deviceAudioUrl } from './device';
import { openFolderFile } from './files';

/** Something an <audio> element can play. `release` frees it once playback moves on. */
export interface PlayableAudio {
  url: string;
  release: () => void;
}

function fromBlob(blob: Blob): PlayableAudio {
  const url = URL.createObjectURL(blob);
  return { url, release: () => URL.revokeObjectURL(url) };
}

export async function openAudio({ id, source }: Track): Promise<PlayableAudio> {
  switch (source.kind) {
    case 'device':
      return { url: deviceAudioUrl(source.uri), release: () => {} };
    case 'folder':
      return fromBlob(await openFolderFile(source.folderId, source.path));
    case 'copy': {
      const blob = await loadAudio(id);
      if (!blob) throw new Error('The stored copy of this song is missing.');
      return fromBlob(blob);
    }
  }
}
