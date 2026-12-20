import {
  ChevronDown, Heart, ListMusic, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward,
} from 'lucide-react';
import { useState } from 'react';
import { useLibrary } from '../library/LibraryContext';
import { usePlaybackPosition, usePlayer } from '../player/PlayerContext';
import { formatAudio, formatDuration } from '../utils/format';
import { Cover } from './Cover';
import { IconButton } from './IconButton';

interface NowPlayingProps {
  onClose: () => void;
  onOpenQueue: () => void;
}

export function NowPlaying({ onClose, onOpenQueue }: NowPlayingProps) {
  const player = usePlayer();
  const { toggleFavorite } = useLibrary();
  const { currentTrack: track, isPlaying, isShuffle, repeatMode } = player;
  if (!track) return null;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-surface">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between">
          <IconButton icon={ChevronDown} label="Close player" onClick={onClose} />
          <span className="text-xs text-on-surface-variant">{formatAudio(track)}</span>
          <IconButton icon={ListMusic} label="Queue" onClick={onOpenQueue} />
        </header>

        <div className="flex flex-1 items-center justify-center py-8">
          <Cover track={track} className="aspect-square w-full max-w-80 rounded-2xl" />
        </div>

        <div className="mb-6 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-bold">{track.title}</h1>
            <p className="truncate text-sm text-on-surface-variant">
              {track.artist} • {track.album}
            </p>
          </div>
          <IconButton
            icon={Heart}
            label={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={() => toggleFavorite(track.id)}
            active={track.isFavorite}
            filled={track.isFavorite}
          />
        </div>

        <SeekBar />

        <div className="mt-6 flex items-center justify-between">
          <IconButton
            icon={Shuffle}
            label="Shuffle"
            onClick={player.toggleShuffle}
            active={isShuffle}
          />
          <IconButton
            icon={SkipBack}
            label="Previous song"
            onClick={player.previous}
            size="lg"
            filled
          />
          <button
            onClick={player.togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex size-18 items-center justify-center rounded-full bg-accent text-white transition hover:brightness-110"
          >
            {isPlaying ? (
              <Pause className="size-8" fill="currentColor" />
            ) : (
              <Play className="ml-1 size-8" fill="currentColor" />
            )}
          </button>
          <IconButton icon={SkipForward} label="Next song" onClick={player.next} size="lg" filled />
          <IconButton
            icon={repeatMode === 'one' ? Repeat1 : Repeat}
            label={`Repeat: ${repeatMode}`}
            onClick={player.toggleRepeat}
            active={repeatMode !== 'off'}
          />
        </div>
      </div>
    </div>
  );
}

function SeekBar() {
  const { seek } = usePlayer();
  const { currentTime, duration } = usePlaybackPosition();
  // While dragging, the bar follows the finger and playback stays where it is.
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? currentTime;
  const commit = () => {
    if (dragged !== null) seek(dragged);
    setDragged(null);
  };

  return (
    <div>
      <input
        type="range"
        aria-label="Position in song"
        aria-valuetext={formatDuration(shown)}
        min={0}
        max={duration || 1}
        step={0.1}
        value={shown}
        onChange={(event) => setDragged(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="w-full cursor-pointer accent-accent"
      />
      <div className="flex justify-between text-xs tabular-nums text-on-surface-variant">
        <span>{formatDuration(shown)}</span>
        <span>{formatDuration(duration)}</span>
      </div>
    </div>
  );
}
