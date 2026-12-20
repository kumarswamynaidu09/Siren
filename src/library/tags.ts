/** Reads tags and stream details from an audio file. Anything missing falls back to the file name. */

export interface AudioDetails {
  title: string;
  artist: string;
  album: string;
  /** Seconds. */
  duration: number;
  type: string;
  sampleRate?: number;
  bitDepth?: number;
  lossless: boolean;
  cover?: Blob;
}

export const UNKNOWN_ARTIST = 'Unknown Artist';
export const UNKNOWN_ALBUM = 'Unknown Album';

const HEADER_BYTES = 256 * 1024;
const MAX_TAG_BYTES = 12 * 1024 * 1024;
const DURATION_TIMEOUT_MS = 4000;
const LOSSLESS = new Set(['flac', 'wav', 'aiff', 'alac']);
const PLAYABLE = new Set([
  'mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma', 'aiff', 'alac',
]);

function splitName(name: string): [base: string, extension: string] {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? [name.slice(0, dot), name.slice(dot + 1).toLowerCase()] : [name, ''];
}

export function extensionOf(name: string): string {
  return splitName(name)[1];
}

export function isAudioFile(name: string, type = ''): boolean {
  return type.startsWith('audio/') || PLAYABLE.has(extensionOf(name));
}

/** "Artist - Title.mp3" is the only naming convention worth guessing at. */
export function namesFromFile(name: string): { title: string; artist: string } {
  const [base] = splitName(name);
  const tidy = (text: string) => text.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const [artist, ...rest] = base.split(' - ');
  return rest.length > 0
    ? { artist: tidy(artist), title: tidy(rest.join(' - ')) }
    : { artist: UNKNOWN_ARTIST, title: base };
}

export async function readAudioDetails(file: File): Promise<AudioDetails> {
  const extension = extensionOf(file.name);
  const details: AudioDetails = {
    ...namesFromFile(file.name),
    album: UNKNOWN_ALBUM,
    duration: await readDuration(file),
    type: file.type || `audio/${extension}`,
    lossless: LOSSLESS.has(extension),
  };

  try {
    const header = new DataView(await file.slice(0, HEADER_BYTES).arrayBuffer());
    if (startsWith(header, 'ID3') && header.byteLength >= 10) {
      const end = syncsafe(header, 6) + 10;
      const needsMore = end > header.byteLength && end < MAX_TAG_BYTES;
      const view = needsMore ? new DataView(await file.slice(0, end).arrayBuffer()) : header;
      const tags = readId3(view, Math.min(end, view.byteLength));
      details.title = tags.title || details.title;
      details.artist = tags.artist || details.artist;
      details.album = tags.album || details.album;
      details.cover = tags.cover;
    } else if (startsWith(header, 'fLaC') && header.byteLength >= 42) {
      const packed = header.getUint32(18);
      details.sampleRate = packed >>> 12;
      details.bitDepth = ((packed >>> 4) & 0x1f) + 1;
    } else if (startsWith(header, 'RIFF') && header.byteLength >= 36) {
      details.sampleRate = header.getUint32(24, true);
      details.bitDepth = header.getUint16(34, true);
    }
  } catch (error) {
    console.warn(`Could not read tags from ${file.name}`, error);
  }
  return details;
}

function readDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const finish = (seconds: number) => {
      clearTimeout(timer);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? Math.round(seconds) : 0);
    };
    const timer = setTimeout(() => finish(0), DURATION_TIMEOUT_MS);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

function ascii(view: DataView, offset: number, length: number): string {
  let text = '';
  for (let i = 0; i < length; i++) text += String.fromCharCode(view.getUint8(offset + i));
  return text;
}

function startsWith(view: DataView, magic: string): boolean {
  return view.byteLength >= magic.length && ascii(view, 0, magic.length) === magic;
}

/** ID3 sizes use seven bits per byte. */
function syncsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

export function readId3(view: DataView, end: number) {
  const tags: { title?: string; artist?: string; album?: string; cover?: Blob } = {};
  const version = view.getUint8(3);
  let offset = 10;
  while (offset + 10 < end && view.getUint8(offset) !== 0) {
    const id = ascii(view, offset, 4);
    const size = version === 4 ? syncsafe(view, offset + 4) : view.getUint32(offset + 4);
    const start = offset + 10;
    if (size <= 0 || start + size > end) break;
    if (id === 'TIT2') tags.title = readText(view, start, size);
    else if (id === 'TPE1') tags.artist = readText(view, start, size);
    else if (id === 'TALB') tags.album = readText(view, start, size);
    else if (id === 'APIC') tags.cover ??= readPicture(view, start, size);
    offset = start + size;
  }
  return tags;
}

function bytesOf(view: DataView, offset: number, length: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(view.buffer as ArrayBuffer, view.byteOffset + offset, length);
}

const ENCODINGS = ['iso-8859-1', 'utf-16le', 'utf-16be', 'utf-8'];

function readText(view: DataView, offset: number, size: number): string {
  const encoding = ENCODINGS[view.getUint8(offset)] ?? ENCODINGS[0];
  return new TextDecoder(encoding)
    .decode(bytesOf(view, offset + 1, size - 1))
    .replace(/\0/g, '')
    .trim();
}

/** Layout: encoding, MIME type, NUL, picture type, description, NUL (two for UTF-16), image. */
function readPicture(view: DataView, offset: number, size: number): Blob | undefined {
  const end = offset + size;
  const encoding = view.getUint8(offset);
  let pos = offset + 1;
  const mimeStart = pos;
  while (pos < end && view.getUint8(pos) !== 0) pos++;
  const mime = ascii(view, mimeStart, pos - mimeStart);
  pos += 2;
  if (encoding === 1 || encoding === 2) {
    while (pos + 1 < end && view.getUint16(pos) !== 0) pos += 2;
    pos += 2;
  } else {
    while (pos < end && view.getUint8(pos) !== 0) pos++;
    pos++;
  }
  if (pos >= end) return undefined;
  const type = mime.startsWith('image/') ? mime : 'image/jpeg';
  return new Blob([bytesOf(view, pos, end - pos)], { type });
}
