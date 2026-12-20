import {
  Check, Heart, Info, ListMusic, ListPlus, ListStart, Plus, Share2, Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useLibrary } from '../library/LibraryContext';
import { usePlayer } from '../player/PlayerContext';
import type { Track } from '../types';
import { formatAudio, formatBytes, formatDuration } from '../utils/format';
import { CreatePlaylistForm } from './CreatePlaylist';
import { MenuItem, Modal } from './Modal';

interface TrackMenuProps {
  track: Track;
  onClose: () => void;
}

type View = 'actions' | 'playlists' | 'new-playlist' | 'details';

export function TrackMenu({ track, onClose }: TrackMenuProps) {
  const { playlists, addToPlaylist, removeTrack, toggleFavorite } = useLibrary();
  const { playNext } = usePlayer();
  const [view, setView] = useState<View>('actions');

  const andClose = (action: () => unknown) => () => {
    action();
    onClose();
  };

  const share = async () => {
    const text = `${track.title} by ${track.artist}`;
    if (navigator.share) await navigator.share({ title: track.title, text }).catch(() => {});
    else await navigator.clipboard?.writeText(text);
  };

  const remove = () => {
    const note =
      track.source.kind === 'copy'
        ? 'This also deletes the copy stored in Siren.'
        : 'The file stays where it is.';
    if (!confirm(`Remove "${track.title}" from Siren? ${note}`)) return;
    removeTrack(track.id);
    onClose();
  };

  if (view === 'details') return <TrackDetails track={track} onClose={onClose} />;

  if (view === 'new-playlist') {
    return (
      <Modal title="New playlist" onClose={onClose}>
        <CreatePlaylistForm
          onCreated={(playlist) => {
            addToPlaylist(playlist.id, [track.id]);
            onClose();
          }}
        />
      </Modal>
    );
  }

  if (view === 'playlists') {
    return (
      <Modal title="Add to playlist" onClose={onClose}>
        <MenuItem icon={<Plus className="size-5" />} onClick={() => setView('new-playlist')}>
          New playlist
        </MenuItem>
        {playlists.map((playlist) => (
          <MenuItem
            key={playlist.id}
            icon={<ListMusic className="size-5" />}
            onClick={andClose(() => addToPlaylist(playlist.id, [track.id]))}
          >
            <span className="flex-1 truncate">{playlist.name}</span>
            {playlist.trackIds.includes(track.id) && (
              <Check className="size-4 text-accent" aria-label="Already added" />
            )}
          </MenuItem>
        ))}
      </Modal>
    );
  }

  return (
    <Modal title={track.title} onClose={onClose}>
      <MenuItem icon={<ListStart className="size-5" />} onClick={andClose(() => playNext(track))}>
        Play next
      </MenuItem>
      <MenuItem icon={<ListPlus className="size-5" />} onClick={() => setView('playlists')}>
        Add to playlist
      </MenuItem>
      <MenuItem
        icon={<Heart className="size-5" fill={track.isFavorite ? 'currentColor' : 'none'} />}
        onClick={andClose(() => toggleFavorite(track.id))}
      >
        {track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      </MenuItem>
      <MenuItem icon={<Info className="size-5" />} onClick={() => setView('details')}>
        File details
      </MenuItem>
      <MenuItem icon={<Share2 className="size-5" />} onClick={andClose(share)}>
        Share
      </MenuItem>
      <MenuItem icon={<Trash2 className="size-5" />} onClick={remove} danger>
        Remove from Siren
      </MenuItem>
    </Modal>
  );
}

const STORAGE: Record<Track['source']['kind'], string> = {
  device: 'On your phone, not copied',
  folder: 'In your folder, not copied',
  copy: 'Copied into Siren',
};

function TrackDetails({ track, onClose }: TrackMenuProps) {
  const rows: Record<string, string | undefined> = {
    File: track.name,
    Folder: track.path,
    Format: formatAudio(track),
    'Sample rate': track.sampleRate ? `${track.sampleRate / 1000} kHz` : undefined,
    Length: formatDuration(track.duration),
    Size: formatBytes(track.size),
    Storage: STORAGE[track.source.kind],
    Plays: String(track.playCount),
  };
  return (
    <Modal title="File details" onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        {Object.entries(rows).map(
          ([label, value]) =>
            value && (
              <div key={label} className="contents">
                <dt className="text-on-surface-variant">{label}</dt>
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ),
        )}
      </dl>
    </Modal>
  );
}
