import { EllipsisVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePlayer } from '../player/PlayerContext';
import type { Track } from '../types';
import { Cover } from './Cover';
import { IconButton } from './IconButton';

interface TrackRowProps {
  track: Track;
  /** What plays when the row is tapped, starting from this track. */
  queue: Track[];
  onOpenMenu: (track: Track) => void;
  leading?: ReactNode;
  detail?: ReactNode;
  subtitle?: string;
}

export function TrackRow({
  track,
  queue,
  onOpenMenu,
  leading,
  detail,
  subtitle = `${track.artist} • ${track.album}`,
}: TrackRowProps) {
  const { currentTrack, play } = usePlayer();
  const isCurrent = currentTrack?.id === track.id;

  return (
    <li
      className={`list-row flex items-center gap-2 rounded-xl ${
        isCurrent ? 'bg-accent/10' : 'hover:bg-surface-container-low'
      }`}
    >
      <button
        onClick={() => play(track, queue)}
        className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left"
      >
        {leading}
        <Cover track={track} className="size-12 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-sm font-semibold ${isCurrent ? 'text-accent' : ''}`}
          >
            {track.title}
          </span>
          <span className="block truncate text-xs text-on-surface-variant">{subtitle}</span>
        </span>
        {detail && (
          <span className="shrink-0 text-xs tabular-nums text-on-surface-variant">{detail}</span>
        )}
      </button>
      <IconButton
        icon={EllipsisVertical}
        label={`Options for ${track.title}`}
        onClick={() => onOpenMenu(track)}
      />
    </li>
  );
}
