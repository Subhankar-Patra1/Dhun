const BASE_URL = 'https://my-saavan-api.vercel.app';

// ── Types ──────────────────────────────────────────────────────────────────

export interface ImageQuality {
  quality: string;
  url: string;
}

export interface DownloadUrl {
  quality: string;
  url: string;
}

export interface Artist {
  id: string;
  name: string;
  role: string;
  type: string;
  image: ImageQuality[];
  url: string;
}

export interface Song {
  id: string;
  name: string;
  type: string;
  year: string | null;
  releaseDate: string | null;
  duration: number | null;
  label: string | null;
  explicitContent: boolean;
  playCount: number | null;
  language: string;
  hasLyrics: boolean;
  lyricsId: string | null;
  url: string;
  copyright: string | null;
  album: { id: string | null; name: string | null; url: string | null };
  artists: { primary: Artist[]; featured: Artist[]; all: Artist[] };
  image: ImageQuality[];
  downloadUrl: DownloadUrl[];
}

export interface Album {
  id: string;
  title: string;
  image: ImageQuality[];
  artist: string;
  url: string;
  type: string;
  description: string;
  year: string;
  language: string;
  songIds: string;
}

export interface SearchSongsResult {
  total: number;
  start: number;
  results: Song[];
}

export interface GlobalSearchResult {
  songs: { results: any[]; position: number };
  albums: { results: Album[]; position: number };
  artists: { results: any[]; position: number };
  playlists: { results: any[]; position: number };
  topQuery: { results: any[]; position: number };
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Pick the best available image URL (prefers 500x500, falls back down) */
export function getBestImage(images: ImageQuality[]): string {
  if (!images?.length) return '';
  const preferred = ['500x500', '150x150', '50x50'];
  for (const q of preferred) {
    const found = images.find(i => i.quality === q);
    if (found) return found.url;
  }
  return images[images.length - 1].url;
}

/** Pick the best stream URL (prefers 320kbps, falls back) */
export function getBestStreamUrl(urls: DownloadUrl[]): string {
  if (!urls?.length) return '';
  const preferred = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps'];
  for (const q of preferred) {
    const found = urls.find(u => u.quality === q);
    if (found) return found.url;
  }
  return urls[urls.length - 1].url;
}

/** Get primary artist name(s) from a song */
export function getPrimaryArtists(song: Song): string {
  return song.artists?.primary?.map(a => a.name).join(', ') || '';
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const json = await res.json();
  if (!json.success) throw new Error('API returned success: false');
  return json.data as T;
}

// ── API Functions ──────────────────────────────────────────────────────────

/** Global search — songs, albums, artists, playlists */
export async function globalSearch(query: string): Promise<GlobalSearchResult> {
  return get<GlobalSearchResult>(`/api/search?query=${encodeURIComponent(query)}`);
}

/** Search songs with pagination */
export async function searchSongs(query: string, page = 0, limit = 20): Promise<SearchSongsResult> {
  return get<SearchSongsResult>(
    `/api/search/songs?query=${encodeURIComponent(query)}&page=${page}&limit=${limit}`
  );
}

/** Search albums */
export async function searchAlbums(query: string, page = 0, limit = 10) {
  return get<any>(`/api/search/albums?query=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
}

/** Search artists */
export async function searchArtists(query: string, page = 0, limit = 10) {
  return get<any>(`/api/search/artists?query=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
}

/** Search playlists */
export async function searchPlaylists(query: string, page = 0, limit = 10) {
  return get<any>(`/api/search/playlists?query=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
}

/** Get song(s) by ID */
export async function getSongById(id: string): Promise<Song[]> {
  return get<Song[]>(`/api/songs?id=${id}`);
}

/** Get album by ID */
export async function getAlbumById(id: string) {
  return get<any>(`/api/albums?id=${id}`);
}

/** Get playlist by ID */
export async function getPlaylistById(id: string, page = 0, limit = 50) {
  return get<any>(`/api/playlists?id=${id}&page=${page}&limit=${limit}`);
}

/** Get artist by ID */
export async function getArtistById(id: string) {
  return get<any>(`/api/artists?id=${id}`);
}

/** Get artist songs */
export async function getArtistSongs(id: string, page = 0, sortBy = 'popularity') {
  return get<any>(`/api/artists/${id}/songs?page=${page}&sortBy=${sortBy}`);
}

/** Get lyrics by song ID */
export async function getLyrics(id: string) {
  return get<any>(`/api/songs/${id}/lyrics`);
}
