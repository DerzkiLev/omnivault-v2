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
  titleRu?: string;
  titleRomaji?: string;
  year?: number | null;
  duration?: number | null;
  seasons?: number | null;
  episodes?: number | null;
  director?: string;
  actors?: string[];
  studio?: string;
  author?: string;
  platform?: string;
  genres?: string[];
  authorityRating?: number;
  authoritySource?: string;
  poster?: string;
  trailerUrl?: string;
  description?: string;
  subType?: MediaSubType;
}

export type EnrichProvider = 'tmdb' | 'rawg' | 'anilist' | 'jikan' | 'openlibrary' | 'steam';

export type EnrichResult =
  | {
      ok: true;
      source: string;
      data: EnrichedFields;
      noteCode?: 'steam_only';
    }
  | {
      ok: false;
      code: 'missing_key' | 'invalid_key' | 'not_found' | 'network_error';
      provider: EnrichProvider;
      detail?: string;
    };

const REQUEST_TIMEOUT_MS = 10000;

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

// ============================================================================
// 1. ANIME: AniList GraphQL (primary, keyless) + Jikan API v4 (fallback, keyless)
// ============================================================================
interface AniListMediaNode {
  title?: { romaji?: string | null; english?: string | null };
  format?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  genres?: string[] | null;
  averageScore?: number | null;
  description?: string | null;
  coverImage?: { extraLarge?: string | null; large?: string | null } | null;
  studios?: { nodes?: Array<{ name?: string | null }> | null } | null;
  trailer?: { id?: string | null; site?: string | null } | null;
}

interface JikanAnimeItem {
  title?: string | null;
  title_japanese?: string | null;
  type?: string | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } } | null;
  episodes?: number | null;
  score?: number | null;
  synopsis?: string | null;
  genres?: Array<{ name?: string | null }> | null;
  studios?: Array<{ name?: string | null }> | null;
  images?: { jpg?: { large_image_url?: string | null; image_url?: string | null } } | null;
  trailer?: { youtube_id?: string | null; url?: string | null } | null;
}

