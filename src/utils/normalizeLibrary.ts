import { AUTHORITY_SOURCES_BY_CAT, MEDIA_CATEGORIES } from '@/config/mediaConfig';
import { cleanGenres, cleanTags } from '@/utils/genreUtils';
import { normalizeRussianPersonList, normalizeRussianPersonNames } from '@/utils/personUtils';
import type {
  LibraryPayload,
  MediaCategory,
  MediaItem,
  MediaStatus,
  MediaSubType,
  RawMediaItem,
} from '@/types/media';

const VALID_STATUS_SET = new Set<MediaStatus>([
  'Watching',
  'Completed',
  'Planned',
  'On Hold',
  'Dropped',
]);

function toTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function toNullableInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
}

function toRating(value: unknown, max: number): number {
  if (value === null || value === undefined || value === '') return 0;
  const cleaned = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
  if (!Number.isFinite(cleaned)) return 0;
  return Math.min(max, Math.max(0, cleaned));
}

function toStringList(value: unknown): string[] {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,;/|]/)
      : [];

  const seen = new Set<string>();
  const result: string[] = [];

  for (const entry of rawList) {
    const clean = toTrimmedString(entry);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

export function normalizeCategory(raw?: string): MediaCategory {
  const clean = toTrimmedString(raw).toLowerCase() as MediaCategory;
  return MEDIA_CATEGORIES.includes(clean) ? clean : 'movie';
}

export function normalizeStatus(raw?: string): MediaStatus {
  const clean = toTrimmedString(raw);
  if (clean === 'Playing' || clean === 'Reading' || clean === 'Watching') {
    return 'Watching';
  }
  if (VALID_STATUS_SET.has(clean as MediaStatus)) {
    return clean as MediaStatus;
  }
  return 'Completed';
}

export function normalizeSubType(raw?: string): MediaSubType {
  return toTrimmedString(raw).toLowerCase() === 'animated' ? 'animated' : 'live';
}

export function normalizeMediaItem(
  raw: RawMediaItem,
  fallbackTimestamp = Date.now(),
  index = 0,
): MediaItem {
  const category = normalizeCategory(raw.category);
  const parsedUpdated =
    typeof raw.updatedAt === 'number'
      ? raw.updatedAt
      : parseInt(String(raw.updatedAt ?? ''), 10);
  const updatedAt =
    Number.isFinite(parsedUpdated) && parsedUpdated > 0 ? parsedUpdated : fallbackTimestamp;

  const id = toTrimmedString(raw.id) || `item-${fallbackTimestamp}-${index}`;
  const defaultSource = AUTHORITY_SOURCES_BY_CAT[category][0] || 'IMDb';

  const director = toTrimmedString(raw.director);
  const author = toTrimmedString(raw.author);
  const actors = toStringList(raw.actors);

  return {
    id,
    updatedAt,
    title: toTrimmedString(raw.title) || toTrimmedString(raw.titleRu) || 'Untitled',
    titleRu: toTrimmedString(raw.titleRu),
    titleRomaji: toTrimmedString(raw.titleRomaji),
    category,
    subType: normalizeSubType(raw.subType),
    platform: toTrimmedString(raw.platform),
    storeUrl: toTrimmedString(raw.storeUrl),
    year: toNullableInt(raw.year),
    duration: category === 'movie' ? toNullableInt(raw.duration) : null,
    seasons: category === 'series' || category === 'anime' ? toNullableInt(raw.seasons) : null,
    episodes: category === 'series' || category === 'anime' ? toNullableInt(raw.episodes) : null,
    genres: cleanGenres(raw.genres),
    tags: cleanTags(raw.tags),
    status: normalizeStatus(raw.status),
    myRating: toRating(raw.myRating, 10),
    authorityRating: toRating(raw.authorityRating, 100),
    authoritySource: toTrimmedString(raw.authoritySource) || defaultSource,
    director,
    directorRu: normalizeRussianPersonNames(toTrimmedString(raw.directorRu), director),
    actors,
    actorsRu: normalizeRussianPersonList(toStringList(raw.actorsRu), actors),
    studio: toTrimmedString(raw.studio),
    author,
    authorRu: normalizeRussianPersonNames(toTrimmedString(raw.authorRu), author),
    poster: toTrimmedString(raw.poster),
    trailerUrl: toTrimmedString(raw.trailerUrl),
    description: toTrimmedString(raw.description),
    notes: toTrimmedString(raw.notes),
  };
}

export function parseLibraryPayload(rawData: unknown): LibraryPayload | null {
  if (!rawData) return null;

  if (Array.isArray(rawData)) {
    const now = Date.now();
    return {
      version: 4,
      lastModified: now,
      items: rawData
        .filter((item): item is RawMediaItem => Boolean(item && typeof item === 'object'))
        .map((item, idx) => normalizeMediaItem(item, now, idx)),
    };
  }

  if (typeof rawData === 'object' && rawData !== null) {
    const obj = rawData as {
      version?: number | string;
      lastModified?: number | string;
      deletedIds?: unknown;
      items?: unknown;
    };
    if (!Array.isArray(obj.items)) return null;

    const parsedModified = parseInt(String(obj.lastModified ?? ''), 10);
    const lastModified =
      Number.isFinite(parsedModified) && parsedModified > 0 ? parsedModified : Date.now();
    const parsedVersion = parseInt(String(obj.version ?? ''), 10);
    const version = Number.isFinite(parsedVersion) && parsedVersion > 0 ? parsedVersion : 4;

    const deletedIds =
      obj.deletedIds && typeof obj.deletedIds === 'object' && !Array.isArray(obj.deletedIds)
        ? (obj.deletedIds as Record<string, number>)
        : undefined;

    return {
      version,
      lastModified,
      deletedIds,
      items: obj.items
        .filter((item): item is RawMediaItem => Boolean(item && typeof item === 'object'))
        .map((item, idx) => normalizeMediaItem(item, lastModified, idx)),
    };
  }

  return null;
}

export function buildLibraryPayload(
  items: MediaItem[],
  lastModified = Date.now(),
): LibraryPayload {
  return {
    version: 4,
    lastModified,
    items,
  };
}
