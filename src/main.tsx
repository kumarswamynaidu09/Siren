import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { LibraryProvider } from './library/LibraryContext';
import { PlayerProvider } from './player/PlayerContext';

createRoot(document.getElementById('root')!).render(
  <LibraryProvider>
    <PlayerProvider>
      <App />
    </PlayerProvider>
  </LibraryProvider>,
);