async function enrichAnimeFromAniList(title: string, year: number | null): Promise<EnrichResult> {
  const query = `
    query ($search: String) {
      Page(page: 1, perPage: 5) {
        media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
          title { romaji english }
          format
          seasonYear
          episodes
          genres
          averageScore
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
    const candidates = json.data?.Page?.media ?? [];
    if (candidates.length === 0) {
      return { ok: false, code: 'not_found', provider: 'anilist' };
    }

    const best =
      (year
        ? candidates.find((c) => c.seasonYear && Math.abs(c.seasonYear - year) <= 1)
        : undefined) || candidates[0];

    const studioName = best.studios?.nodes?.[0]?.name?.trim() || '';
    const trailerUrl =
      best.trailer?.site?.toLowerCase() === 'youtube' && best.trailer.id
        ? `https://www.youtube.com/watch?v=${best.trailer.id}`
        : undefined;

    const data: EnrichedFields = {
      titleRomaji: best.title?.romaji?.trim() || undefined,
      year: best.seasonYear ?? undefined,
      seasons: 1,
      episodes: best.episodes ?? undefined,
      subType: best.format === 'MOVIE' ? 'animated' : 'live',
      genres: (best.genres ?? []).map(normalizeGenreName).filter(Boolean).slice(0, 6),
      authorityRating: best.averageScore ? Number((best.averageScore / 10).toFixed(1)) : undefined,
      authoritySource: best.averageScore ? 'AniList' : undefined,
      studio: studioName || undefined,
      director: studioName || undefined,
      poster: best.coverImage?.extraLarge || best.coverImage?.large || undefined,
      trailerUrl,
      description: cleanPlainText(best.description) || undefined,
    };

    return { ok: true, source: 'AniList', data };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'anilist',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function enrichAnimeFromJikan(title: string, year: number | null): Promise<EnrichResult> {
  try {
    const res = await fetchWithTimeout(
      `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=5`,
    );
    if (!res.ok) {
      return { ok: false, code: 'network_error', provider: 'jikan', detail: `HTTP ${res.status}` };
    }

    const json = (await res.json()) as { data?: JikanAnimeItem[] };
    const candidates = json.data ?? [];
    if (candidates.length === 0) {
      return { ok: false, code: 'not_found', provider: 'jikan' };
    }

    const getYear = (item: JikanAnimeItem) =>
      item.year ?? item.aired?.prop?.from?.year ?? null;

    const best =
      (year
        ? candidates.find((c) => {
            const y = getYear(c);
            return y !== null && Math.abs(y - year) <= 1;
          })
        : undefined) || candidates[0];

    const studioName = best.studios?.[0]?.name?.trim() || '';
    const trailerUrl = best.trailer?.youtube_id
      ? `https://www.youtube.com/watch?v=${best.trailer.youtube_id}`
      : best.trailer?.url || undefined;

    const data: EnrichedFields = {
      titleRomaji: best.title?.trim() || undefined,
      year: getYear(best) ?? undefined,
      seasons: 1,
      episodes: best.episodes ?? undefined,
      subType: best.type === 'Movie' ? 'animated' : 'live',
      genres: (best.genres ?? [])
        .map((g) => (g.name ? normalizeGenreName(g.name) : ''))
        .filter(Boolean)
        .slice(0, 6),
      authorityRating: best.score ? Number(best.score.toFixed(1)) : undefined,
      authoritySource: best.score ? 'MyAnimeList' : undefined,
      studio: studioName || undefined,
      director: studioName || undefined,
      poster: best.images?.jpg?.large_image_url || best.images?.jpg?.image_url || undefined,
      trailerUrl,
      description: cleanPlainText(best.synopsis) || undefined,
    };

    return { ok: true, source: 'Jikan (MyAnimeList)', data };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'jikan',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

async function enrichAnime(title: string, year: number | null): Promise<EnrichResult> {
  const aniListRes = await enrichAnimeFromAniList(title, year);
  if (aniListRes.ok) return aniListRes;

  const jikanRes = await enrichAnimeFromJikan(title, year);
  if (jikanRes.ok) return jikanRes;

  return aniListRes.code === 'not_found' && jikanRes.code === 'not_found'
    ? jikanRes
    : aniListRes;
}

// ============================================================================
// 2. BOOKS: Open Library API (keyless)
// ============================================================================
interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
  ratings_average?: number;
}

async function enrichBook(title: string, year: number | null): Promise<EnrichResult> {
  try {
    const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(
      title,
    )}&limit=5&fields=key,title,author_name,first_publish_year,cover_i,subject,ratings_average`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      return {
        ok: false,
        code: 'network_error',
        provider: 'openlibrary',
        detail: `HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as { docs?: OpenLibraryDoc[] };
    const docs = json.docs ?? [];
    if (docs.length === 0) {
      return { ok: false, code: 'not_found', provider: 'openlibrary' };
    }

    const best =
      (year
        ? docs.find(
            (d) => d.first_publish_year && Math.abs(d.first_publish_year - year) <= 2,
          )
        : undefined) ||
      docs.find((d) => Boolean(d.cover_i)) ||
      docs[0];

    let description = '';
    if (best.key) {
      try {
        const workRes = await fetchWithTimeout(`https://openlibrary.org${best.key}.json`);
        if (workRes.ok) {
          const work = (await workRes.json()) as {
            description?: string | { value?: string };
          };
          if (typeof work.description === 'string') {
            description = cleanPlainText(work.description);
          } else if (work.description && typeof work.description.value === 'string') {
            description = cleanPlainText(work.description.value);
          }
        }
      } catch {
        // Description fetch is optional; continue with search result
      }
    }

    const genres = (best.subject ?? [])
      .filter((s) => s.length > 2 && s.length <= 24 && !s.includes(':'))
      .slice(0, 4);

    const data: EnrichedFields = {
      year: best.first_publish_year ?? undefined,
      author: best.author_name?.[0]?.trim() || undefined,
      poster: best.cover_i ? `https://covers.openlibrary.org/b/id/${best.cover_i}-L.jpg` : undefined,
      genres: genres.length > 0 ? genres : undefined,
      authorityRating: best.ratings_average
        ? Number((best.ratings_average * 2).toFixed(1))
        : undefined,
      authoritySource: best.ratings_average ? 'Open Library' : undefined,
      description: description || undefined,
    };

    return { ok: true, source: 'Open Library', data };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'openlibrary',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

// ============================================================================
// 3. MOVIES & SERIES: TMDB API (user-supplied key from localStorage)
// ============================================================================
interface TmdbSearchEntry {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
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

async function enrichTmdb(
  category: 'movie' | 'series',
  title: string,
  year: number | null,
  lang: Language,
): Promise<EnrichResult> {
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
    const searchReq = buildTmdbRequest(
      `/search/${endpoint}?query=${encodeURIComponent(title)}&language=en-US${yearParam}`,
      key,
    );
    const searchRes = await fetchWithTimeout(searchReq.url, searchReq.init);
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

    const searchData = (await searchRes.json()) as { results?: TmdbSearchEntry[] };
    const results = searchData.results ?? [];
    if (results.length === 0) {
      return { ok: false, code: 'not_found', provider: 'tmdb' };
    }

    const best = results[0];
    const detailReq = buildTmdbRequest(
      `/${endpoint}/${best.id}?language=en-US&append_to_response=credits,videos`,
      key,
    );

    const detailPromise = fetchWithTimeout(detailReq.url, detailReq.init);
    const ruPromise =
      lang === 'ru'
        ? fetchWithTimeout(
            buildTmdbRequest(`/${endpoint}/${best.id}?language=ru-RU`, key).url,
            buildTmdbRequest(`/${endpoint}/${best.id}?language=ru-RU`, key).init,
          ).catch(() => null)
        : Promise.resolve(null);

    const [detailRes, ruRes] = await Promise.all([detailPromise, ruPromise]);
    if (detailRes.status === 401 || detailRes.status === 403) {
      return { ok: false, code: 'invalid_key', provider: 'tmdb' };
    }
    if (!detailRes.ok) {
      return {
        ok: false,
        code: 'network_error',
        provider: 'tmdb',
        detail: `HTTP ${detailRes.status}`,
      };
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
    const isAnimated = (detail.genres ?? []).some(
      (g) => g.name.toLowerCase() === 'animation',
    );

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

    const data: EnrichedFields = {
      titleRu: titleRu || undefined,
      year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : undefined,
      duration: category === 'movie' && detail.runtime ? detail.runtime : undefined,
      seasons: category === 'series' && detail.number_of_seasons ? detail.number_of_seasons : undefined,
      episodes:
        category === 'series' && detail.number_of_episodes ? detail.number_of_episodes : undefined,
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
    };

    return { ok: true, source: 'TMDB', data };
  } catch (err) {
    return {
      ok: false,
      code: 'network_error',
      provider: 'tmdb',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

// ============================================================================
// 4. GAMES: Steam APP_ID Cover + RAWG API (optional user key)
// ============================================================================
interface RawgSearchItem {
  slug?: string;
  name?: string;
  released?: string;
  background_image?: string;
  metacritic?: number | null;
  genres?: Array<{ name?: string }>;
}

interface RawgDetailResponse {
  description_raw?: string;
  developers?: Array<{ name?: string }>;
  publishers?: Array<{ name?: string }>;
}

async function enrichGame(
  title: string,
  year: number | null,
  storeUrl: string,
): Promise<EnrichResult> {
  const steamAppId = extractSteamAppId(storeUrl);
  const steamPoster = steamAppId ? getSteamCoverUrl(steamAppId) : undefined;
  const rawgKey = getStoredRawgKey();

  if (!rawgKey) {
    if (steamPoster) {
      return {
        ok: true,
        source: 'Steam',
        data: {
          poster: steamPoster,
          platform: 'Steam',
        },
        noteCode: 'steam_only',
      };
    }
    return { ok: false, code: 'missing_key', provider: 'rawg' };
  }

  if (!title) {
    if (steamPoster) {
      return {
        ok: true,
        source: 'Steam',
        data: { poster: steamPoster, platform: 'Steam' },
        noteCode: 'steam_only',
      };
    }
    return { ok: false, code: 'not_found', provider: 'rawg' };
  }

  try {
    const searchRes = await fetchWithTimeout(
      `https://api.rawg.io/api/games?search=${encodeURIComponent(
        title,
      )}&page_size=5&key=${encodeURIComponent(rawgKey)}`,
    );

    if (searchRes.status === 401 || searchRes.status === 403) {
      return { ok: false, code: 'invalid_key', provider: 'rawg' };
    }
    if (!searchRes.ok) {
      if (steamPoster) {
        return {
          ok: true,
          source: 'Steam',
          data: { poster: steamPoster, platform: 'Steam' },
          noteCode: 'steam_only',
        };
      }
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
      if (steamPoster) {
        return {
          ok: true,
          source: 'Steam',
          data: { poster: steamPoster, platform: 'Steam' },
          noteCode: 'steam_only',
        };
      }
      return { ok: false, code: 'not_found', provider: 'rawg' };
    }

    const best =
      (year
        ? results.find((g) => {
            const y = g.released ? parseInt(g.released.slice(0, 4), 10) : null;
            return y !== null && Math.abs(y - year) <= 1;
          })
        : undefined) || results[0];

    let studioName = '';
    let description = '';
    if (best.slug) {
      try {
        const detailRes = await fetchWithTimeout(
          `https://api.rawg.io/api/games/${encodeURIComponent(
            best.slug,
          )}?key=${encodeURIComponent(rawgKey)}`,
        );
        if (detailRes.ok) {
          const detail = (await detailRes.json()) as RawgDetailResponse;
          studioName =
            detail.developers?.[0]?.name?.trim() ||
            detail.publishers?.[0]?.name?.trim() ||
            '';
          description = cleanPlainText(detail.description_raw).slice(0, 700);
        }
      } catch {
        // Optional detail fetch
      }
    }

    const releasedYear = best.released ? parseInt(best.released.slice(0, 4), 10) : null;
    const genres = (best.genres ?? [])
      .map((g) => (g.name ? normalizeGenreName(g.name) : ''))
      .filter(Boolean);

    const data: EnrichedFields = {
      poster: steamPoster || best.background_image || undefined,
      platform: steamPoster ? 'Steam' : undefined,
      year: releasedYear && Number.isFinite(releasedYear) ? releasedYear : undefined,
      studio: studioName || undefined,
      genres: genres.length > 0 ? genres : undefined,
      authorityRating: best.metacritic ? best.metacritic : undefined,
      authoritySource: best.metacritic ? 'Metacritic' : undefined,
      description: description || undefined,
    };

    return { ok: true, source: steamPoster ? 'Steam + RAWG' : 'RAWG', data };
  } catch (err) {
    if (steamPoster) {
      return {
        ok: true,
        source: 'Steam',
        data: { poster: steamPoster, platform: 'Steam' },
        noteCode: 'steam_only',
      };
    }
    return {
      ok: false,
      code: 'network_error',
      provider: 'rawg',
      detail: err instanceof Error ? err.message : undefined,
    };
  }
}

// ============================================================================
// PUBLIC ENTRY POINT
// ============================================================================
export async function enrichMediaMetadata(params: {
  category: MediaCategory;
  title: string;
  year: number | null;
  storeUrl: string;
  lang: Language;
}): Promise<EnrichResult> {
  const cleanTitle = cleanSearchTitle(params.title);

  if (params.category === 'anime') {
    return enrichAnime(cleanTitle, params.year);
  }
  if (params.category === 'book') {
    return enrichBook(cleanTitle, params.year);
  }
  if (params.category === 'game') {
    return enrichGame(cleanTitle, params.year, params.storeUrl);
  }
  return enrichTmdb(params.category, cleanTitle, params.year, params.lang);
}
