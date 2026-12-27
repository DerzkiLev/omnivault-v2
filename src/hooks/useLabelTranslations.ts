import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Language, MediaItem } from '@/types/media';
import { lookupGenreTranslation, lookupTagTranslation } from '@/utils/genreUtils';
import {
  clearLabelTranslationCache,
  getAutoTranslateLabelsEnabled,
  getCachedLabelTranslation,
  setAutoTranslateLabelsEnabled as persistAutoTranslateEnabled,
  translateCustomLabelsBatch,
} from '@/utils/labelTranslator';

export function useLabelTranslations(items: MediaItem[], lang: Language) {
  const [autoTranslateEnabled, setAutoTranslateEnabledState] = useState<boolean>(() =>
    getAutoTranslateLabelsEnabled(),
  );
  const [cacheVersion, setCacheVersion] = useState(0);

  const setAutoTranslateEnabled = useCallback((enabled: boolean) => {
    persistAutoTranslateEnabled(enabled);
    setAutoTranslateEnabledState(enabled);
  }, []);

  const clearTranslationCache = useCallback(() => {
    clearLabelTranslationCache();
    setCacheVersion((prev) => prev + 1);
  }, []);

  const customLabels = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      for (const g of item.genres) set.add(g);
      for (const tg of item.tags) set.add(tg);
    }
    return Array.from(set);
  }, [items]);

  useEffect(() => {
    if (!autoTranslateEnabled || customLabels.length === 0) return;
    let cancelled = false;

    void translateCustomLabelsBatch(customLabels, lang).then((updated) => {
      if (updated && !cancelled) {
        setCacheVersion((prev) => prev + 1);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [autoTranslateEnabled, customLabels, lang]);

  const getGenreLabel = useCallback(
    (genre: string): string => {
      const fromDict = lookupGenreTranslation(genre, lang);
      if (fromDict) return fromDict;
      if (autoTranslateEnabled) {
        const cached = getCachedLabelTranslation(genre, lang);
        if (cached) return cached;
      }
      return genre;
    },
    // cacheVersion forces fresh lookup once background batch completes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, autoTranslateEnabled, cacheVersion],
  );

  const getTagLabel = useCallback(
    (tag: string): string => {
      const fromDict = lookupTagTranslation(tag, lang);
      if (fromDict) return fromDict;
      if (autoTranslateEnabled) {
        const cached = getCachedLabelTranslation(tag, lang);
        if (cached) return cached;
      }
      return tag;
    },
    // cacheVersion forces fresh lookup once background batch completes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, autoTranslateEnabled, cacheVersion],
  );

  return {
    getGenreLabel,
    getTagLabel,
    autoTranslateEnabled,
    setAutoTranslateEnabled,
    clearTranslationCache,
  };
}
