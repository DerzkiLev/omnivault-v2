export type MediaCategory = 'movie' | 'series' | 'anime' | 'game' | 'book';

export type ActiveTab = 'all' | MediaCategory | 'leaderboard';

export type MediaStatus = 'Watching' | 'Completed' | 'Planned' | 'On Hold' | 'Dropped';

export type MediaSubType = 'live' | 'animated';

export type GamePlatform =
  | 'Steam'
  | 'Epic Games'
  | 'Xbox / PC'
  | 'itch.io'
  | 'GOG'
  | 'Official Site'
  | 'Other'
  | '';

export type Language = 'ru' | 'en';

export interface MediaItem {
  id: string;
  updatedAt: number;
  title: string;
  titleRu: string;
  titleRomaji: string;
  category: MediaCategory;
  subType: MediaSubType;
  platform: GamePlatform | string;
  storeUrl: string;
  year: number | null;
  duration: number | null;
  seasons: number | null;
  episodes: number | null;
  genres: string[];
  tags: string[];
  status: MediaStatus;
  myRating: number;
  authorityRating: number;
  authoritySource: string;
  director: string;
  directorRu: string;
  actors: string[];
  actorsRu: string[];
  studio: string;
  author: string;
  authorRu: string;
  poster: string;
  trailerUrl: string;
  description: string;
  notes: string;
}

export interface RawMediaItem {
  id?: string;
  updatedAt?: number | string;
  title?: string;
  titleRu?: string;
  titleRomaji?: string;
  category?: string;
  subType?: string;
  platform?: string;
  storeUrl?: string;
  year?: number | string | null;
  duration?: number | string | null;
  seasons?: number | string | null;
  episodes?: number | string | null;
  genres?: string[] | string;
  tags?: string[] | string;
  status?: string;
  myRating?: number | string;
  authorityRating?: number | string;
  authoritySource?: string;
  director?: string;
  directorRu?: string;
  actors?: string[] | string;
  actorsRu?: string[] | string;
  studio?: string;
  author?: string;
  authorRu?: string;
  poster?: string;
  trailerUrl?: string;
  description?: string;
  notes?: string;
}

export interface LibraryPayload {
  version: number;
  lastModified: number;
  items: MediaItem[];
  deletedIds?: Record<string, number>;
}
