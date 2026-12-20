import { FilePlus, FolderOpen, Smartphone } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { isNativeApp, scanDevice } from '../library/device';
import { canLinkFolders, pickedFiles, pickFolder } from '../library/files';
import type { Candidate, ImportResult } from '../library/importer';
import { useLibrary } from '../library/LibraryContext';
import { count, formatBytes } from '../utils/format';
import { Button } from './Button';
import { Modal } from './Modal';

type FindSongs = () => Promise<Candidate[] | null>;

type State =
  | { step: 'choose'; error?: string }
  | { step: 'searching' }
  | { step: 'importing'; done: number; total: number }
  | { step: 'finished'; result: ImportResult };

export function AddMusic({ onClose }: { onClose: () => void }) {
  const { importTracks } = useLibrary();
  const [state, setState] = useState<State>({ step: 'choose' });
  const isBusy = state.step === 'searching' || state.step === 'importing';

  const add = async (find: FindSongs) => {
    setState({ step: 'searching' });
    try {
      const songs = await find();
      if (!songs?.length) {
        setState({ step: 'choose', error: songs ? 'No music found there.' : undefined });
        return;
      }
      setState({ step: 'importing', done: 0, total: songs.length });
      const result = await importTracks(songs, (done, total) =>
        setState({ step: 'importing', done, total }),
      );
      setState({ step: 'finished', result });
    } catch (error) {
      setState({ step: 'choose', error: (error as Error).message });
    }
  };

  return (
    <Modal title="Add music" onClose={isBusy ? () => {} : onClose}>
      {state.step === 'choose' && (
        <div className="space-y-5">
          {state.error && (
            <p role="alert" className="text-sm text-error">
              {state.error}
            </p>
          )}
          {isNativeApp ? (
            <Choice note="Songs play from where they are. Nothing is copied.">
              <Button icon={Smartphone} onClick={() => add(scanDevice)} className="w-full">
                Find music on this phone
              </Button>
            </Choice>
          ) : (
            <BrowserChoices add={add} />
          )}
        </div>
      )}

      {isBusy && (
        <div role="status" className="space-y-3">
          <progress
            value={state.step === 'importing' ? state.done : undefined}
            max={state.step === 'importing' ? state.total : undefined}
            className="h-2 w-full accent-accent"
            aria-label="Import progress"
          />
          <p className="text-sm text-on-surface-variant">
            {state.step === 'importing'
              ? `${state.done} of ${count(state.total, 'song')}`
              : 'Looking for music…'}
          </p>
        </div>
      )}

      {state.step === 'finished' && (
        <div className="space-y-5">
          <Summary result={state.result} />
          <Button onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}

function BrowserChoices({ add }: { add: (find: FindSongs) => void }) {
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const copyFrom = (input: HTMLInputElement) => {
    const songs = pickedFiles(input.files ?? []);
    add(async () => songs);
  };

  return (
    <>
      {canLinkFolders ? (
        <Choice note="Songs play from the folder. Nothing is copied.">
          <Button icon={FolderOpen} onClick={() => add(pickFolder)} className="w-full">
            Choose a music folder
          </Button>
        </Choice>
      ) : (
        <Choice note="This browser can't play a folder in place, so each song is copied into Siren.">
          <Button icon={FolderOpen} onClick={() => folder.current?.click()} className="w-full">
            Copy a music folder
          </Button>
        </Choice>
      )}
      <Choice note="Each file is copied into Siren and takes up space.">
        <Button
          icon={FilePlus}
          variant="secondary"
          onClick={() => files.current?.click()}
          className="w-full"
        >
          Copy individual files
        </Button>
      </Choice>
      <input
        ref={files}
        type="file"
        multiple
        hidden
        accept="audio/*,.flac,.m4a,.opus"
        onChange={(event) => copyFrom(event.target)}
      />
      <input
        ref={folder}
        type="file"
        multiple
        hidden
        {...{ webkitdirectory: '' }}
        onChange={(event) => copyFrom(event.target)}
      />
    </>
  );
}

function Choice({ note, children }: { note: string; children: ReactNode }) {
  return (
    <div>
      {children}
      <p className="mt-2 text-center text-xs text-on-surface-variant">{note}</p>
    </div>
  );
}

function Summary({ result }: { result: ImportResult }) {
  return (
    <ul className="space-y-1 text-sm">
      <li className="text-lg font-bold">{count(result.added, 'song')} added</li>
      {result.alreadyInLibrary > 0 && <li>{result.alreadyInLibrary} already in your library</li>}
      {result.freed > 0 && (
        <li>{formatBytes(result.freed)} freed by playing songs from their original files</li>
      )}
      {result.failed > 0 && (
        <li className="text-error">{count(result.failed, 'file')} could not be read</li>
      )}
      {result.outOfSpace && (
        <li className="text-error">Stopped early because there is no storage space left.</li>
      )}
    </ul>
  );
}
