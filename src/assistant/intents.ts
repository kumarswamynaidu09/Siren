import { search } from '../library/queries';
import type { Track } from '../types';
import type { ToolCall } from './protocol';

const ONLINE = /\b(online|on the (web|internet))\b/i;
const PLAY = /^(play|start|put on|listen to|queue)\s+/i;
const SHUFFLE = /^shuffle\b/i;
const NEW_PLAYLIST = /^(create|make|new)\s+(a\s+)?(new\s+)?playlist\s*(called|named)?\s*/i;
const ADD_TO = /^add .+ to /i;
const ROTATION = /\b(rotation|most played|top (songs?|tracks?))\b/i;
const FAVORITES = /\b(favou?rites?|liked|starred)\b/i;
const RECENTLY_ADDED = /\b(recently added|newest|latest songs|new songs)\b/i;
const RECENTLY_PLAYED = /\b(recently played|last played|history)\b/i;
const REQUEST = /^(show my|get my|what are my|can you|please|find (songs|music) by|what songs)\b/i;
const ANYTHING = /^(something|anything|random|music|a song)?$/i;

const COMMANDS = [
  ONLINE, /^(play|listen to|queue)\s/i, SHUFFLE, NEW_PLAYLIST, ADD_TO, ROTATION,
  FAVORITES, RECENTLY_ADDED, RECENTLY_PLAYED, REQUEST,
];

/** Tells a request such as "play something" apart from a plain search. */
export function isCommand(query: string): boolean {
  const text = query.trim();
  return COMMANDS.some((pattern) => pattern.test(text));
}

function playRandom(tracks: Track[]): ToolCall | null {
  const track = tracks[Math.floor(Math.random() * tracks.length)];
  return track ? { name: 'play_local_track', args: { trackId: track.id } } : null;
}

/** Understands common requests without a server. */
export function parseIntent(message: string, tracks: Track[]): ToolCall {
  const text = message.trim();
  const online = (query: string): ToolCall => ({
    name: 'search_online_music',
    args: { query: query || text },
  });

  if (ONLINE.test(text)) {
    return online(
      text.replace(ONLINE, '').replace(/^\s*(search|find|look up)\b\s*(for\b)?/i, '').trim(),
    );
  }
  if (SHUFFLE.test(text)) return playRandom(tracks) ?? online('');
  if (PLAY.test(text)) {
    const query = text.replace(PLAY, '').replace(/^(song|track)\s+/i, '');
    if (ANYTHING.test(query)) return playRandom(tracks) ?? online(query);
    const [match] = search(tracks, query);
    return match ? { name: 'play_local_track', args: { trackId: match.id } } : online(query);
  }
  if (NEW_PLAYLIST.test(text)) {
    return { name: 'create_playlist', args: { name: text.replace(NEW_PLAYLIST, '') } };
  }
  if (ROTATION.test(text)) {
    const period = /week/i.test(text) ? 'week' : /month/i.test(text) ? 'month' : 'all';
    return { name: 'get_rotation', args: { period } };
  }
  if (FAVORITES.test(text)) return { name: 'get_favorites', args: {} };
  if (RECENTLY_ADDED.test(text)) return { name: 'get_recently_added', args: {} };
  if (RECENTLY_PLAYED.test(text)) return { name: 'get_recently_played', args: {} };

  const query = text
    .replace(/^(search|find|show|look\s?up)\s+((songs|tracks|music)\s+)?((by|from|for)\s+)?/i, '')
    .trim();
  return search(tracks, query).length > 0
    ? { name: 'search_local_music', args: { query } }
    : online(query);
}
