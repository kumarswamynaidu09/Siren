import express, { type Express } from 'express';
import type { AssistantReply, AssistantRequest, ToolName } from '../src/assistant/protocol.ts';

type Parameters = Record<string, { type: string; description?: string; [key: string]: unknown }>;

function tool(
  name: ToolName,
  description: string,
  properties: Parameters = {},
  required = Object.keys(properties),
) {
  return {
    type: 'function',
    function: { name, description, parameters: { type: 'object', properties, required } },
  };
}

const limit = { limit: { type: 'number', description: 'Maximum number of songs to return.' } };

const TOOLS = [
  tool('search_local_music', "Search the user's library by title, artist, album or file name.", {
    query: { type: 'string' },
  }),
  tool('play_local_track', "Play a song from the user's library.", {
    trackId: { type: 'string', description: 'Exact id of a song in the library.' },
  }),
  tool(
    'get_rotation',
    'Show the most played songs.',
    { period: { type: 'string', enum: ['all', 'month', 'week'] }, ...limit },
    ['period'],
  ),
  tool('get_favorites', 'Show favorite songs.', limit, []),
  tool('get_recently_added', 'Show recently added songs.', limit, []),
  tool('get_recently_played', 'Show recently played songs.', limit, []),
  tool(
    'create_playlist',
    'Create a playlist.',
    { name: { type: 'string' }, description: { type: 'string' } },
    ['name'],
  ),
  tool('add_tracks_to_playlist', 'Add songs from the library to an existing playlist.', {
    playlistId: { type: 'string', description: 'Id or name of the playlist.' },
    trackIds: { type: 'array', items: { type: 'string' }, description: 'Exact song ids.' },
  }),
  tool('search_online_music', 'Look a song up online. This finds details, not downloads.', {
    query: { type: 'string' },
  }),
];

interface Provider {
  url: string;
  key: string;
  model: string;
}

/** Values still set to the placeholders from .env.example count as missing. */
function setting(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && !value.startsWith('MY_') ? value : undefined;
}

function chooseProvider(customKey?: string): Provider | null {
  const mistral = (key: string): Provider => ({
    url: 'https://api.mistral.ai/v1/chat/completions',
    key,
    model: 'mistral-small-latest',
  });
  if (customKey) return mistral(customKey);

  const compatibleKey = setting('FREELLM_API_KEY') ?? setting('OPENAI_API_KEY');
  const base = setting('FREELLM_BASE_URL') ?? setting('OPENAI_BASE_URL');
  if (compatibleKey) {
    const root = (base ?? 'https://api.freellmapi.com/v1').replace(/\/+$/, '');
    return {
      url: root.endsWith('/chat/completions') ? root : `${root}/chat/completions`,
      key: compatibleKey,
      model: setting('FREELLM_MODEL') ?? setting('AI_MODEL') ?? 'auto',
    };
  }
  const mistralKey = setting('MISTRAL_API_KEY');
  return mistralKey ? mistral(mistralKey) : null;
}

function systemPrompt({ tracks, playlists }: AssistantRequest): string {
  return `You are Siren, the assistant inside a player for music the user already owns.
Use a tool whenever the request needs the library or an action.
Never invent songs, ids or results. If a song is not in the library, say so or search online.
Keep replies to one or two sentences.

Library (first ${tracks.length} songs): ${JSON.stringify(tracks)}
Playlists: ${JSON.stringify(playlists)}`;
}

async function ask(provider: Provider, request: AssistantRequest): Promise<AssistantReply> {
  const response = await fetch(provider.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${provider.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        { role: 'system', content: systemPrompt(request) },
        { role: 'user', content: request.message },
      ],
      tools: TOOLS,
      tool_choice: 'auto',
      temperature: 0.2,
    }),
  });
  if (!response.ok) throw new Error(`Provider replied ${response.status}`);

  const reply = (await response.json()).choices?.[0]?.message;
  const call = reply?.tool_calls?.[0]?.function;
  if (call) return { toolCall: { name: call.name, args: JSON.parse(call.arguments || '{}') } };
  if (reply?.content) return { message: reply.content };
  throw new Error('Provider sent an empty reply');
}

/** The Android app runs from its own origin, so it needs permission to call this API. */
const APP_ORIGINS = new Set(['https://localhost', 'http://localhost']);

export function createApi(): Express {
  const api = express();
  api.use('/api', (req, res, next) => {
    const { origin } = req.headers;
    if (origin && APP_ORIGINS.has(origin)) {
      res.set('Access-Control-Allow-Origin', origin).vary('Origin');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
    }
    next();
  });

  api.post('/api/siren-ai', express.json({ limit: '1mb' }), async (req, res) => {
    const { message, customApiKey, tracks = [], playlists = [] } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'A message is required.' });
      return;
    }
    const provider = chooseProvider(typeof customApiKey === 'string' ? customApiKey : undefined);
    if (!provider) {
      res.json({ error: 'No AI provider is configured.' } satisfies AssistantReply);
      return;
    }
    try {
      res.json(await ask(provider, { message, tracks, playlists }));
    } catch (error) {
      console.error('Assistant request failed:', error);
      res.json({ error: "Couldn't reach the AI provider." } satisfies AssistantReply);
    }
  });

  return api;
}
