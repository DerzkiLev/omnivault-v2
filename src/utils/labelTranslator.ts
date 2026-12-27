import type { Language } from '@/types/media';
import { lookupTagTranslation, normalizeTaxonomyKey } from '@/utils/genreUtils';

const CACHE_STORAGE_KEY = 'omnivault_v2_label_i18n_cache';
const ENABLED_STORAGE_KEY = 'omnivault_v2_auto_translate_labels';
const TRANSLATE_TIMEOUT_MS = 4000;
const MAX_BATCH_SIZE = 15;

interface LabelCacheShape {
  ru: Record<string, string>;
  en: Record<string, string>;
}

const inFlight = new Set<string>();

function hasCyrillic(str: string): boolean {
  return /[А-Яа-яЁё]/.test(str);
}

function readCache(): LabelCacheShape {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return { ru: {}, en: {} };
    const parsed = JSON.parse(raw) as Partial<LabelCacheShape>;
    return {
      ru: parsed.ru && typeof parsed.ru === 'object' ? parsed.ru : {},
      en: parsed.en && typeof parsed.en === 'object' ? parsed.en : {},
    };
  } catch {
    return { ru: {}, en: {} };
  }
}

function writeCache(cache: LabelCacheShape): void {
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors for optional translation cache
  }
}

export function getAutoTranslateLabelsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(ENABLED_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoTranslateLabelsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function getCachedLabelTranslation(raw: string, targetLang: Language): string | null {
  const key = normalizeTaxonomyKey(raw);
  if (!key) return null;
  const cache = readCache();
  return cache[targetLang][key] ?? null;
}

export function clearLabelTranslationCache(): void {
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function fetchSingleTranslation(text: string, targetLang: Language): Promise<string | null> {
  const langPair = targetLang === 'ru' ? 'en|ru' : 'ru|en';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TRANSLATE_TIMEOUT_MS);

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text,
    )}&langpair=${langPair}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    if (json.responseStatus !== 200) return null;

    const translated = (json.responseData?.translatedText || '').trim();
    if (!translated) return null;
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) return null;
    if (translated.length > 48) return null;
    if (targetLang === 'ru' && !hasCyrillic(translated)) return null;
    if (targetLang === 'en' && hasCyrillic(translated)) return null;
    return translated;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function translateCustomLabelsBatch(
  labels: string[],
  targetLang: Language,
): Promise<boolean> {
  if (!getAutoTranslateLabelsEnabled() || labels.length === 0) return false;

  const cache = readCache();
  const toTranslate: Array<{ raw: string; key: string }> = [];
  const seenKeys = new Set<string>();

  for (const raw of labels) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    if (targetLang === 'ru' && hasCyrillic(clean)) continue;
    if (targetLang === 'en' && !hasCyrillic(clean)) continue;
    if (lookupTagTranslation(clean, targetLang)) continue;

    const key = normalizeTaxonomyKey(clean);
    if (!key || seenKeys.has(key)) continue;
    if (cache[targetLang][key]) continue;

    const flightId = `${targetLang}:${key}`;
    if (inFlight.has(flightId)) continue;

    seenKeys.add(key);
    toTranslate.push({ raw: clean, key });
    if (toTranslate.length >= MAX_BATCH_SIZE) break;
  }

  if (toTranslate.length === 0) return false;

  toTranslate.forEach((entry) => inFlight.add(`${targetLang}:${entry.key}`));
  let changed = false;

  try {
    const results = await Promise.all(
      toTranslate.map(async (entry) => ({
        ...entry,
        translated: await fetchSingleTranslation(entry.raw, targetLang),
      })),
    );

    const latestCache = readCache();
    for (const r of results) {
      if (r.translated) {
        latestCache[targetLang][r.key] = r.translated;
        changed = true;
      }
    }
    if (changed) {
      writeCache(latestCache);
    }
  } finally {
    toTranslate.forEach((entry) => inFlight.delete(`${targetLang}:${entry.key}`));
  }

  return changed;
}
