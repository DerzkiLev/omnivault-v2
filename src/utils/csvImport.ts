import type { MediaCategory, MediaItem, MediaStatus, MediaSubType } from '@/types/media';
import { detectGamePlatform, extractSteamAppId, getSteamCoverUrl } from '@/utils/mediaHelpers';

export type CsvImportMode = 'auto' | MediaCategory;

export function parseRFC4180CSV(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== '')) rows.push(currentRow);
  }

  return rows;
}

export function parseTitleAndYear(rawName: string): { title: string; year: number | null } {
  const str = (rawName || '').trim();
  const trailingMatch = str.match(
    /^(.*?)\s*\((\d{4})(?:\s*[-–—]\s*(?:\d{4}|\.\.\.|present|н\.в\.)?)?\)\s*$/i,
  );
  if (trailingMatch) {
    return {
      title: trailingMatch[1].trim(),
      year: parseInt(trailingMatch[2], 10),
    };
  }

  const anyMatch = str.match(/\((\d{4})(?:\s*[-–—]\s*(?:\d{4}|\.\.\.|present|н\.в\.)?)?\)/i);
  if (anyMatch) {
    return {
      title: str
        .replace(/\s*\(\d{4}(?:\s*[-–—]\s*(?:\d{4}|\.\.\.|present|н\.в\.)?)?\)\s*/i, ' ')
        .trim(),
      year: parseInt(anyMatch[1], 10),
    };
  }

  return { title: str, year: null };
}

export function mapCsvStatus(rawStatus?: string): MediaStatus {
  const s = (rawStatus || '').trim().toLowerCase();
  if (!s) return 'Completed';
  if (
    s.includes('viewed') ||
    s.includes('completed') ||
    s.includes('watched') ||
    s.includes('finished') ||
    s.includes('played') ||
    s.includes('просмотрен') ||
    s.includes('завершен') ||
    s.includes('пройден')
  ) {
    return 'Completed';
  }
  if (s.includes('plan') || s.includes('в планах') || s.includes('хочу') || s.includes('watchlist')) {
    return 'Planned';
  }
  if (
    s.includes('watching') ||
    s.includes('смотрю') ||
    s.includes('в процессе') ||
    s.includes('process') ||
    s.includes('playing') ||
    s.includes('играю') ||
    s.includes('reading') ||
    s.includes('читаю') ||
    s.includes('in progress') ||
    s.includes('currently') ||
    s === 'watch'
  ) {
    return 'Watching';
  }
  if (
    s.includes('froz') ||
    s.includes('hold') ||
    s.includes('pause') ||
    s.includes('заморож') ||
    s.includes('отложен')
  ) {
    return 'On Hold';
  }
  if (s.includes('drop') || s.includes('abandoned') || s.includes('брошен')) {
    return 'Dropped';
  }
  return 'Completed';
}

export function mapCsvSubType(rawTag?: string, rawGenre?: string): MediaSubType {
  const combined = `${rawTag || ''} ${rawGenre || ''}`.toLowerCase();
  if (
    combined.includes('cartoon') ||
    combined.includes('anim') ||
    combined.includes('мульт') ||
    combined.includes('анимац') ||
    combined.includes('аниме')
  ) {
    return 'animated';
  }
  return 'live';
}

export function parseFlexibleRating(val: unknown, max = 10): number {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(',', '.').replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num)) return 0;
  return Math.min(max, Math.max(0, num));
}

export function extractSeasonsEpisodesFromText(
  rawSeasonsCol?: string,
  rawEpisodesCol?: string,
  descText = '',
  notesText = '',
  tagText = '',
): { seasons: number | null; episodes: number | null } {
  let seasons = parseInt(rawSeasonsCol || '', 10) || null;
  let episodes = parseInt(rawEpisodesCol || '', 10) || null;
  const combined = `${descText} ${notesText} ${tagText}`;

  if (!seasons) {
    const sMatch =
      combined.match(/(\d{1,2})\s*(?:seasons?|сезон(?:а|ов)?|сез\.)/i) ||
      combined.match(/(?:season|сезон)\s*(\d{1,2})/i);
    if (sMatch) seasons = parseInt(sMatch[1], 10);
  }
  if (!episodes) {
    const eMatch = combined.match(/(\d{1,4})\s*(?:episodes?|эпизод(?:а|ов)?|серий|серии|сер\.)/i);
    if (eMatch) episodes = parseInt(eMatch[1], 10);
  }
  return { seasons, episodes };
}

