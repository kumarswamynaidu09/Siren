import { ChevronRight, Disc3, Folder, LoaderCircle, Mic, Music, Search, User, X } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { runAssistant, type AssistantOutcome } from '../assistant/assistant';
import { isCommand } from '../assistant/intents';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { Cover } from '../components/Cover';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { OnlineResults } from '../components/OnlineResults';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library/LibraryContext';
import { groupTracks, search } from '../library/queries';
import { usePlayer } from '../player/PlayerContext';
import type { Track } from '../types';
import { count, formatDuration } from '../utils/format';
import { canListen, listen } from '../utils/speech';

const VIEWS = { songs: 'Songs', albums: 'Albums', artists: 'Artists', folders: 'Folders' };
type View = keyof typeof VIEWS;

const SORTS = {
  recent: 'Recently played',
  plays: 'Most played',
  title: 'Title',
  artist: 'Artist',
  added: 'Date added',
};
type Sort = keyof typeof SORTS;

const COMPARE: Record<Sort, (a: Track, b: Track) => number> = {
  recent: (a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0),
  plays: (a, b) => b.playCount - a.playCount,
  title: (a, b) => a.title.localeCompare(b.title),
  artist: (a, b) => a.artist.localeCompare(b.artist),
  added: (a, b) => b.addedAt - a.addedAt,
};

export function LibraryScreen({ onOpenMenu }: { onOpenMenu: (track: Track) => void }) {
  const library = useLibrary();
  const { play } = usePlayer();
  const [view, setView] = useState<View>('songs');
  const [sort, setSort] = useState<Sort>('title');
  const [query, setQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [answer, setAnswer] = useState<AssistantOutcome | null>(null);

  const tracks = useMemo(
    () => answer?.tracks ?? [...search(library.tracks, query)].sort(COMPARE[sort]),
    [answer, library.tracks, query, sort],
  );

  const reset = () => {
    setQuery('');
    setAnswer(null);
  };

  const ask = async (message: string) => {
    setIsThinking(true);
    setAnswer(null);
    try {
      const outcome = await runAssistant(message, library.tracks, library.playlists, {
        play,
        createPlaylist: library.createPlaylist,
        addToPlaylist: library.addToPlaylist,
      });
      setAnswer(outcome);
      if (outcome.tracks) setView('songs');
    } finally {
      setIsThinking(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') reset();
    if (event.key !== 'Enter' || !query.trim()) return;
    if (isCommand(query) || tracks.length === 0) ask(query);
  };

  const startListening = async () => {
    setIsListening(true);
    const heard = await listen();
    setIsListening(false);
    if (!heard) return;
    setQuery(heard);
    setAnswer(null);
    if (isCommand(heard)) ask(heard);
  };

  return (
    <div>
      <div className="sticky top-16 z-10 -mx-6 space-y-3 bg-surface px-6 pb-3 pt-2">
        <div className="flex items-center rounded-xl border border-white/10 bg-surface-container-low pl-3.5 focus-within:border-accent">
          <Search className="size-5 text-on-surface-variant" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setAnswer(null);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search, or ask Siren to play something"
            aria-label="Search your music or ask Siren"
            className="h-12 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-on-surface-variant"
          />
          {query ? (
            <IconButton icon={X} label="Clear search" onClick={reset} />
          ) : (
            canListen && (
              <IconButton
                icon={Mic}
                label="Search by voice"
                onClick={startListening}
                active={isListening}
              />
            )
          )}
        </div>

        {isThinking && (
          <p role="status" className="flex items-center gap-2 text-sm text-on-surface-variant">
            <LoaderCircle className="size-4 animate-spin" /> One moment…
          </p>
        )}
        {answer && (
          <div role="status" className="flex items-center gap-2 text-sm">
            <span className={`flex-1 ${answer.isError ? 'text-error' : ''}`}>{answer.message}</span>
            <IconButton icon={X} label="Dismiss" onClick={reset} />
          </div>
        )}

        <Chips options={VIEWS} value={view} onChange={setView} />

        {view === 'songs' && (
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>{count(tracks.length, 'song')}</span>
            {!answer?.tracks && (
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as Sort)}
                aria-label="Sort songs by"
                className="rounded-lg bg-surface-container px-3 py-1.5 font-medium text-on-surface outline-none"
              >
                {Object.entries(SORTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {answer?.onlineSongs && <OnlineResults songs={answer.onlineSongs} />}

      {tracks.length === 0 ? (
        <EmptyState icon={Music} title={`Nothing in your library matches "${query}"`}>
          <Button variant="secondary" onClick={() => ask(query)} disabled={isThinking}>
            Ask Siren
          </Button>
        </EmptyState>
      ) : view === 'songs' ? (
        <ul>
          {tracks.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              queue={tracks}
              onOpenMenu={onOpenMenu}
              detail={formatDuration(track.duration)}
            />
          ))}
        </ul>
      ) : (
        <Groups view={view} tracks={tracks} />
      )}
    </div>
  );
}

const GROUPS = {
  albums: {
    icon: Disc3,
    shape: 'rounded-lg',
    key: (t: Track) => `${t.album}\n${t.artist}`,
    name: (t: Track) => t.album,
  },
  artists: {
    icon: User,
    shape: 'rounded-full',
    key: (t: Track) => t.artist,
    name: (t: Track) => t.artist,
  },
  folders: {
    icon: Folder,
    shape: 'rounded-lg',
    key: (t: Track) => t.path,
    name: (t: Track) => t.path,
  },
};

function Groups({ view, tracks }: { view: keyof typeof GROUPS; tracks: Track[] }) {
  const { play } = usePlayer();
  const { icon, shape, key, name } = GROUPS[view];
  const groups = useMemo(() => groupTracks(tracks, key, name), [key, name, tracks]);

  return (
    <ul>
      {groups.map((group) => (
        <li key={group.key} className="list-row">
          <button
            onClick={() => play(group.tracks[0], group.tracks)}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-surface-container-low"
          >
            <Cover
              track={view === 'folders' ? undefined : group.tracks.find((track) => track.coverId)}
              fallback={icon}
              className={`size-12 ${shape}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{group.name}</span>
              <span className="block truncate text-xs text-on-surface-variant">
                {view === 'albums' && `${group.tracks[0].artist} • `}
                {count(group.tracks.length, 'song')}
              </span>
            </span>
            <ChevronRight className="size-5 text-on-surface-variant" />
          </button>
        </li>
      ))}
    </ul>
  );
}
