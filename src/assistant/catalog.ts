export interface OnlineSong {
  id: number;
  title: string;
  artist: string;
  album?: string;
  url?: string;
  previewUrl?: string;
  artworkUrl?: string;
}

interface ITunesSong {
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  trackViewUrl?: string;
  previewUrl?: string;
  artworkUrl100?: string;
}

/** Looks songs up in Apple's public catalog, which needs no key. */
export async function searchCatalog(query: string): Promise<OnlineSong[]> {
  const params = new URLSearchParams({ term: query, entity: 'song', limit: '6' });
  const response = await fetch(`https://itunes.apple.com/search?${params}`);
  if (!response.ok) throw new Error(`iTunes search failed with ${response.status}`);
  const { results }: { results: ITunesSong[] } = await response.json();
  return results.map((song) => ({
    id: song.trackId,
    title: song.trackName,
    artist: song.artistName,
    album: song.collectionName,
    url: song.trackViewUrl,
    previewUrl: song.previewUrl,
    artworkUrl: song.artworkUrl100,
  }));
}
