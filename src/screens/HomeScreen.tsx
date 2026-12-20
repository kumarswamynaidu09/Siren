import { History, RefreshCw, Shuffle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { Cover } from '../components/Cover';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library/LibraryContext';
import { recentlyAdded, recentlyPlayed, rotation, shuffled } from '../library/queries';
import { usePlayer } from '../player/PlayerContext';
import type { NavTab, Track } from '../types';
import { count, formatBytes, formatDaysAgo } from '../utils/format';

interface HomeScreenProps {
  onSelectTab: (tab: NavTab) => void;
  onOpenMenu: (track: Track) => void;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

export function HomeScreen({ onSelectTab, onOpenMenu }: HomeScreenProps) {
  const { tracks, profile } = useLibrary();
  const { play } = usePlayer();

  const played = recentlyPlayed(tracks);
  const mostPlayed = rotation(tracks);
  const added = recentlyAdded(tracks);
  const playAll = (list: Track[]) => play(list[0], list);

  return (
    <div className="space-y-8 pt-4">
      <h1 className="text-3xl font-extrabold">
        {greeting()}
        {profile.name && `, ${profile.name}`}
      </h1>

      <div className="no-scrollbar -mx-6 flex gap-2.5 overflow-x-auto px-6 *:shrink-0">
        <Button icon={Shuffle} onClick={() => playAll(shuffled(tracks))}>
          Shuffle all
        </Button>
        {mostPlayed.length > 0 && (
          <Button icon={RefreshCw} variant="secondary" onClick={() => playAll(mostPlayed)}>
            Play rotation
          </Button>
        )}
        {played.length > 0 && (
          <Button icon={History} variant="secondary" onClick={() => playAll(played)}>
            Play recent
          </Button>
        )}
      </div>

      {played.length > 0 && (
        <Section title="Recently played" link="Library" onLink={() => onSelectTab('library')}>
          <ul className="no-scrollbar -mx-6 flex gap-3.5 overflow-x-auto px-6">
            {played.slice(0, 10).map((track) => (
              <li key={track.id} className="w-36 shrink-0">
                <button onClick={() => play(track, played)} className="w-full text-left">
                  <Cover track={track} className="mb-2 size-36 rounded-2xl" />
                  <span className="block truncate text-sm font-semibold">{track.title}</span>
                  <span className="block truncate text-xs text-on-surface-variant">
                    {track.artist}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {mostPlayed.length > 0 && (
        <Section title="Your rotation" link="See all" onLink={() => onSelectTab('rotation')}>
          <ul>
            {mostPlayed.slice(0, 5).map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                queue={mostPlayed}
                onOpenMenu={onOpenMenu}
                subtitle={track.artist}
                detail={count(track.playCount, 'play')}
              />
            ))}
          </ul>
        </Section>
      )}

      <Section title="Recently added">
        <ul>
          {added.slice(0, 6).map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              queue={added}
              onOpenMenu={onOpenMenu}
              subtitle={`${track.artist} • ${formatBytes(track.size)}`}
              detail={formatDaysAgo(track.addedAt)}
            />
          ))}
        </ul>
      </Section>
    </div>
  );
}

interface SectionProps {
  title: string;
  link?: string;
  onLink?: () => void;
  children: ReactNode;
}

function Section({ title, link, onLink, children }: SectionProps) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        {link && (
          <button onClick={onLink} className="text-xs font-medium text-accent-soft hover:underline">
            {link}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
