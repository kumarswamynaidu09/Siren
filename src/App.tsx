import { FolderOpen, LoaderCircle, Plus, Settings as SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { AddMusic } from './components/AddMusic';
import { BottomNav } from './components/BottomNav';
import { Button } from './components/Button';
import { IconButton } from './components/IconButton';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlaying } from './components/NowPlaying';
import { QueueSheet } from './components/QueueSheet';
import { Settings } from './components/Settings';
import { TrackMenu } from './components/TrackMenu';
import { useLibrary } from './library/LibraryContext';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { PlaylistsScreen } from './screens/PlaylistsScreen';
import { RotationScreen } from './screens/RotationScreen';
import type { NavTab, Track } from './types';

export function App() {
  const { isLoading, tracks, trackById } = useLibrary();
  const [tab, setTab] = useState<NavTab>('home');
  const [menuTrackId, setMenuTrackId] = useState<string | null>(null);
  const [isAddingMusic, setIsAddingMusic] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <LoaderCircle className="size-8 animate-spin text-accent" aria-label="Loading library" />
      </div>
    );
  }

  const menuTrack = menuTrackId ? trackById.get(menuTrackId) : undefined;
  const addMusic = () => setIsAddingMusic(true);
  const openMenu = (track: Track) => setMenuTrackId(track.id);

  return (
    <>
      <header className="sticky top-0 z-20 bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-xl items-center gap-2.5 px-6">
          <img src="/logo.webp" alt="" className="size-8 rounded-lg" />
          <span className="flex-1 text-lg font-bold">Siren</span>
          <IconButton icon={Plus} label="Add music" onClick={addMusic} />
          <IconButton
            icon={SettingsIcon}
            label="Settings"
            onClick={() => setIsSettingsOpen(true)}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-6 pb-48">
        {tracks.length === 0 ? (
          <Welcome onAddMusic={addMusic} />
        ) : (
          <>
            {tab === 'home' && <HomeScreen onSelectTab={setTab} onOpenMenu={openMenu} />}
            {tab === 'library' && <LibraryScreen onOpenMenu={openMenu} />}
            {tab === 'rotation' && <RotationScreen onOpenMenu={openMenu} />}
            {tab === 'playlists' && <PlaylistsScreen onOpenMenu={openMenu} />}
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30">
        <MiniPlayer onOpen={() => setIsPlayerOpen(true)} />
        <BottomNav current={tab} onSelect={setTab} />
      </div>

      {isPlayerOpen && (
        <NowPlaying
          onClose={() => setIsPlayerOpen(false)}
          onOpenQueue={() => setIsQueueOpen(true)}
        />
      )}
      {isQueueOpen && <QueueSheet onClose={() => setIsQueueOpen(false)} />}
      {menuTrack && (
        <TrackMenu key={menuTrack.id} track={menuTrack} onClose={() => setMenuTrackId(null)} />
      )}
      {isAddingMusic && <AddMusic onClose={() => setIsAddingMusic(false)} />}
      {isSettingsOpen && <Settings onClose={() => setIsSettingsOpen(false)} />}
    </>
  );
}

function Welcome({ onAddMusic }: { onAddMusic: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 pt-24 text-center">
      <img src="/logo.webp" alt="" className="size-24 rounded-2xl" />
      <h1 className="text-2xl font-bold">Play the music you already have</h1>
      <p className="max-w-xs text-sm text-on-surface-variant">
        Siren can play songs straight from where they are stored, without saving them twice.
      </p>
      <Button icon={FolderOpen} onClick={onAddMusic}>
        Add music
      </Button>
    </div>
  );
}
