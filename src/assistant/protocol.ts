/** Shared by the app and the server. */

export type ToolName =
  | 'search_local_music'
  | 'play_local_track'
  | 'get_rotation'
  | 'get_favorites'
  | 'get_recently_added'
  | 'get_recently_played'
  | 'create_playlist'
  | 'add_tracks_to_playlist'
  | 'search_online_music';

export interface ToolCall {
  name: ToolName;
  /** Written by a language model, so nothing in here can be trusted to have the right type. */
  args: Record<string, unknown>;
}

export interface AssistantRequest {
  message: string;
  /** The user's own Mistral key, when they have set one. */
  customApiKey?: string;
  tracks: {
    id: string;
    title: string;
    artist: string;
    album: string;
    playCount: number;
    isFavorite: boolean;
  }[];
  playlists: { id: string; name: string }[];
}

export interface AssistantReply {
  toolCall?: ToolCall;
  message?: string;
  error?: string;
}
