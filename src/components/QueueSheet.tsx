import { X } from 'lucide-react';
import { usePlayer } from '../player/PlayerContext';
import { Cover } from './Cover';
import { IconButton } from './IconButton';
import { Modal } from './Modal';

export function QueueSheet({ onClose }: { onClose: () => void }) {
  const { queue, currentIndex, playQueueIndex, removeFromQueue, clearQueue } = usePlayer();

  return (
    <Modal
      title="Queue"
      onClose={onClose}
      action={
        queue.length > 1 && (
          <button onClick={clearQueue} className="px-2 text-xs text-error hover:underline">
            Clear
          </button>
        )
      }
    >
      <ul>
        {queue.map((track, index) => (
          <li
            key={`${track.id}-${index}`}
            className={`list-row flex items-center rounded-xl ${
              index === currentIndex ? 'bg-accent/10' : 'hover:bg-surface-container'
            }`}
          >
            <button
              onClick={() => playQueueIndex(index)}
              className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left"
            >
              <Cover track={track} className="size-10 rounded-lg" />
              <span className="min-w-0">
                <span
                  className={`block truncate text-sm font-medium ${
                    index === currentIndex ? 'text-accent' : ''
                  }`}
                >
                  {track.title}
                </span>
                <span className="block truncate text-xs text-on-surface-variant">
                  {track.artist}
                </span>
              </span>
            </button>
            <IconButton
              icon={X}
              label={`Remove ${track.title} from queue`}
              onClick={() => removeFromQueue(index)}
            />
          </li>
        ))}
      </ul>
    </Modal>
  );
}
