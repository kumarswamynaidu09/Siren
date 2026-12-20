import { Pause, Play, SkipForward, X } from 'lucide-react';
import { usePlaybackPosition, usePlayer } from '../player/PlayerContext';
import { Cover } from './Cover';
import { IconButton } from './IconButton';

export function MiniPlayer({ onOpen }: { onOpen: () => void }) {
  const { currentTrack, isPlaying, error, togglePlay, next, dismissError } = usePlayer();
  const { currentTime, duration } = usePlaybackPosition();
  if (!currentTrack) return null;

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-2">
      {error && (
        <div
          role="alert"
          className="mb-2 flex items-center gap-2 rounded-xl bg-surface-container-high py-1 pl-4 pr-1 text-xs text-error"
        >
          <span className="flex-1">{error}</span>
          <IconButton icon={X} label="Dismiss" onClick={dismissError} />
        </div>
      )}
      <div className="relative flex items-center overflow-hidden rounded-xl bg-surface-container-high pr-1">
        <div
          className="absolute left-0 top-0 h-0.5 bg-accent"
          style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
        />
        <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-2.5 text-left">
          <Cover track={currentTrack} className="size-11 rounded-lg" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{currentTrack.title}</span>
            <span className="block truncate text-xs text-on-surface-variant">
              {currentTrack.artist}
            </span>
          </span>
        </button>
        <IconButton
          icon={isPlaying ? Pause : Play}
          label={isPlaying ? 'Pause' : 'Play'}
          onClick={togglePlay}
          filled
        />
        <IconButton icon={SkipForward} label="Next song" onClick={next} />
      </div>
    </div>
  );
}
