import { ExternalLink, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OnlineSong } from '../assistant/catalog';
import { IconButton } from './IconButton';

/** Songs from Apple's catalog, with 30-second previews. */
export function OnlineResults({ songs }: { songs: OnlineSong[] }) {
  const [playingId, setPlayingId] = useState<number | null>(null);
  const previewUrl = songs.find((song) => song.id === playingId)?.previewUrl;

  useEffect(() => {
    if (!previewUrl) return;
    const audio = new Audio(previewUrl);
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    return () => audio.pause();
  }, [previewUrl]);

  return (
    <section className="mb-4 rounded-2xl bg-surface-container p-3">
      <h2 className="mb-2 px-1 text-sm font-bold">From Apple Music</h2>
      <ul>
        {songs.map((song) => (
          <li key={song.id} className="flex items-center gap-3 p-1">
            <img
              src={song.artworkUrl}
              alt=""
              className="size-11 rounded-lg bg-surface-variant object-cover"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{song.title}</span>
              <span className="block truncate text-xs text-on-surface-variant">
                {song.artist}
                {song.album && ` • ${song.album}`}
              </span>
            </span>
            {song.previewUrl && (
              <IconButton
                icon={song.id === playingId ? Pause : Play}
                label={song.id === playingId ? 'Stop preview' : `Preview ${song.title}`}
                onClick={() => setPlayingId(song.id === playingId ? null : song.id)}
              />
            )}
            {song.url && (
              <a
                href={song.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${song.title} in Apple Music`}
                className="flex size-10 items-center justify-center text-on-surface-variant hover:text-on-surface"
              >
                <ExternalLink className="size-4.5" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
