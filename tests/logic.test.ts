import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCommand, parseIntent } from '../src/assistant/intents.ts';
import { contentKey, sameBytes } from '../src/library/blobs.ts';
import { rotation, search, shuffled } from '../src/library/queries.ts';
import { isAudioFile, namesFromFile, readId3 } from '../src/library/tags.ts';
import type { Track } from '../src/types.ts';
import { formatAudio, formatBytes, formatDuration } from '../src/utils/format.ts';

const DAY = 86_400_000;

function track(id: string, changes: Partial<Track> = {}): Track {
  return {
    id,
    name: `${id}.mp3`,
    title: id,
    artist: 'Artist',
    album: 'Album',
    duration: 200,
    size: 1000,
    type: 'audio/mpeg',
    extension: 'mp3',
    path: 'Music',
    addedAt: 0,
    lastPlayedAt: null,
    playCount: 0,
    isFavorite: false,
    source: { kind: 'copy' },
    ...changes,
  };
}

test('rotation ranks by plays and respects the period', () => {
  const now = Date.now();
  const tracks = [
    track('never'),
    track('old', { playCount: 9, lastPlayedAt: now - 60 * DAY }),
    track('new', { playCount: 2, lastPlayedAt: now - DAY }),
  ];
  assert.deepEqual(rotation(tracks).map((t) => t.id), ['old', 'new']);
  assert.deepEqual(rotation(tracks, 'week').map((t) => t.id), ['new']);
});

test('search covers title, artist, album and file name', () => {
  const tracks = [track('a', { title: 'Neon Drift' }), track('b', { artist: 'Neon Kids' }), track('c')];
  assert.deepEqual(search(tracks, ' neon ').map((t) => t.id), ['a', 'b']);
});

test('shuffled keeps every item and leaves the input alone', () => {
  const input = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffled(input).sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
});

test('sameBytes compares content, including past the first chunk', async () => {
  const bytes = new Uint8Array(2.5 * 1024 * 1024).fill(7);
  const changed = bytes.slice();
  changed[changed.length - 1] = 8;
  assert.equal(await sameBytes(new Blob([bytes]), new Blob([bytes])), true);
  assert.equal(await sameBytes(new Blob([bytes]), new Blob([changed])), false);
  assert.equal(await sameBytes(new Blob(['ab']), new Blob(['abc'])), false);
});

test('contentKey depends only on content', async () => {
  const key = await contentKey(new Blob(['cover'], { type: 'image/png' }));
  assert.equal(await contentKey(new Blob(['cover'], { type: 'image/jpeg' })), key);
  assert.notEqual(await contentKey(new Blob(['other'])), key);
});

test('file names become titles and artists', () => {
  assert.deepEqual(namesFromFile('Kaelen_Voss - Neon - Live.mp3'), {
    artist: 'Kaelen Voss',
    title: 'Neon - Live',
  });
  assert.equal(namesFromFile('Memo_24.wav').title, 'Memo_24');
  assert.equal(isAudioFile('song.FLAC'), true);
  assert.equal(isAudioFile('cover.jpg', 'image/jpeg'), false);
});

test('ID3 tags and artwork are read', async () => {
  const frame = (id: string, body: number[]) => [
    ...Buffer.from(id), 0, 0, 0, body.length, 0, 0, ...body,
  ];
  const utf16 = [1, 0xff, 0xfe, ...Buffer.from('Ünï', 'utf16le')];
  const picture = [0, ...Buffer.from('image/png'), 0, 3, ...Buffer.from('front'), 0, 9, 8, 7];
  const bytes = new Uint8Array([
    ...Buffer.from('ID3'), 3, 0, 0, 0, 0, 0, 0,
    ...frame('TIT2', utf16),
    ...frame('TPE1', [3, ...Buffer.from('Band')]),
    ...frame('APIC', picture),
    ...new Array(12).fill(0),
  ]);
  const tags = readId3(new DataView(bytes.buffer), bytes.length);
  assert.equal(tags.title, 'Ünï');
  assert.equal(tags.artist, 'Band');
  assert.equal(tags.cover?.type, 'image/png');
  assert.deepEqual([...new Uint8Array(await tags.cover!.arrayBuffer())], [9, 8, 7]);
});

test('requests are told apart from searches', () => {
  for (const text of ['play neon', 'shuffle', 'make a playlist', 'my favorites', 'x online']) {
    assert.equal(isCommand(text), true, text);
  }
  for (const text of ['neon', 'playboi', 'the weeknd']) assert.equal(isCommand(text), false, text);
});

test('requests map to the right action', () => {
  const tracks = [track('a', { title: 'Neon Drift' })];
  const cases: [string, string, Record<string, unknown>][] = [
    ['play neon', 'play_local_track', { trackId: 'a' }],
    ['play something', 'play_local_track', { trackId: 'a' }],
    ['shuffle my music', 'play_local_track', { trackId: 'a' }],
    ['play unheard', 'search_online_music', { query: 'unheard' }],
    ['search online for daft punk', 'search_online_music', { query: 'daft punk' }],
    ['create playlist called Gym', 'create_playlist', { name: 'Gym' }],
    ['make a playlist named Late Night', 'create_playlist', { name: 'Late Night' }],
    ['most played this week', 'get_rotation', { period: 'week' }],
    ['show my favorites', 'get_favorites', {}],
    ['find songs by neon', 'search_local_music', { query: 'neon' }],
  ];
  for (const [text, name, args] of cases) {
    assert.deepEqual(parseIntent(text, tracks), { name, args }, text);
  }
});

test('values are formatted for display', () => {
  assert.equal(formatDuration(65.9), '1:05');
  assert.equal(formatDuration(NaN), '0:00');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
  assert.equal(formatBytes(22 * 1024 ** 3), '22.0 GB');
  assert.equal(formatAudio(track('a', { bitrate: 192 })), 'MP3 192 kbps');
  assert.equal(
    formatAudio(track('a', { extension: 'flac', lossless: true, bitDepth: 16 })),
    'FLAC 16-bit',
  );
});
