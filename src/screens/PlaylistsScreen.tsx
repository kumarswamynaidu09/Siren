import { ArrowLeft, ChevronRight, Heart, ListMusic, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/Button';
import { Cover } from '../components/Cover';
import { CreatePlaylistForm } from '../components/CreatePlaylist';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { Modal } from '../components/Modal';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library/LibraryContext';
import { usePlayer } from '../player/PlayerContext';
import type { Playlist, Track } from '../types';
import { count } from '../utils/format';

type OpenMenu = (track: Track) => void;

export function PlaylistsScreen({ onOpenMenu }: { onOpenMenu: OpenMenu }) {
  const { playlists, trackById } = useLibrary();
  const [openId, setOpenId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const tracksIn = (playlist: Playlist) =>
    playlist.trackIds.map((id) => trackById.get(id)).filter((t): t is Track => t !== undefined);

  const open = playlists.find((playlist) => playlist.id === openId);
  if (open) {
    return (
      <PlaylistDetail
        playlist={open}
        tracks={tracksIn(open)}
        onBack={() => setOpenId(null)}
        onOpenMenu={onOpenMenu}
      />
    );
  }

  return (
    <div className="space-y-5 pt-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Playlists</h1>
        <Button icon={Plus} onClick={() => setIsCreating(true)}>
          New
        </Button>
      </div>
      <ul className="space-y-1">
        {playlists.map((playlist) => {
          const tracks = tracksIn(playlist);
          return (
            <li key={playlist.id}>
              <button
                onClick={() => setOpenId(playlist.id)}
                className="flex w-full items-center gap-4 rounded-xl p-2 text-left hover:bg-surface-container-low"
              >
                <Cover
                  track={tracks.find((track) => track.coverId)}
                  fallback={playlist.isSystem ? Heart : ListMusic}
                  className="size-16 rounded-xl"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{playlist.name}</span>
                  <Summary playlist={playlist} tracks={tracks} />
                </span>
                <ChevronRight className="size-5 text-on-surface-variant" />
              </button>
            </li>
          );
        })}
      </ul>
      {isCreating && (
        <Modal title="New playlist" onClose={() => setIsCreating(false)}>
          <CreatePlaylistForm onCreated={() => setIsCreating(false)} />
        </Modal>
      )}
    </div>
  );
}

function Summary({ playlist, tracks }: { playlist: Playlist; tracks: Track[] }) {
  return (
    <span className="block truncate text-xs text-on-surface-variant">
      {count(tracks.length, 'song')}
      {playlist.description && ` • ${playlist.description}`}
    </span>
  );
}

interface PlaylistDetailProps {
  playlist: Playlist;
  tracks: Track[];
  onBack: () => void;
  onOpenMenu: OpenMenu;
}

function PlaylistDetail({ playlist, tracks, onBack, onOpenMenu }: PlaylistDetailProps) {
  const { deletePlaylist } = useLibrary();
  const { play } = usePlayer();

  const remove = () => {
    if (!confirm(`Delete playlist "${playlist.name}"?`)) return;
    deletePlaylist(playlist.id);
    onBack();
  };

  return (
    <div className="space-y-5 pt-4">
      <div className="flex items-center gap-2">
        <IconButton icon={ArrowLeft} label="Back to playlists" onClick={onBack} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{playlist.name}</h1>
          <Summary playlist={playlist} tracks={tracks} />
        </div>
        {!playlist.isSystem && (
          <IconButton icon={Trash2} label="Delete playlist" onClick={remove} />
        )}
      </div>
      {tracks.length === 0 ? (
        <EmptyState icon={ListMusic} title="No songs yet">
          <p className="text-xs text-on-surface-variant">
            Open a song's options and choose “Add to playlist”.
          </p>
        </EmptyState>
      ) : (
        <>
          <Button icon={Play} onClick={() => play(tracks[0], tracks)} className="w-full">
            Play all
          </Button>
          <ul>
            {tracks.map((track) => (
              <TrackRow key={track.id} track={track} queue={tracks} onOpenMenu={onOpenMenu} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