export function detectRowCategory(
  rawTag = '',
  fileName = '',
  explicitMode: CsvImportMode = 'auto',
  rowCells: string[] = [],
): MediaCategory {
  if (explicitMode !== 'auto') return explicitMode;

  const tagLower = rawTag.toLowerCase();
  const fileLower = fileName.toLowerCase();
  const rowJoined = rowCells.join(' ').toLowerCase();

  if (fileLower.includes('anime') || fileLower.includes('аниме') || tagLower.includes('anime')) {
    return 'anime';
  }
  if (fileLower.includes('book') || fileLower.includes('книг') || tagLower.includes('book')) {
    return 'book';
  }
  if (
    fileLower.includes('game') ||
    fileLower.includes('игр') ||
    tagLower.includes('game') ||
    tagLower.includes('steam') ||
    tagLower.includes('epic') ||
    tagLower.includes('itch.io') ||
    tagLower.includes('xbox') ||
    tagLower.includes('gog') ||
    rowJoined.includes('store.steampowered.com') ||
    rowJoined.includes('itch.io') ||
    rowJoined.includes('epicgames.com')
  ) {
    return 'game';
  }
  if (
    tagLower.includes('series') ||
    tagLower.includes('сериал') ||
    tagLower.includes('show') ||
    tagLower.includes('tv') ||
    tagLower.includes('mini-series') ||
    tagLower.includes('miniseries') ||
    tagLower.includes('мультсериал') ||
    fileLower.includes('series') ||
    fileLower.includes('сериал') ||
    fileLower.includes('shows')
  ) {
    return 'series';
  }
  return 'movie';
}

