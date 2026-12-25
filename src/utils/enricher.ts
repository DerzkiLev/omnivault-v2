import type { Language, MediaCategory, MediaSubType } from '@/types/media';
import { extractSteamAppId, getSteamCoverUrl } from '@/utils/mediaHelpers';

export const TMDB_KEY_STORAGE = 'omnivault_v2_tmdb_key';
export const RAWG_KEY_STORAGE = 'omnivault_v2_rawg_key';

export function getStoredTmdbKey(): string {
  try {
    return (localStorage.getItem(TMDB_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredTmdbKey(val: string): void {
  try {
    const clean = val.trim();
    if (clean) localStorage.setItem(TMDB_KEY_STORAGE, clean);
    else localStorage.removeItem(TMDB_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredRawgKey(): string {
  try {
    return (localStorage.getItem(RAWG_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredRawgKey(val: string): void {
  try {
    const clean = val.trim();
    if (clean) localStorage.setItem(RAWG_KEY_STORAGE, clean);
    else localStorage.removeItem(RAWG_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Only factual metadata fields are ever returned by the enricher.
 * Personal fields (`myRating`, `status`, `notes`, `tags`) are intentionally excluded.
 */
export interface EnrichedFields {
  title?: string;
  titleRu?: string;
  titleRuAutoTranslated?: boolean;
  titleRomaji?: string;
  year?: number | null;
  duration?: number | null;
  seasons?: number | null;
  episodes?: number | null;
  director?: string;
  directorRu?: string;
  actors?: string[];
  studio?: string;
  author?: string;
  authorRu?: string;
  platform?: string;
  storeUrl?: string;
  genres?: string[];
  authorityRating?: number;
  authoritySource?: string;
  poster?: string;
  posterIsSteam?: boolean;
  posterIsHorizontal?: boolean;
  trailerUrl?: string;
  description?: string;
  subType?: MediaSubType;
  autoTranslatedRu?: boolean;
}

export interface EnrichResolveOptions {
  category: MediaCategory;
  needTitleRu?: boolean;
  allowAutoTranslateTitleRu?: boolean;
  needCreatorRu?: boolean;
}

export interface EnrichSearchParams {
  category: MediaCategory;
  title: string;
  year: number | null;
  author?: string;
  director?: string;
  studio?: string;
  storeUrl: string;
  lang: Language;
}

export type EnrichResolvePayload =
  | {
      provider: 'openlibrary';
      workKey?: string;
      baseFields: EnrichedFields;
    }
  | {
      provider: 'tmdb';
      category: 'movie' | 'series';
      tmdbId: number;
      lang: Language;
    }
  | {
      provider: 'rawg';
      slug?: string;
      baseFields: EnrichedFields;
      steamPoster?: string;
    };

export interface EnrichCandidate {
  id: string;
  source: string;
  title: string;
  subtitle?: string;
  year: number | null;
  poster?: string;
  rating?: string;
  isExactMatch: boolean;
  fields?: EnrichedFields;
  resolvePayload?: EnrichResolvePayload;
  noteCode?: 'steam_only';
}

export type EnrichProvider =
  | 'tmdb'
  | 'rawg'
  | 'anilist'
  | 'jikan'
  | 'openlibrary'
  | 'googlebooks'
  | 'steam';

export type EnrichSearchResult =
  | {
      ok: true;
      source: string;
      candidates: EnrichCandidate[];
      noteCode?: 'steam_only';
    }
  | {
      ok: false;
      code: 'missing_key' | 'invalid_key' | 'not_found' | 'network_error';
      provider: EnrichProvider;
      detail?: string;
    };

export type EnrichResolveResult =
  | {
      ok: true;
      source: string;
      data: EnrichedFields;
      noteCode?: 'steam_only';
    }
  | {
      ok: false;
      detail?: string;
    };

const REQUEST_TIMEOUT_MS = 10000;
const MAX_CANDIDATES = 5;

async function fetchWithTimeout(input: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function cleanPlainText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanSearchTitle(title: string): string {
  return title.replace(/\(\d{4}(?:\s*[-–—]\s*(?:\d{4}|\.\.\.)?)?\)/g, '').trim();
}

function normalizeGenreName(name: string): string {
  const lower = name.trim().toLowerCase();
  if (lower === 'science fiction' || lower === 'sci-fi & fantasy') return 'Sci-Fi';
  if (lower === 'action & adventure') return 'Action-Adventure';
  return name.trim();
}

function normalizeComparable(str: string): string {
  return str
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(str: string): string[] {
  const norm = normalizeComparable(str);
  if (!norm) return [];
  return norm.split(' ').filter((tok) => tok.length >= 2);
}

function tokenOverlapScore(query: string, target: string): number {
  const qTokens = tokenize(query);
  const tTokens = new Set(tokenize(target));
  if (qTokens.length === 0 || tTokens.size === 0) return 0;

  let hits = 0;
  for (const qt of qTokens) {
    if (tTokens.has(qt)) hits += 1;
  }
  return hits / qTokens.length;
}

function computeTitleScore(query: string, candidateTitle: string): { score: number; exact: boolean } {
  const qNorm = normalizeComparable(query);
  const cNorm = normalizeComparable(candidateTitle);
  if (!qNorm || !cNorm) return { score: 0, exact: false };
  if (qNorm === cNorm) return { score: 50, exact: true };
  if (cNorm.startsWith(qNorm) || qNorm.startsWith(cNorm)) {
    return { score: 30, exact: false };
  }
  if (cNorm.includes(qNorm)) {
    return { score: 25, exact: false };
  }
  const overlap = tokenOverlapScore(query, candidateTitle);
  return { score: overlap * 20, exact: false };
}

function yearProximityScore(targetYear: number | null, candidateYear: number | null): number {
  if (!targetYear || !candidateYear) return 0;
  const diff = Math.abs(targetYear - candidateYear);
  if (diff === 0) return 40;
  if (diff === 1) return 20;
  if (diff === 2) return 5;
  if (diff > 10) return -25;
  return 0;
}

function isYearWithinTolerance(targetYear: number | null, candidateYear: number | null): boolean {
  if (!targetYear) return true;
  if (!candidateYear) return false;
  return Math.abs(targetYear - candidateYear) <= 1;
}

// ============================================================================
// 1. ANIME: AniList GraphQL (primary, keyless) + Jikan API v4 (fallback)
// ============================================================================
interface AniListMediaNode {
  id: number;
  title?: { romaji?: string | null; english?: string | null };
  format?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  genres?: string[] | null;
  averageScore?: number | null;
  popularity?: number | null;
  description?: string | null;
  coverImage?: { extraLarge?: string | null; large?: string | null } | null;
  studios?: { nodes?: Array<{ name?: string | null }> | null } | null;
  trailer?: { id?: string | null; site?: string | null } | null;
}

interface JikanAnimeItem {
  mal_id: number;
  title?: string | null;
  title_english?: string | null;
  type?: string | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } } | null;
  episodes?: number | null;
  score?: number | null;
  members?: number | null;
  synopsis?: string | null;
  genres?: Array<{ name?: string | null }> | null;
  studios?: Array<{ name?: string | null }> | null;
  images?: { jpg?: { large_image_url?: string | null; image_url?: string | null } } | null;
  trailer?: { youtube_id?: string | null; url?: string | null } | null;
}

async function searchAniList(title: string, year: number | null): Promise<EnrichSearchResult> {
  const query = `
    query ($search: String) {
      Page(page: 1, perPage: 10) {
        media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
          id
          title { romaji english }
          format
          seasonYear
          episodes
          genres
          averageScore
          popularity
          description(asHtml: false)
          coverImage { extraLarge large }
          studios(isMain: true) { nodes { name } }
          trailer { id site }
        }
      }
    }
  `;

  try {
    const res = await fetchWithTimeout('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables: { search: title } }),
    });

    if (!res.ok) {
      return { ok: false, code: 'network_error', provider: 'anilist', detail: `HTTP ${res.status}` };
    }

    const json = (await res.json()) as { data?: { Page?: { media?: AniListMediaNode[] } } };
    const mediaList = json.data?.Page?.media ?? [];
    if (mediaList.length === 0) {
      return { ok: false, code: 'not_found', provider: 'anilist' };
    }

    const scored = mediaList.map((node) => {
      const eng = node.title?.english?.trim() || '';
      const rom = node.title?.romaji?.trim() || '';
      const engMatch = computeTitleScore(title, eng);
      const romMatch = computeTitleScore(title, rom);
      const bestTitleScore = Math.max(engMatch.score, romMatch.score);
      const titleExact = engMatch.exact || romMatch.exact;
      const candYear = node.seasonYear ?? null;
      const popScore = Math.min(15, Math.log10((node.popularity ?? 1) + 1) * 3);
      const totalScore = bestTitleScore + yearProximityScore(year, candYear) + popScore;

      const studioName = node.studios?.nodes?.[0]?.name?.trim() || '';
      const trailerUrl =
        node.trailer?.site?.toLowerCase() === 'youtube' && node.trailer.id
          ? `https://www.youtube.com/watch?v=${node.trailer.id}`
          : undefined;
      const scoreOutOf10 = node.averageScore
        ? Number((node.averageScore / 10).toFixed(1))
        : undefined;

      const fields: EnrichedFields = {
        titleRomaji: rom || undefined,
        year: candYear ?? undefined,
        seasons: 1,
        episodes: node.episodes ?? undefined,
        subType: node.format === 'MOVIE' ? 'animated' : 'live',
        genres: (node.genres ?? []).map(normalizeGenreName).filter(Boolean).slice(0, 6),
        authorityRating: scoreOutOf10,
        authoritySource: scoreOutOf10 ? 'AniList' : undefined,
        studio: studioName || undefined,
        director: studioName || undefined,
        poster: node.coverImage?.extraLarge || node.coverImage?.large || undefined,
        trailerUrl,
        description: cleanPlainText(node.description) || undefined,
      };

      const subtitleParts = [
        node.format || undefined,
        studioName || undefined,
        node.episodes ? `${node.episodes} ep.` : undefined,
      ].filter(Boolean);

      const candidate: EnrichCandidate = {
        id: `anilist-${node.id}`,
        source: 'AniList',
        title: eng || rom || title,
        subtitle: subtitleParts.join(' • ') || rom || undefined,
        year: candYear,
        poster: fields.poster,
        rating: scoreOutOf10 ? `${scoreOutOf10} AniList` : undefined,
        isExactMatch: titleExact && isYearWithinTolerance(year, candYear),
        fields,
      };

      return { totalScore, candidate };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);
    return {
      ok: true,
      source: 'AniList',
      candidates: scored.slice(0, MAX_CANDIDATES).map((s) => s.candidate),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'anilist',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function searchJikan(title: string, year: number | null): Promise<EnrichSearchResult> {
  try {
    const res = await fetchWithTimeout(
      `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=10`,
    );
    if (!res.ok) {
      return { ok: false, code: 'network_error', provider: 'jikan', detail: `HTTP ${res.status}` };
    }

    const json = (await res.json()) as { data?: JikanAnimeItem[] };
    const list = json.data ?? [];
    if (list.length === 0) {
      return { ok: false, code: 'not_found', provider: 'jikan' };
    }

    const scored = list.map((item) => {
      const rom = item.title?.trim() || '';
      const eng = item.title_english?.trim() || '';
      const engMatch = computeTitleScore(title, eng);
      const romMatch = computeTitleScore(title, rom);
      const bestTitleScore = Math.max(engMatch.score, romMatch.score);
      const titleExact = engMatch.exact || romMatch.exact;
      const candYear = item.year ?? item.aired?.prop?.from?.year ?? null;
      const popScore = Math.min(15, Math.log10((item.members ?? 1) + 1) * 2.5);
      const totalScore = bestTitleScore + yearProximityScore(year, candYear) + popScore;

      const studioName = item.studios?.[0]?.name?.trim() || '';
      const trailerUrl = item.trailer?.youtube_id
        ? `https://www.youtube.com/watch?v=${item.trailer.youtube_id}`
        : item.trailer?.url || undefined;
      const scoreOutOf10 = item.score ? Number(item.score.toFixed(1)) : undefined;

      const fields: EnrichedFields = {
        titleRomaji: rom || undefined,
        year: candYear ?? undefined,
        seasons: 1,
        episodes: item.episodes ?? undefined,
        subType: item.type === 'Movie' ? 'animated' : 'live',
        genres: (item.genres ?? [])
          .map((g) => (g.name ? normalizeGenreName(g.name) : ''))
          .filter(Boolean)
          .slice(0, 6),
        authorityRating: scoreOutOf10,
        authoritySource: scoreOutOf10 ? 'MyAnimeList' : undefined,
        studio: studioName || undefined,
        director: studioName || undefined,
        poster: item.images?.jpg?.large_image_url || item.images?.jpg?.image_url || undefined,
        trailerUrl,
        description: cleanPlainText(item.synopsis) || undefined,
      };

      const subtitleParts = [
        item.type || undefined,
        studioName || undefined,
        item.episodes ? `${item.episodes} ep.` : undefined,
      ].filter(Boolean);

      const candidate: EnrichCandidate = {
        id: `jikan-${item.mal_id}`,
        source: 'Jikan (MyAnimeList)',
        title: eng || rom || title,
        subtitle: subtitleParts.join(' • ') || rom || undefined,
        year: candYear,
        poster: fields.poster,
        rating: scoreOutOf10 ? `${scoreOutOf10} MAL` : undefined,
        isExactMatch: titleExact && isYearWithinTolerance(year, candYear),
        fields,
      };

      return { totalScore, candidate };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);
    return {
      ok: true,
      source: 'Jikan (MyAnimeList)',
      candidates: scored.slice(0, MAX_CANDIDATES).map((s) => s.candidate),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'jikan',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function searchAnime(title: string, year: number | null): Promise<EnrichSearchResult> {
  const aniListRes = await searchAniList(title, year);
  if (aniListRes.ok) return aniListRes;

  const jikanRes = await searchJikan(title, year);
  if (jikanRes.ok) return jikanRes;

  return aniListRes.code === 'not_found' && jikanRes.code === 'not_found'
    ? jikanRes
    : aniListRes;
}

// ============================================================================
// 2. BOOKS: Open Library (flexible q + limit=20) + Google Books API fallback
// ============================================================================
interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
  ratings_average?: number;
  edition_count?: number;
}

interface GoogleBooksVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    description?: string;
    categories?: string[];
    averageRating?: number;
    ratingsCount?: number;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface AuthorHints {
  compact: string;
  surname: string;
  tokens: string[];
}

function extractAuthorHints(author?: string): AuthorHints {
  if (!author) return { compact: '', surname: '', tokens: [] };
  const tokens = normalizeComparable(author)
    .split(' ')
    .filter((tok) => tok.length >= 2);
  return {
    compact: tokens.join(' '),
    surname: tokens.length > 0 ? tokens[tokens.length - 1] : '',
    tokens,
  };
}

interface ScoredBookEntry {
  authorMatched: boolean;
  totalScore: number;
  dedupeKey: string;
  hasCover: boolean;
  candidate: EnrichCandidate;
}

function scoreBookCandidate(params: {
  queryTitle: string;
  targetYear: number | null;
  authorHints: AuthorHints;
  candTitle: string;
  candAuthors: string[];
  candYear: number | null;
  hasCover: boolean;
  popularityCount: number;
}): { authorMatched: boolean; totalScore: number; isExact: boolean; dedupeKey: string } {
  const {
    queryTitle,
    targetYear,
    authorHints,
    candTitle,
    candAuthors,
    candYear,
    hasCover,
    popularityCount,
  } = params;

  const titleMatch = computeTitleScore(queryTitle, candTitle);
  const candAuthorsJoined = candAuthors.join(', ');
  const candAuthorTokens = tokenize(candAuthorsJoined);
  const candAuthorTokenSet = new Set(candAuthorTokens);

  let authorMatched = false;
  let authorScore = 0;

  if (authorHints.surname) {
    const surnameMatched = candAuthorTokenSet.has(authorHints.surname);
    const overlap = tokenOverlapScore(authorHints.compact, candAuthorsJoined);
    authorMatched = surnameMatched || overlap >= 0.5;
    if (surnameMatched) {
      authorScore = 120 + overlap * 40;
    } else if (overlap > 0) {
      authorScore = overlap * 60;
    } else {
      authorScore = -100;
    }
  }

  const coverBonus = hasCover ? 15 : 0;
  const popularityBonus = Math.min(15, Math.log2(Math.max(1, popularityCount) + 1) * 2.5);
  const totalScore =
    titleMatch.score +
    authorScore +
    yearProximityScore(targetYear, candYear) +
    coverBonus +
    popularityBonus;

  const firstAuthorHints = extractAuthorHints(candAuthors[0]);
  const dedupeKey = `${normalizeComparable(candTitle)}|${firstAuthorHints.surname}`;
  const isExact =
    titleMatch.exact &&
    (!authorHints.surname || authorMatched) &&
    isYearWithinTolerance(targetYear, candYear);

  return { authorMatched, totalScore, isExact, dedupeKey };
}

async function fetchOpenLibraryBooks(
  title: string,
  authorHints: AuthorHints,
): Promise<{ docs: OpenLibraryDoc[]; error?: { code: 'network_error'; detail?: string } }> {
  const fields =
    'key,title,author_name,first_publish_year,cover_i,subject,ratings_average,edition_count';

  try {
    const primaryUrl = authorHints.surname
      ? `https://openlibrary.org/search.json?q=${encodeURIComponent(
          `${title} ${authorHints.surname}`,
        )}&limit=20&fields=${fields}`
      : `https://openlibrary.org/search.json?title=${encodeURIComponent(
          title,
        )}&limit=20&fields=${fields}`;

    let res = await fetchWithTimeout(primaryUrl);
    if (!res.ok) {
      return { docs: [], error: { code: 'network_error', detail: `HTTP ${res.status}` } };
    }

    let json = (await res.json()) as { docs?: OpenLibraryDoc[] };
    let docs = json.docs ?? [];

    if (docs.length === 0 && authorHints.surname) {
      res = await fetchWithTimeout(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(
          title,
        )}&limit=20&fields=${fields}`,
      );
      if (res.ok) {
        json = (await res.json()) as { docs?: OpenLibraryDoc[] };
        docs = json.docs ?? [];
      }
    }

    return { docs };
  } catch (err) {
    return {
      docs: [],
      error: {
        code: 'network_error',
        detail: err instanceof Error ? err.message : undefined,
      },
    };
  }
}

async function fetchGoogleBooks(
  title: string,
  authorHints: AuthorHints,
): Promise<{ items: GoogleBooksVolume[]; error?: { code: 'network_error'; detail?: string } }> {
  const buildUrl = (query: string) =>
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=10`;

  try {
    const strictQuery = authorHints.surname
      ? `intitle:${title} inauthor:${authorHints.surname}`
      : `intitle:${title}`;
    let res = await fetchWithTimeout(buildUrl(strictQuery));
    if (!res.ok) {
      return { items: [], error: { code: 'network_error', detail: `HTTP ${res.status}` } };
    }

    let json = (await res.json()) as { items?: GoogleBooksVolume[] };
    let items = json.items ?? [];

    if (items.length === 0 && authorHints.surname) {
      res = await fetchWithTimeout(buildUrl(`${title} ${authorHints.surname}`));
      if (res.ok) {
        json = (await res.json()) as { items?: GoogleBooksVolume[] };
        items = json.items ?? [];
      }
    }

    return { items };
  } catch (err) {
    return {
      items: [],
      error: {
        code: 'network_error',
        detail: err instanceof Error ? err.message : undefined,
      },
    };
  }
}

function mapOpenLibraryDocToEntry(
  doc: OpenLibraryDoc,
  idx: number,
  queryTitle: string,
  targetYear: number | null,
  authorHints: AuthorHints,
): ScoredBookEntry {
  const docTitle = (doc.title || '').trim();
  const docAuthors = (doc.author_name ?? []).map((a) => a.trim()).filter(Boolean);
  const candYear = doc.first_publish_year ?? null;
  const hasCover = Boolean(doc.cover_i);

  const scored = scoreBookCandidate({
    queryTitle,
    targetYear,
    authorHints,
    candTitle: docTitle || queryTitle,
    candAuthors: docAuthors,
    candYear,
    hasCover,
    popularityCount: doc.edition_count ?? 1,
  });

  const genres = (doc.subject ?? [])
    .filter((s) => s.length > 2 && s.length <= 24 && !s.includes(':'))
    .slice(0, 4);
  const posterLarge = doc.cover_i
    ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
    : undefined;
  const posterMedium = doc.cover_i
    ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
    : undefined;
  const ratingNum = doc.ratings_average
    ? Number((doc.ratings_average * 2).toFixed(1))
    : undefined;

  const baseFields: EnrichedFields = {
    year: candYear ?? undefined,
    author: docAuthors[0] || undefined,
    poster: posterLarge,
    genres: genres.length > 0 ? genres : undefined,
    authorityRating: ratingNum,
    authoritySource: ratingNum ? 'Open Library' : undefined,
  };

  return {
    authorMatched: scored.authorMatched,
    totalScore: scored.totalScore,
    dedupeKey: scored.dedupeKey,
    hasCover,
    candidate: {
      id: doc.key || `ol-${idx}`,
      source: 'Open Library',
      title: docTitle || queryTitle,
      subtitle: docAuthors.join(', ') || undefined,
      year: candYear,
      poster: posterMedium,
      rating: ratingNum ? `${ratingNum} OL` : undefined,
      isExactMatch: scored.isExact,
      resolvePayload: {
        provider: 'openlibrary',
        workKey: doc.key,
        baseFields,
      },
    },
  };
}

function mapGoogleBookToEntry(
  vol: GoogleBooksVolume,
  queryTitle: string,
  targetYear: number | null,
  authorHints: AuthorHints,
): ScoredBookEntry | null {
  const info = vol.volumeInfo;
  if (!info || !info.title) return null;

  const volTitle = info.title.trim();
  const volAuthors = (info.authors ?? []).map((a) => a.trim()).filter(Boolean);
  const yearMatch = info.publishedDate ? info.publishedDate.match(/\d{4}/) : null;
  const candYear = yearMatch ? parseInt(yearMatch[0], 10) : null;

  const rawThumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '';
  const poster = rawThumb
    ? rawThumb.replace(/^http:\/\//i, 'https://').replace(/&edge=curl/gi, '')
    : undefined;
  const hasCover = Boolean(poster);

  const scored = scoreBookCandidate({
    queryTitle,
    targetYear,
    authorHints,
    candTitle: volTitle,
    candAuthors: volAuthors,
    candYear,
    hasCover,
    popularityCount: info.ratingsCount ?? 1,
  });

  const genreSet = new Set<string>();
  for (const cat of info.categories ?? []) {
    for (const part of cat.split('/')) {
      const clean = part.trim();
      if (clean) genreSet.add(clean);
      if (genreSet.size >= 4) break;
    }
    if (genreSet.size >= 4) break;
  }
  const genres = Array.from(genreSet);

  const ratingNum = info.averageRating
    ? Number((info.averageRating * 2).toFixed(1))
    : undefined;

  const fields: EnrichedFields = {
    year: candYear ?? undefined,
    author: volAuthors[0] || undefined,
    poster,
    genres: genres.length > 0 ? genres : undefined,
    authorityRating: ratingNum,
    authoritySource: ratingNum ? 'Google Books' : undefined,
    description: cleanPlainText(info.description) || undefined,
  };

  return {
    authorMatched: scored.authorMatched,
    totalScore: scored.totalScore,
    dedupeKey: scored.dedupeKey,
    hasCover,
    candidate: {
      id: `gb-${vol.id}`,
      source: 'Google Books',
      title: volTitle,
      subtitle: volAuthors.join(', ') || undefined,
      year: candYear,
      poster,
      rating: ratingNum ? `${ratingNum} GB` : undefined,
      isExactMatch: scored.isExact,
      fields,
    },
  };
}

async function searchBooks(
  title: string,
  year: number | null,
  author?: string,
): Promise<EnrichSearchResult> {
  const authorHints = extractAuthorHints(author);
  const olRes = await fetchOpenLibraryBooks(title, authorHints);
  const olEntries = olRes.docs.map((doc, idx) =>
    mapOpenLibraryDocToEntry(doc, idx, title, year, authorHints),
  );

  const hasOlAuthorMatchWithCover = authorHints.surname
    ? olEntries.some((e) => e.authorMatched && e.hasCover)
    : olEntries.some((e) => e.hasCover);

  let gbEntries: ScoredBookEntry[] = [];
  let gbError: { code: 'network_error'; detail?: string } | undefined;

  if (olEntries.length === 0 || !hasOlAuthorMatchWithCover) {
    const gbRes = await fetchGoogleBooks(title, authorHints);
    gbError = gbRes.error;
    gbEntries = gbRes.items
      .map((vol) => mapGoogleBookToEntry(vol, title, year, authorHints))
      .filter((entry): entry is ScoredBookEntry => entry !== null);
  }

  const allEntries = [...olEntries, ...gbEntries];

  if (allEntries.length === 0) {
    if (olRes.error && gbError) {
      return {
        ok: false,
        code: 'network_error',
        provider: 'openlibrary',
        detail: olRes.error.detail || gbError.detail,
      };
    }
    if (olRes.error && !gbEntries.length) {
      return {
        ok: false,
        code: 'network_error',
        provider: 'openlibrary',
        detail: olRes.error.detail,
      };
    }
    return { ok: false, code: 'not_found', provider: 'openlibrary' };
  }

  // Strictly sort matching author first (when author provided), then by total score descending
  allEntries.sort((a, b) => {
    if (authorHints.surname && a.authorMatched !== b.authorMatched) {
      return a.authorMatched ? -1 : 1;
    }
    return b.totalScore - a.totalScore;
  });

  // Deduplicate by normalized title + first author surname, keeping best/cover-equipped entry
  const dedupedMap = new Map<string, ScoredBookEntry>();
  for (const entry of allEntries) {
    const existing = dedupedMap.get(entry.dedupeKey);
    if (!existing) {
      dedupedMap.set(entry.dedupeKey, entry);
      continue;
    }
    if (!existing.hasCover && entry.hasCover && entry.authorMatched === existing.authorMatched) {
      dedupedMap.set(entry.dedupeKey, entry);
    }
  }

  const topEntries = Array.from(dedupedMap.values()).slice(0, MAX_CANDIDATES);
  const sourcesUsed = new Set(topEntries.map((e) => e.candidate.source));
  const combinedSource =
    sourcesUsed.size > 1
      ? 'Open Library + Google Books'
      : Array.from(sourcesUsed)[0] || 'Open Library';

  return {
    ok: true,
    source: combinedSource,
    candidates: topEntries.map((e) => e.candidate),
  };
}

async function resolveOpenLibraryCandidate(
  workKey: string | undefined,
  baseFields: EnrichedFields,
): Promise<EnrichResolveResult> {
  if (!workKey) {
    return { ok: true, source: 'Open Library', data: baseFields };
  }

  try {
    const workRes = await fetchWithTimeout(`https://openlibrary.org${workKey}.json`);
    if (workRes.ok) {
      const work = (await workRes.json()) as {
        description?: string | { value?: string };
      };
      let description = '';
      if (typeof work.description === 'string') {
        description = cleanPlainText(work.description);
      } else if (work.description && typeof work.description.value === 'string') {
        description = cleanPlainText(work.description.value);
      }
      return {
        ok: true,
        source: 'Open Library',
        data: {
          ...baseFields,
          description: description || undefined,
        },
      };
    }
  } catch {
    // Work description is optional; keep base fields
  }

  return { ok: true, source: 'Open Library', data: baseFields };
}

// ============================================================================
// 3. MOVIES & SERIES: TMDB API (user-supplied key, year-aware + ranked)
// ============================================================================
interface TmdbSearchEntry {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  vote_average?: number | null;
  popularity?: number | null;
}

interface TmdbDetailResponse {
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  runtime?: number | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  vote_average?: number | null;
  genres?: Array<{ id: number; name: string }>;
  created_by?: Array<{ name: string }>;
  credits?: {
    cast?: Array<{ name: string }>;
    crew?: Array<{ name: string; job: string }>;
  };
  videos?: {
    results?: Array<{ key?: string; site?: string; type?: string; official?: boolean }>;
  };
}

function buildTmdbRequest(pathAndQuery: string, key: string): { url: string; init: RequestInit } {
  const isBearer = key.length > 40 || key.startsWith('eyJ');
  if (isBearer) {
    return {
      url: `https://api.themoviedb.org/3${pathAndQuery}`,
      init: {
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: 'application/json',
        },
      },
    };
  }
  const sep = pathAndQuery.includes('?') ? '&' : '?';
  return {
    url: `https://api.themoviedb.org/3${pathAndQuery}${sep}api_key=${encodeURIComponent(key)}`,
    init: { headers: { Accept: 'application/json' } },
  };
}

async function searchTmdb(
  category: 'movie' | 'series',
  title: string,
  year: number | null,
  lang: Language,
): Promise<EnrichSearchResult> {
  const key = getStoredTmdbKey();
  if (!key) {
    return { ok: false, code: 'missing_key', provider: 'tmdb' };
  }

  const endpoint = category === 'movie' ? 'movie' : 'tv';
  const yearParam =
    year && year > 1880
      ? category === 'movie'
        ? `&year=${year}`
        : `&first_air_date_year=${year}`
      : '';

  try {
    const runSearch = async (withYear: string) => {
      const req = buildTmdbRequest(
        `/search/${endpoint}?query=${encodeURIComponent(title)}&language=en-US${withYear}`,
        key,
      );
      return fetchWithTimeout(req.url, req.init);
    };

    let searchRes = await runSearch(yearParam);
    if (searchRes.status === 401 || searchRes.status === 403) {
      return { ok: false, code: 'invalid_key', provider: 'tmdb' };
    }
    if (!searchRes.ok) {
      return {
        ok: false,
        code: 'network_error',
        provider: 'tmdb',
        detail: `HTTP ${searchRes.status}`,
      };
    }

    let searchData = (await searchRes.json()) as { results?: TmdbSearchEntry[] };
    let results = searchData.results ?? [];

    // Retry without strict year filter if nothing returned (e.g. festival vs wide release year diff)
    if (results.length === 0 && yearParam) {
      searchRes = await runSearch('');
      if (searchRes.ok) {
        searchData = (await searchRes.json()) as { results?: TmdbSearchEntry[] };
        results = searchData.results ?? [];
      }
    }

    if (results.length === 0) {
      return { ok: false, code: 'not_found', provider: 'tmdb' };
    }

    const scored = results.map((entry) => {
      const entryTitle = (entry.title || entry.name || '').trim();
      const origTitle = (entry.original_title || entry.original_name || '').trim();
      const dateStr = entry.release_date || entry.first_air_date || '';
      const candYear = dateStr ? parseInt(dateStr.slice(0, 4), 10) : null;
      const validYear = candYear && Number.isFinite(candYear) ? candYear : null;

      const tMatch = computeTitleScore(title, entryTitle);
      const oMatch = computeTitleScore(title, origTitle);
      const bestTitleScore = Math.max(tMatch.score, oMatch.score);
      const titleExact = tMatch.exact || oMatch.exact;

      const popScore = Math.min(15, Math.log10((entry.popularity ?? 1) + 1) * 5);
      const posterBonus = entry.poster_path ? 5 : 0;
      const totalScore =
        bestTitleScore + yearProximityScore(year, validYear) + popScore + posterBonus;

      const ratingNum =
        entry.vote_average && entry.vote_average > 0
          ? Number(entry.vote_average.toFixed(1))
          : undefined;

      const candidate: EnrichCandidate = {
        id: `tmdb-${endpoint}-${entry.id}`,
        source: 'TMDB',
        title: entryTitle || origTitle || title,
        subtitle: entry.overview ? entry.overview.slice(0, 95) : origTitle || undefined,
        year: validYear,
        poster: entry.poster_path
          ? `https://image.tmdb.org/t/p/w185${entry.poster_path}`
          : undefined,
        rating: ratingNum ? `${ratingNum} TMDB` : undefined,
        isExactMatch: titleExact && isYearWithinTolerance(year, validYear),
        resolvePayload: {
          provider: 'tmdb',
          category,
          tmdbId: entry.id,
          lang,
        },
      };

      return { totalScore, candidate };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);
    return {
      ok: true,
      source: 'TMDB',
      candidates: scored.slice(0, MAX_CANDIDATES).map((s) => s.candidate),
    };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'tmdb',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function resolveTmdbCandidate(
  category: 'movie' | 'series',
  tmdbId: number,
  lang: Language,
): Promise<EnrichResolveResult> {
  const key = getStoredTmdbKey();
  if (!key) {
    return { ok: false, detail: 'Missing TMDB key' };
  }

  const endpoint = category === 'movie' ? 'movie' : 'tv';
  try {
    const detailReq = buildTmdbRequest(
      `/${endpoint}/${tmdbId}?language=en-US&append_to_response=credits,videos`,
      key,
    );
    const detailPromise = fetchWithTimeout(detailReq.url, detailReq.init);
    const ruReq = buildTmdbRequest(`/${endpoint}/${tmdbId}?language=ru-RU`, key);
    const ruPromise = fetchWithTimeout(ruReq.url, ruReq.init).catch(() => null);

    const [detailRes, ruRes] = await Promise.all([detailPromise, ruPromise]);
    if (!detailRes.ok) {
      return { ok: false, detail: `HTTP ${detailRes.status}` };
    }

    const detail = (await detailRes.json()) as TmdbDetailResponse;
    let ruDetail: TmdbDetailResponse | null = null;
    if (ruRes && ruRes.ok) {
      ruDetail = (await ruRes.json()) as TmdbDetailResponse;
    }

    const dateStr = detail.release_date || detail.first_air_date || '';
    const parsedYear = dateStr ? parseInt(dateStr.slice(0, 4), 10) : null;

    const genres = (detail.genres ?? [])
      .map((g) => normalizeGenreName(g.name))
      .filter(Boolean);
    const isAnimated = (detail.genres ?? []).some((g) => g.name.toLowerCase() === 'animation');

    const directors =
      category === 'movie'
        ? (detail.credits?.crew ?? [])
            .filter((c) => c.job === 'Director')
            .map((c) => c.name)
            .slice(0, 2)
        : (detail.created_by ?? []).map((c) => c.name).slice(0, 2);

    const actors = (detail.credits?.cast ?? [])
      .map((c) => c.name)
      .filter(Boolean)
      .slice(0, 5);

    const videos = detail.videos?.results ?? [];
    const ytTrailer =
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
      videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
      videos.find((v) => v.site === 'YouTube');

    const titleRu =
      ruDetail && (ruDetail.title || ruDetail.name)
        ? (ruDetail.title || ruDetail.name || '').trim()
        : undefined;
    const overviewText =
      (lang === 'ru' && ruDetail?.overview ? ruDetail.overview : detail.overview) || '';

    return {
      ok: true,
      source: 'TMDB',
      data: {
        title: (detail.title || detail.name || '').trim() || undefined,
        titleRu: titleRu || undefined,
        year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : undefined,
        duration: category === 'movie' && detail.runtime ? detail.runtime : undefined,
        seasons:
          category === 'series' && detail.number_of_seasons ? detail.number_of_seasons : undefined,
        episodes:
          category === 'series' && detail.number_of_episodes
            ? detail.number_of_episodes
            : undefined,
        subType: isAnimated ? 'animated' : 'live',
        genres: genres.length > 0 ? genres : undefined,
        director: directors.join(', ') || undefined,
        actors: actors.length > 0 ? actors : undefined,
        authorityRating:
          detail.vote_average && detail.vote_average > 0
            ? Number(detail.vote_average.toFixed(1))
            : undefined,
        authoritySource: detail.vote_average && detail.vote_average > 0 ? 'TMDB' : undefined,
        poster: detail.poster_path
          ? `https://image.tmdb.org/t/p/w500${detail.poster_path}`
          : undefined,
        trailerUrl: ytTrailer?.key
          ? `https://www.youtube.com/watch?v=${ytTrailer.key}`
          : undefined,
        description: cleanPlainText(overviewText) || undefined,
      },
    };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : undefined };
  }
}

// ============================================================================
// 4. GAMES: Steam APP_ID Cover + RAWG API (optional key, year-aware + ranked)
// ============================================================================
interface RawgSearchItem {
  id?: number;
  slug?: string;
  name?: string;
  released?: string;
  background_image?: string;
  metacritic?: number | null;
  added?: number | null;
  genres?: Array<{ name?: string }>;
}

interface RawgDetailResponse {
  description_raw?: string;
  developers?: Array<{ name?: string }>;
  publishers?: Array<{ name?: string }>;
}

interface RawgStoresResponse {
  results?: Array<{ url?: string }>;
}

async function searchGames(
  title: string,
  year: number | null,
  storeUrl: string,
): Promise<EnrichSearchResult> {
  const steamAppId = extractSteamAppId(storeUrl);
  const steamPoster = steamAppId ? getSteamCoverUrl(steamAppId) : undefined;
  const rawgKey = getStoredRawgKey();

  const steamOnlyResult = (): EnrichSearchResult => ({
    ok: true,
    source: 'Steam',
    noteCode: 'steam_only',
    candidates: [
      {
        id: `steam-${steamAppId}`,
        source: 'Steam',
        title: title || `Steam App #${steamAppId}`,
        year,
        poster: steamPoster,
        isExactMatch: true,
        noteCode: 'steam_only',
        fields: {
          poster: steamPoster,
          posterIsSteam: true,
          posterIsHorizontal: false,
          platform: 'Steam',
        },
      },
    ],
  });

  if (!rawgKey) {
    if (steamPoster) return steamOnlyResult();
    return { ok: false, code: 'missing_key', provider: 'rawg' };
  }

  if (!title) {
    if (steamPoster) return steamOnlyResult();
    return { ok: false, code: 'not_found', provider: 'rawg' };
  }

  try {
    const searchRes = await fetchWithTimeout(
      `https://api.rawg.io/api/games?search=${encodeURIComponent(
        title,
      )}&page_size=10&key=${encodeURIComponent(rawgKey)}`,
    );

    if (searchRes.status === 401 || searchRes.status === 403) {
      return { ok: false, code: 'invalid_key', provider: 'rawg' };
    }
    if (!searchRes.ok) {
      if (steamPoster) return steamOnlyResult();
      return {
        ok: false,
        code: 'network_error',
        provider: 'rawg',
        detail: `HTTP ${searchRes.status}`,
      };
    }

    const searchData = (await searchRes.json()) as { results?: RawgSearchItem[] };
    const results = searchData.results ?? [];
    if (results.length === 0) {
      if (steamPoster) return steamOnlyResult();
      return { ok: false, code: 'not_found', provider: 'rawg' };
    }

    const scored = results.map((game, idx) => {
      const gameName = (game.name || '').trim();
      const releasedYear = game.released ? parseInt(game.released.slice(0, 4), 10) : null;
      const validYear = releasedYear && Number.isFinite(releasedYear) ? releasedYear : null;

      const tMatch = computeTitleScore(title, gameName);
      const popScore = Math.min(15, Math.log10((game.added ?? 1) + 1) * 3);
      const totalScore = tMatch.score + yearProximityScore(year, validYear) + popScore;

      const genres = (game.genres ?? [])
        .map((g) => (g.name ? normalizeGenreName(g.name) : ''))
        .filter(Boolean);

      const hasRawgBg = Boolean(game.background_image);
      const baseFields: EnrichedFields = {
        poster: steamPoster || game.background_image || undefined,
        posterIsSteam: Boolean(steamPoster),
        posterIsHorizontal: !steamPoster && hasRawgBg,
        platform: steamPoster ? 'Steam' : undefined,
        year: validYear ?? undefined,
        genres: genres.length > 0 ? genres : undefined,
        authorityRating: game.metacritic || undefined,
        authoritySource: game.metacritic ? 'Metacritic' : undefined,
      };

      const candidate: EnrichCandidate = {
        id: `rawg-${game.id ?? game.slug ?? idx}`,
        source: steamPoster ? 'Steam + RAWG' : 'RAWG',
        title: gameName || title,
        subtitle: genres.slice(0, 3).join(', ') || undefined,
        year: validYear,
        poster: steamPoster || game.background_image || undefined,
        rating: game.metacritic ? `${game.metacritic} MC` : undefined,
        isExactMatch: tMatch.exact && isYearWithinTolerance(year, validYear),
        resolvePayload: {
          provider: 'rawg',
          slug: game.slug,
          baseFields,
          steamPoster,
        },
      };

      return { totalScore, candidate };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);
    return {
      ok: true,
      source: steamPoster ? 'Steam + RAWG' : 'RAWG',
      candidates: scored.slice(0, MAX_CANDIDATES).map((s) => s.candidate),
    };
  } catch (err) {
    if (steamPoster) return steamOnlyResult();
    return {
      ok: false,
      code: 'network_error',
      provider: 'rawg',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function resolveRawgCandidate(
  slug: string | undefined,
  baseFields: EnrichedFields,
  steamPoster?: string,
): Promise<EnrichResolveResult> {
  const rawgKey = getStoredRawgKey();
  const baseSource = steamPoster ? 'Steam + RAWG' : 'RAWG';
  if (!slug || !rawgKey) {
    return {
      ok: true,
      source: baseSource,
      data: steamPoster
        ? { ...baseFields, poster: steamPoster, posterIsSteam: true, posterIsHorizontal: false }
        : baseFields,
    };
  }

  try {
    const detailPromise = fetchWithTimeout(
      `https://api.rawg.io/api/games/${encodeURIComponent(slug)}?key=${encodeURIComponent(rawgKey)}`,
    );
    const storesPromise = !steamPoster
      ? fetchWithTimeout(
          `https://api.rawg.io/api/games/${encodeURIComponent(slug)}/stores?key=${encodeURIComponent(rawgKey)}`,
        ).catch(() => null)
      : Promise.resolve(null);

    const [detailRes, storesRes] = await Promise.all([detailPromise, storesPromise]);

    let finalSteamPoster = steamPoster;
    let discoveredSteamUrl: string | undefined;

    if (!finalSteamPoster && storesRes && storesRes.ok) {
      const storesData = (await storesRes.json()) as RawgStoresResponse;
      for (const entry of storesData.results ?? []) {
        const entryUrl = (entry.url || '').trim();
        const foundAppId = extractSteamAppId(entryUrl);
        if (foundAppId) {
          finalSteamPoster = getSteamCoverUrl(foundAppId);
          discoveredSteamUrl = entryUrl;
          break;
        }
      }
    }

    const source = finalSteamPoster ? 'Steam + RAWG' : 'RAWG';
    const posterFields: Partial<EnrichedFields> = finalSteamPoster
      ? {
          poster: finalSteamPoster,
          posterIsSteam: true,
          posterIsHorizontal: false,
          platform: 'Steam',
          ...(discoveredSteamUrl ? { storeUrl: discoveredSteamUrl } : {}),
        }
      : {
          poster: baseFields.poster,
          posterIsSteam: false,
          posterIsHorizontal: Boolean(baseFields.poster),
        };

    if (detailRes.ok) {
      const detail = (await detailRes.json()) as RawgDetailResponse;
      const studioName =
        detail.developers?.[0]?.name?.trim() || detail.publishers?.[0]?.name?.trim() || '';
      const description = cleanPlainText(detail.description_raw).slice(0, 700);
      return {
        ok: true,
        source,
        data: {
          ...baseFields,
          ...posterFields,
          studio: studioName || undefined,
          description: description || undefined,
        },
      };
    }

    return {
      ok: true,
      source,
      data: {
        ...baseFields,
        ...posterFields,
      },
    };
  } catch {
    // Optional detail enrichment
  }

  return {
    ok: true,
    source: baseSource,
    data: steamPoster
      ? { ...baseFields, poster: steamPoster, posterIsSteam: true, posterIsHorizontal: false }
      : baseFields,
  };
}

// ============================================================================
// PUBLIC API: SEARCH RANKED CANDIDATES & RESOLVE SELECTION
// ============================================================================
export async function searchEnrichCandidates(
  params: EnrichSearchParams,
): Promise<EnrichSearchResult> {
  const cleanTitle = cleanSearchTitle(params.title);

  if (params.category === 'anime') {
    return searchAnime(cleanTitle, params.year);
  }
  if (params.category === 'book') {
    return searchBooks(cleanTitle, params.year, params.author);
  }
  if (params.category === 'game') {
    return searchGames(cleanTitle, params.year, params.storeUrl);
  }
  return searchTmdb(params.category, cleanTitle, params.year, params.lang);
}

const RU_LOOKUP_TIMEOUT_MS = 4500;

function hasCyrillic(str?: string | null): boolean {
  return Boolean(str && /[А-Яа-яЁё]/.test(str));
}

async function fetchWithShortTimeout(input: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), RU_LOOKUP_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function translateEnToRu(text: string): Promise<string | null> {
  const clean = text.trim();
  if (!clean || hasCyrillic(clean)) return null;

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean,
    )}&langpair=en|ru`;
    const res = await fetchWithShortTimeout(url);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    if (json.responseStatus !== 200) return null;

    const translated = (json.responseData?.translatedText || '').trim();
    if (!translated) return null;
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) return null;
    if (translated.toLowerCase() === clean.toLowerCase()) return null;
    if (!hasCyrillic(translated)) return null;
    return translated;
  } catch {
    return null;
  }
}

async function fetchBookRussianEdition(
  title: string,
  author?: string,
): Promise<{ titleRu?: string; authorRu?: string }> {
  const hints = extractAuthorHints(author);
  const query = hints.surname ? `${title} ${hints.surname}` : title;
  try {
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
      query,
    )}&langRestrict=ru&maxResults=5`;
    const res = await fetchWithShortTimeout(url);
    if (!res.ok) return {};

    const json = (await res.json()) as { items?: GoogleBooksVolume[] };
    const items = json.items ?? [];
    if (items.length === 0) return {};

    const cyrillicTitleItems = items.filter((vol) => hasCyrillic(vol.volumeInfo?.title));
    if (cyrillicTitleItems.length === 0) return {};

    const best =
      (hints.surname
        ? cyrillicTitleItems.find((vol) => {
            const authors = (vol.volumeInfo?.authors ?? []).join(' ');
            return (
              hasCyrillic(authors) ||
              new Set(tokenize(authors)).has(hints.surname)
            );
          })
        : undefined) ||
      cyrillicTitleItems.find((vol) =>
        hasCyrillic((vol.volumeInfo?.authors ?? []).join(' ')),
      ) ||
      cyrillicTitleItems[0];

    const info = best.volumeInfo;
    const titleRu = hasCyrillic(info?.title) ? info?.title?.trim() : undefined;
    const firstAuthor = info?.authors?.[0]?.trim();
    const authorRu = hasCyrillic(firstAuthor) ? firstAuthor : undefined;
    return { titleRu, authorRu };
  } catch {
    return {};
  }
}

export async function resolveEnrichCandidate(
  candidate: EnrichCandidate,
  options?: EnrichResolveOptions,
): Promise<EnrichResolveResult> {
  let baseResult: EnrichResolveResult;

  if (candidate.fields && !candidate.resolvePayload) {
    baseResult = {
      ok: true,
      source: candidate.source,
      data: { ...candidate.fields },
      noteCode: candidate.noteCode,
    };
  } else {
    const payload = candidate.resolvePayload;
    if (!payload) {
      return { ok: false, detail: 'No candidate payload' };
    }

    if (payload.provider === 'openlibrary') {
      baseResult = await resolveOpenLibraryCandidate(payload.workKey, payload.baseFields);
    } else if (payload.provider === 'tmdb') {
      baseResult = await resolveTmdbCandidate(payload.category, payload.tmdbId, payload.lang);
    } else {
      baseResult = await resolveRawgCandidate(payload.slug, payload.baseFields, payload.steamPoster);
    }
  }

  if (!baseResult.ok) {
    return baseResult;
  }

  const data: EnrichedFields = { ...baseResult.data };
  if (!data.title && candidate.noteCode !== 'steam_only' && candidate.title.trim()) {
    data.title = candidate.title.trim();
  }

  if (!options || (!options.needTitleRu && !options.needCreatorRu)) {
    return {
      ...baseResult,
      data,
    };
  }

  const shouldAutoTranslateTitleRu =
    Boolean(options.needTitleRu) && options.allowAutoTranslateTitleRu !== false;
  const canonicalTitle = data.title || candidate.title;
  let autoTranslated = false;

  if (options.category === 'book') {
    if (options.needTitleRu && !data.titleRu && hasCyrillic(canonicalTitle)) {
      data.titleRu = canonicalTitle.trim();
    }
    if (options.needCreatorRu && !data.authorRu && hasCyrillic(data.author)) {
      data.authorRu = data.author!.trim();
    }

    if (
      (options.needTitleRu && !data.titleRu) ||
      (options.needCreatorRu && !data.authorRu)
    ) {
      const ruEdition = await fetchBookRussianEdition(canonicalTitle, data.author);
      if (options.needTitleRu && !data.titleRu && ruEdition.titleRu) {
        data.titleRu = ruEdition.titleRu;
      }
      if (options.needCreatorRu && !data.authorRu && ruEdition.authorRu) {
        data.authorRu = ruEdition.authorRu;
      }
    }

    const [tTitle, tAuthor] = await Promise.all([
      shouldAutoTranslateTitleRu && !data.titleRu && !hasCyrillic(canonicalTitle)
        ? translateEnToRu(canonicalTitle)
        : Promise.resolve(null),
      options.needCreatorRu && data.author && !data.authorRu && !hasCyrillic(data.author)
        ? translateEnToRu(data.author)
        : Promise.resolve(null),
    ]);

    if (tTitle) {
      data.titleRu = tTitle;
      data.titleRuAutoTranslated = true;
      autoTranslated = true;
    }
    if (tAuthor) {
      data.authorRu = tAuthor;
      autoTranslated = true;
    }
  } else if (options.category === 'movie' || options.category === 'series') {
    const [tTitle, tDirector] = await Promise.all([
      shouldAutoTranslateTitleRu && !data.titleRu && !hasCyrillic(canonicalTitle)
        ? translateEnToRu(canonicalTitle)
        : Promise.resolve(null),
      options.needCreatorRu && data.director && !data.directorRu && !hasCyrillic(data.director)
        ? translateEnToRu(data.director)
        : Promise.resolve(null),
    ]);

    if (tTitle) {
      data.titleRu = tTitle;
      data.titleRuAutoTranslated = true;
      autoTranslated = true;
    }
    if (tDirector) {
      data.directorRu = tDirector;
      autoTranslated = true;
    }
  } else if (options.category === 'anime') {
    if (shouldAutoTranslateTitleRu && !data.titleRu && !hasCyrillic(canonicalTitle)) {
      const tTitle = await translateEnToRu(canonicalTitle);
      if (tTitle) {
        data.titleRu = tTitle;
        data.titleRuAutoTranslated = true;
        autoTranslated = true;
      }
    }
  }

  if (autoTranslated) {
    data.autoTranslatedRu = true;
  }

  return {
    ...baseResult,
    data,
  };
}
