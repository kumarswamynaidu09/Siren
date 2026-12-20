import { Play, RefreshCw, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/Button';
import { Chips } from '../components/Chips';
import { EmptyState } from '../components/EmptyState';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library/LibraryContext';
import { rotation, shuffled } from '../library/queries';
import { usePlayer } from '../player/PlayerContext';
import type { Period, Track } from '../types';
import { count } from '../utils/format';

const PERIODS: Record<Period, string> = {
  all: 'All time',
  month: 'This month',
  week: 'This week',
};

export function RotationScreen({ onOpenMenu }: { onOpenMenu: (track: Track) => void }) {
  const { tracks } = useLibrary();
  const { play } = usePlayer();
  const [period, setPeriod] = useState<Period>('all');
  const ranked = rotation(tracks, period);
  const playAll = (list: Track[]) => play(list[0], list);

  return (
    <div className="space-y-5 pt-4">
      <div>
        <h1 className="text-3xl font-extrabold">Your rotation</h1>
        <p className="text-sm text-on-surface-variant">The songs you keep coming back to.</p>
      </div>
      <Chips options={PERIODS} value={period} onChange={setPeriod} />
      {ranked.length === 0 ? (
        <EmptyState icon={RefreshCw} title="Nothing played yet">
          <p className="text-xs text-on-surface-variant">Songs show up here once you play them.</p>
        </EmptyState>
      ) : (
        <>
          <div className="flex gap-3 *:flex-1">
            <Button icon={Play} onClick={() => playAll(ranked)}>
              Play
            </Button>
            <Button icon={Shuffle} variant="secondary" onClick={() => playAll(shuffled(ranked))}>
              Shuffle
            </Button>
          </div>
          <ol>
            {ranked.map((track, index) => (
              <TrackRow
                key={track.id}
                track={track}
                queue={ranked}
                onOpenMenu={onOpenMenu}
                leading={
                  <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-on-surface-variant">
                    {index + 1}
                  </span>
                }
                detail={count(track.playCount, 'play')}
              />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
