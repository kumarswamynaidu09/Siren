import { useEffect, useState, type FormEvent } from 'react';
import { getApiKey, setApiKey } from '../assistant/assistant';
import { useLibrary } from '../library/LibraryContext';
import { count, formatBytes } from '../utils/format';
import { Button } from './Button';
import { Modal } from './Modal';
import { TextField } from './TextField';

export function Settings({ onClose }: { onClose: () => void }) {
  const { profile, setProfileName } = useLibrary();
  const [name, setName] = useState(profile.name);
  const [key, setKey] = useState(getApiKey);

  const save = (event: FormEvent) => {
    event.preventDefault();
    setProfileName(name.trim());
    setApiKey(key.trim());
    onClose();
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <TextField
          label="Your name"
          value={name}
          maxLength={30}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          label="Mistral API key (optional)"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          hint="Without a key, Siren still understands simple requests like “play something”."
        />
        <StorageUse />
        <Button type="submit" className="w-full">
          Save
        </Button>
      </form>
    </Modal>
  );
}

function StorageUse() {
  const { tracks } = useLibrary();
  const [used, setUsed] = useState<number>();
  useEffect(() => {
    navigator.storage?.estimate().then(({ usage }) => setUsed(usage));
  }, [tracks]);

  const copies = tracks.filter((track) => track.source.kind === 'copy');
  const copiedBytes = copies.reduce((total, track) => total + track.size, 0);

  return (
    <section className="rounded-xl bg-surface-container p-4 text-sm">
      <h3 className="mb-2 font-semibold">Storage</h3>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-on-surface-variant">
        <dt>Used by Siren</dt>
        <dd>{used === undefined ? 'Unknown' : formatBytes(used)}</dd>
        <dt>Played from original files</dt>
        <dd>{count(tracks.length - copies.length, 'song')}</dd>
        <dt>Copied into Siren</dt>
        <dd>
          {count(copies.length, 'song')}
          {copies.length > 0 && ` (${formatBytes(copiedBytes)})`}
        </dd>
      </dl>
      {copies.length > 0 && (
        <p className="mt-3 text-xs">
          To free this space, use Add music to scan the place these songs came from. Siren then
          plays the originals and deletes its copies.
        </p>
      )}
    </section>
  );
}