export function parseCsvToMediaItems(
  csvText: string,
  fileName: string,
  mode: CsvImportMode = 'auto',
): MediaItem[] {
  const rows = parseRFC4180CSV(csvText);
  if (rows.length < 2) return [];

  const headerRow = rows[0].map((h) => h.toLowerCase().trim());
  const findCol = (keywords: string[], fallbackIdx: number) => {
    const idx = headerRow.findIndex((h) => keywords.some((k) => h.includes(k)));
    return idx !== -1 ? idx : fallbackIdx;
  };

  const idxName = findCol(['name', 'title', 'game', 'название', 'сериал', 'фильм', 'игра'], 0);
  const idxStatus = findCol(['status', 'статус'], 1);
  const exactRatingIdx = headerRow.findIndex(
    (h) => h === 'rating' || h === 'my rating' || h === 'оценка' || h === 'моя оценка',
  );
  const idxRating = exactRatingIdx !== -1 ? exactRatingIdx : 2;
  const idxAuth = findCol(['imdb', 'metacritic', 'steam', 'authority', 'кинопоиск', 'critic'], 3);
  const idxDesc = findCol(['description', 'synopsis', 'описание', 'сюжет'], 4);
  const idxGenre = findCol(['genre', 'genres', 'жанр'], 5);
  const idxReview = findCol(['review', 'notes', 'отзыв', 'заметки', 'мысли'], 6);
  const idxTrailer = findCol(['trailer', 'youtube', 'трейлер', 'link', 'url', 'store link'], 7);
  const idxTag = findCol(
    ['tag', 'type', 'format', 'platform', 'store', 'тег', 'тип', 'платформа', 'магазин'],
    8,
  );
  const idxTagsCol = headerRow.findIndex((h) => h === 'tags' || h === 'теги' || h === 'labels');
  const idxStoreUrl = headerRow.findIndex(
    (h) =>
      h.includes('store') ||
      h.includes('link') ||
      h.includes('url') ||
      h.includes('steam') ||
      h.includes('сайт') ||
      h.includes('ссылка'),
  );
  const idxStudio = headerRow.findIndex(
    (h) => h.includes('studio') || h.includes('developer') || h.includes('студия') || h.includes('разработчик'),
  );
  const idxAuthor = headerRow.findIndex((h) => h.includes('author') || h.includes('автор'));
  const idxDirector = headerRow.findIndex((h) => h.includes('director') || h.includes('режисс'));
  const idxSeasons = headerRow.findIndex((h) => h.includes('season') || h.includes('сезон'));
  const idxEpisodes = headerRow.findIndex((h) => h.includes('episode') || h.includes('сери'));

  const hasHeader =
    headerRow.includes('name') ||
    headerRow.includes('title') ||
    headerRow.includes('status') ||
    headerRow.some((h) => h.includes('imdb') || h.includes('rating') || h.includes('genre'));
  const startRow = hasHeader ? 1 : 0;

  const now = Date.now();
  const result: MediaItem[] = [];

  for (let r = startRow; r < rows.length; r += 1) {
    const row = rows[r];
    const rawName = row[idxName] || '';
    if (!rawName.trim()) continue;

    const { title, year } = parseTitleAndYear(rawName);
    if (!title) continue;

    const status = mapCsvStatus(row[idxStatus]);
    const myRating = parseFlexibleRating(row[idxRating], 10);
    const authorityRating = parseFlexibleRating(row[idxAuth], 100);
    const description = (row[idxDesc] || '').trim();
    const rawGenre = (row[idxGenre] || '').trim();
    const notes = (row[idxReview] || '').trim();
    const rawTrailerCell = (row[idxTrailer] || '').trim();
    const rawTag = idxTag >= 0 && row[idxTag] ? row[idxTag].trim() : '';
    const rawTagsCol = idxTagsCol >= 0 && row[idxTagsCol] ? row[idxTagsCol].trim() : '';
    const rawStoreUrlCell = idxStoreUrl >= 0 && row[idxStoreUrl] ? row[idxStoreUrl].trim() : '';
    const rawStudioCell = idxStudio >= 0 && row[idxStudio] ? row[idxStudio].trim() : '';
    const rawAuthorCell = idxAuthor >= 0 && row[idxAuthor] ? row[idxAuthor].trim() : '';
    const rawDirectorCell = idxDirector >= 0 && row[idxDirector] ? row[idxDirector].trim() : '';

    const category = detectRowCategory(rawTag, fileName, mode, row);
    const subType = mapCsvSubType(rawTag, rawGenre);

    const genres = rawGenre
      ? rawGenre
          .split(/[,;/|]/)
          .map((g) => g.trim())
          .filter(Boolean)
      : [];

    const tags = rawTagsCol
      ? rawTagsCol
          .split(/[,;/|]/)
          .map((tg) => tg.trim())
          .filter(Boolean)
      : [];

    const { seasons, episodes } =
      category === 'series' || category === 'anime'
        ? extractSeasonsEpisodesFromText(
            idxSeasons >= 0 ? row[idxSeasons] : '',
            idxEpisodes >= 0 ? row[idxEpisodes] : '',
            description,
            notes,
            rawTag,
          )
        : { seasons: null, episodes: null };

    let storeUrl = '';
    let trailerUrl = '';

    if (category === 'game') {
      const urlCandidates = [rawStoreUrlCell, rawTrailerCell, rawTag].filter(
        (c) => c && /^https?:\/\//i.test(c),
      );
      for (const u of urlCandidates) {
        if (/youtube\.com|youtu\.be/i.test(u)) {
          if (!trailerUrl) trailerUrl = u;
        } else if (!storeUrl) {
          storeUrl = u;
        }
      }
    } else {
      trailerUrl = rawTrailerCell;
    }

    const platform = category === 'game' ? detectGamePlatform(storeUrl, rawTag) : '';
    const steamAppId = category === 'game' ? extractSteamAppId(storeUrl) : null;
    const poster = steamAppId ? getSteamCoverUrl(steamAppId) : '';

    const authoritySource =
      category === 'game'
        ? authorityRating > 10
          ? 'Metacritic'
          : platform === 'Steam'
            ? 'Steam'
            : 'Metacritic'
        : category === 'anime'
          ? 'MyAnimeList'
          : category === 'book'
            ? 'Goodreads'
            : 'IMDb';

    result.push({
      id: `csv-${category}-${now}-${r}`,
      updatedAt: now,
      title,
      titleRu: '',
      titleRomaji: '',
      category,
      subType,
      platform,
      storeUrl,
      year,
      duration: null,
      seasons,
      episodes,
      genres,
      tags,
      status,
      myRating,
      authorityRating,
      authoritySource,
      director: rawDirectorCell,
      directorRu: '',
      actors: [],
      actorsRu: [],
      studio: rawStudioCell,
      author: category === 'book' || category === 'anime' ? rawAuthorCell : '',
      authorRu: '',
      poster,
      trailerUrl,
      description,
      notes,
    });
  }

  return result;
}
