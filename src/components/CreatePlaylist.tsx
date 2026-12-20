import { useState, type FormEvent } from 'react';
import { useLibrary } from '../library/LibraryContext';
import type { Playlist } from '../types';
import { Button } from './Button';
import { TextField } from './TextField';

export function CreatePlaylistForm({ onCreated }: { onCreated: (playlist: Playlist) => void }) {
  const { createPlaylist } = useLibrary();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) onCreated(await createPlaylist(name.trim(), description.trim()));
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
        autoFocus
      />
      <TextField
        label="Description (optional)"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Button type="submit" className="w-full">
        Create playlist
      </Button>
    </form>
  );
}
