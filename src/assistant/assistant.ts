import { isNativeApp } from '../library/device';
import { recentlyAdded, recentlyPlayed, rotation, search } from '../library/queries';
import type { Period, Playlist, Track } from '../types';
import { count } from '../utils/format';
import { searchCatalog, type OnlineSong } from './catalog';
import { parseIntent } from './intents';
import type { AssistantReply, AssistantRequest, ToolCall } from './protocol';

const API_KEY = 'siren_ai_api_key';
const MAX_TRACKS_SENT = 150;
const DEFAULT_LIMIT = 20;

// Inside the Android app the page is bundled, so the API needs a full address.
const SERVER =
  import.meta.env.VITE_API_BASE_URL ??
  (isNativeApp ? 'https://siren-production-de04.up.railway.app' : '');

export interface AssistantOutcome {
  message: string;
  isError?: boolean;
  /** Songs to show in place of the search results. */
  tracks?: Track[];
  onlineSongs?: OnlineSong[];
}

export interface AssistantActions {
  play: (track: Track, queue: Track[]) => void;
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  addToPlaylist: (playlistId: string, trackIds: string[]) => Promise<void>;
}

export function getApiKey(): string {
  return localStorage.getItem(API_KEY) ?? '';
}

export function setApiKey(key: string): void {
  if (key) localStorage.setItem(API_KEY, key);
  else localStorage.removeItem(API_KEY);
}

async function askServer(request: AssistantRequest): Promise<AssistantReply | null> {
  try {
    const response = await fetch(`${SERVER}/api/siren-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!response.ok) return null;
    const reply: AssistantReply = await response.json();
    return reply.error ? null : reply;
  } catch {
    return null;
  }
}

/** Asks the language model when there is one, and otherwise matches common phrases locally. */
export async function runAssistant(
  message: string,
  tracks: Track[],
  playlists: Playlist[],
  actions: AssistantActions,
): Promise<AssistantOutcome> {
  const reply = await askServer({
    message,
    customApiKey: getApiKey() || undefined,
    tracks: tracks
      .slice(0, MAX_TRACKS_SENT)
      .map(({ id, title, artist, album, playCount, isFavorite }) => ({
        id, title, artist, album, playCount, isFavorite,
      })),
    playlists: playlists.map(({ id, name }) => ({ id, name })),
  });
  if (reply && !reply.toolCall && reply.message) return { message: reply.message };
  const toolCall = reply?.toolCall ?? parseIntent(message, tracks);
  return runTool(toolCall, tracks, playlists, actions);
}

const fail = (message: string): AssistantOutcome => ({ message, isError: true });

function showTracks(tracks: Track[], label: string, whenEmpty: string): AssistantOutcome {
  return tracks.length > 0 ? { tracks, message: label } : fail(whenEmpty);
}

/** Finds a track by id, or by title when the model made an id up. */
function findTrack(tracks: Track[], reference: unknown): Track | undefined {
  const text = String(reference ?? '');
  if (!text) return undefined;
  return tracks.find((track) => track.id === text) ?? search(tracks, text)[0];
}

async function runTool(
  { name, args }: ToolCall,
  tracks: Track[],
  playlists: Playlist[],
  actions: AssistantActions,
): Promise<AssistantOutcome> {
  const limit = Number(args.limit) || DEFAULT_LIMIT;
  const query = String(args.query ?? '').trim();

  switch (name) {
    case 'play_local_track': {
      const track = findTrack(tracks, args.trackId);
      if (!track) return fail("That song isn't in your library.");
      actions.play(track, tracks);
      return { message: `Playing "${track.title}" by ${track.artist}.` };
    }
    case 'search_local_music': {
      const found = search(tracks, query);
      return showTracks(
        found,
        `${count(found.length, 'song')} matching "${query}".`,
        `No songs in your library match "${query}".`,
      );
    }
    case 'get_rotation': {
      const period: Period =
        args.period === 'week' || args.period === 'month' ? args.period : 'all';
      const played = rotation(tracks, period);
      return showTracks(played.slice(0, limit), 'Your most played songs.', 'Nothing played yet.');
    }
    case 'get_favorites':
      return showTracks(
        tracks.filter((track) => track.isFavorite).slice(0, limit),
        'Your favorite songs.',
        "You haven't marked any favorites yet.",
      );
    case 'get_recently_added':
      return showTracks(
        recentlyAdded(tracks).slice(0, limit),
        'Recently added songs.',
        'Your library is empty.',
      );
    case 'get_recently_played':
      return showTracks(
        recentlyPlayed(tracks).slice(0, limit),
        'Recently played songs.',
        'Nothing played yet.',
      );
    case 'create_playlist': {
      const title = String(args.name ?? '').trim() || 'New Playlist';
      await actions.createPlaylist(title, String(args.description ?? ''));
      return { message: `Created playlist "${title}".` };
    }
    case 'add_tracks_to_playlist': {
      const wanted = String(args.playlistId ?? '').toLowerCase();
      const playlist = playlists.find(
        ({ id, name: title }) => id === args.playlistId || title.toLowerCase() === wanted,
      );
      if (!playlist) return fail(`There is no playlist called "${args.playlistId}".`);
      const found = [args.trackIds]
        .flat()
        .map((reference) => findTrack(tracks, reference))
        .filter((track): track is Track => track !== undefined);
      if (found.length === 0) return fail("Those songs aren't in your library.");
      await actions.addToPlaylist(playlist.id, found.map((track) => track.id));
      return { message: `Added ${count(found.length, 'song')} to "${playlist.name}".` };
    }
    case 'search_online_music': {
      try {
        const onlineSongs = await searchCatalog(query);
        if (onlineSongs.length === 0) return fail(`Nothing found online for "${query}".`);
        return { onlineSongs, message: `Online results for "${query}".` };
      } catch {
        return fail("Couldn't search online. Check your connection.");
      }
    }
    default:
      return fail("Siren didn't understand that.");
  }
}
