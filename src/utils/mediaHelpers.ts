import { t } from '@/i18n/translations';
import type { GamePlatform, Language, MediaCategory, MediaItem, MediaSubType } from '@/types/media';
import { normalizeRussianPersonNames } from '@/utils/personUtils';

export type YearEra = 'All' | '2020s' | '2010s' | '2000s' | '1990s' | 'classic';

export function getDisplayTitle(item: MediaItem, lang: Language): string {
  if (lang === 'ru' && item.titleRu) {
    return item.titleRu;
  }
  return item.title;
}

export function getSecondaryTitle(item: MediaItem, lang: Language): string {
  const parts: string[] = [];
  if (lang === 'ru' && item.titleRu && item.title && item.titleRu !== item.title) {
    parts.push(item.title);
  } else if (lang === 'en' && item.titleRu && item.titleRu !== item.title) {
    parts.push(item.titleRu);
  }
  if (item.titleRomaji && item.titleRomaji !== item.title) {
    parts.push(item.titleRomaji);
  }
  return parts.join(' • ');
}

export function getCreatorSubtitle(item: MediaItem, lang: Language): string {
  if (item.category === 'movie' || item.category === 'series' || item.category === 'anime') {
    if (lang === 'ru' && item.directorRu) {
      return normalizeRussianPersonNames(item.directorRu, item.director);
    }
    return item.director || item.studio || item.actors[0] || '—';
  }
  if (item.category === 'game') {
    return item.studio || '—';
  }
  if (item.category === 'book') {
    if (lang === 'ru' && item.authorRu) {
      return normalizeRussianPersonNames(item.authorRu, item.author);
    }
    return item.author || '—';
  }
  return '—';
}

export function getCategoryLabel(
  cat: MediaCategory,
  subType: MediaSubType,
  lang: Language,
): string {
  if (cat === 'movie') {
    return subType === 'animated'
      ? lang === 'ru'
        ? 'Мультфильм'
        : 'Animated Film'
      : t(lang, 'catMovieShort');
  }
  if (cat === 'series') {
    return subType === 'animated'
      ? lang === 'ru'
        ? 'Мультсериал'
        : 'Animated Series'
      : t(lang, 'catSeriesShort');
  }
  if (cat === 'anime') {
    return subType === 'animated'
      ? lang === 'ru'
        ? 'Аниме-фильм'
        : 'Anime Movie'
      : t(lang, 'catAnimeShort');
  }
  if (cat === 'game') return t(lang, 'catGameShort');
  return t(lang, 'catBookShort');
}

export function getNormalizedAuthScore(item: MediaItem): number {
  const val = Number(item.authorityRating) || 0;
  return val > 10 ? val / 10 : val;
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
    return '—';
  }
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatMovieDuration(minutes: number | null, lang: Language): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hUnit = lang === 'ru' ? 'ч' : 'h';
  const mUnit = lang === 'ru' ? 'м' : 'm';

  if (h > 0 && m > 0) return `${h}${hUnit} ${m}${mUnit}`;
  if (h > 0) return `${h}${hUnit}`;
  return `${minutes}${mUnit}`;
}

export function formatSeasonsEpisodes(item: MediaItem, lang: Language): string {
  if (item.category !== 'series' && item.category !== 'anime') return '';
  const parts: string[] = [];
  if (item.seasons && item.seasons > 0) {
    parts.push(`${item.seasons} ${t(lang, 'seasonsShort')}`);
  }
  if (item.episodes && item.episodes > 0) {
    parts.push(`${item.episodes} ${t(lang, 'episodesShort')}`);
  }
  return parts.join(' • ');
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const regExp =
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i;
  const match = url.match(regExp);
  return match ? match[1] : null;
}

export function isDirectVideoUrl(url: string): boolean {
  return Boolean(url && /\.(mp4|webm)(\?.*)?$/i.test(url));
}

export function extractSteamAppId(url: string): string | null {
  if (!url) return null;
  const match =
    url.match(/store\.steampowered\.com\/app\/(\d+)/i) ||
    url.match(/steamcommunity\.com\/app\/(\d+)/i) ||
    url.match(/steamdb\.info\/app\/(\d+)/i) ||
    url.match(/steam\/apps\/(\d+)/i);
  return match ? match[1] : null;
}

export function getSteamCoverUrl(appId: string): string {
  return `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900.jpg`;
}

export function detectGamePlatform(storeUrl = '', rawTag = ''): Exclude<GamePlatform, ''> {
  const u = storeUrl.toLowerCase();
  const tag = rawTag.toLowerCase();
  if (u.includes('steampowered.com') || u.includes('steamcommunity.com') || tag.includes('steam')) {
    return 'Steam';
  }
  if (u.includes('epicgames.com') || tag.includes('epic')) return 'Epic Games';
  if (u.includes('itch.io') || tag.includes('itch')) return 'itch.io';
  if (
    u.includes('xbox.com') ||
    u.includes('microsoft.com') ||
    tag.includes('xbox') ||
    tag.includes('game pass') ||
    tag.includes('microsoft')
  ) {
    return 'Xbox / PC';
  }
  if (u.includes('gog.com') || tag.includes('gog')) return 'GOG';
  if (
    u.includes('minecraft.net') ||
    u.includes('battle.net') ||
    u.includes('riotgames.com') ||
    u.includes('ea.com') ||
    u.includes('ubisoft.com') ||
    u.includes('rockstargames.com') ||
    tag.includes('official') ||
    tag.includes('site') ||
    tag.includes('офиц')
  ) {
    return 'Official Site';
  }
  if (u.startsWith('http')) return 'Official Site';
  if (tag && tag !== 'game' && tag !== 'игры' && tag !== 'игра') return 'Other';
  return 'Steam';
}

export function matchesYearEra(year: number | null, era: YearEra): boolean {
  if (era === 'All') return true;
  const y = year ?? 0;
  if (era === '2020s') return y >= 2020;
  if (era === '2010s') return y >= 2010 && y <= 2019;
  if (era === '2000s') return y >= 2000 && y <= 2009;
  if (era === '1990s') return y >= 1990 && y <= 1999;
  if (era === 'classic') return y > 0 && y < 1990;
  return true;
}

export function resolvePosterUrl(poster: string): string {
  const clean = (poster || '').trim();
  if (!clean) return '';
  if (/^(https?:|data:|blob:)/i.test(clean)) return clean;

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (clean.startsWith(normalizedBase)) return clean;
  const relative = clean.replace(/^\/+/, '');
  return `${normalizedBase}${relative}`;
}
