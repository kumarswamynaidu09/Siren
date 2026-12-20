import { Music, type LucideIcon } from 'lucide-react';
import { useLibrary } from '../library/LibraryContext';
import type { Track } from '../types';

interface CoverProps {
  track?: Track;
  /** Must set the size and corner radius. */
  className: string;
  fallback?: LucideIcon;
}

export function Cover({ track, className, fallback: Fallback = Music }: CoverProps) {
  const { coverUrl } = useLibrary();
  const url = track && coverUrl(track);
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-surface-variant text-on-surface-variant ${className}`}
    >
      {url ? (
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Fallback className="size-2/5" />
      )}
    </div>
  );
}
