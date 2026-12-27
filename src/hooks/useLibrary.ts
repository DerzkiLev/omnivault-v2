import { useCallback, useEffect, useState } from 'react';
import type { MediaCategory, MediaItem } from '@/types/media';
import { fetchLibraryData } from '@/utils/libraryLoader';
import { buildLibraryPayload, parseLibraryPayload } from '@/utils/normalizeLibrary';

const STORAGE_LIBRARY_KEY = 'omnivault_v2_library';
const STORAGE_DIRTY_KEY = 'omnivault_v2_dirty';
const STORAGE_LAST_MOD_KEY = 'omnivault_v2_last_modified';
const STORAGE_TAXONOMY_CLEANED_KEY = 'omnivault_v2_taxonomy_cleaned_v1';

function getFallbackKey(item: MediaItem): string {
  return `${item.category}:${item.title.toLowerCase().trim()}:${item.year ?? ''}`;
}

function readLocalEdits(): { items: MediaItem[]; lastModified: number } | null {
  try {
    if (localStorage.getItem(STORAGE_DIRTY_KEY) !== 'true') return null;
    const raw = localStorage.getItem(STORAGE_LIBRARY_KEY);
    if (!raw) return null;
    const parsed = parseLibraryPayload(JSON.parse(raw));
    if (!parsed) return null;
    return { items: parsed.items, lastModified: parsed.lastModified };
  } catch {
    return null;
  }
}

export function useLibrary(onStorageError?: () => void) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [baseCount, setBaseCount] = useState(0);
  const [lastModified, setLastModified] = useState<number>(Date.now());
  const [hasLocalEdits, setHasLocalEdits] = useState<boolean>(
    () => localStorage.getItem(STORAGE_DIRTY_KEY) === 'true',
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const persistLocal = useCallback(
    (nextItems: MediaItem[], nextModified = Date.now()) => {
      try {
        const payload = buildLibraryPayload(nextItems, nextModified);
        localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(payload));
        localStorage.setItem(STORAGE_DIRTY_KEY, 'true');
        localStorage.setItem(STORAGE_LAST_MOD_KEY, String(nextModified));
        setHasLocalEdits(true);
        setLastModified(nextModified);
      } catch (err) {
        console.error('Failed to persist library in localStorage:', err);
        onStorageError?.();
      }
    },
    [onStorageError],
  );

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);

    const localData = readLocalEdits();
    if (localData) {
      setItems(localData.items);
      setLastModified(localData.lastModified);
      setHasLocalEdits(true);
      setLoading(false);

      // One-time safe cleanup persistence for existing localStorage libraries
      try {
        if (localStorage.getItem(STORAGE_TAXONOMY_CLEANED_KEY) !== 'true') {
          const payload = buildLibraryPayload(localData.items, localData.lastModified);
          localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(payload));
          localStorage.setItem(STORAGE_TAXONOMY_CLEANED_KEY, 'true');
        }
      } catch {
        // Ignore storage errors
      }

      // Fetch base count silently in background if possible
      fetchLibraryData()
        .then((base) => setBaseCount(base.items.length))
        .catch(() => {});
      return;
    }

    try {
      const payload = await fetchLibraryData();
      setItems(payload.items);
      setBaseCount(payload.items.length);
      setLastModified(payload.lastModified);
      setHasLocalEdits(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const saveItem = useCallback(
    (nextItem: MediaItem, isEdit: boolean) => {
      const now = Date.now();
      setItems((prev) => {
        const updated = isEdit
          ? prev.map((existing) => (existing.id === nextItem.id ? nextItem : existing))
          : [nextItem, ...prev];
        persistLocal(updated, now);
        return updated;
      });
    },
    [persistLocal],
  );

  const deleteItem = useCallback(
    (id: string) => {
      const now = Date.now();
      setItems((prev) => {
        const updated = prev.filter((item) => item.id !== id);
        persistLocal(updated, now);
        return updated;
      });
    },
    [persistLocal],
  );

  const importJsonItems = useCallback(
    (incoming: MediaItem[], mode: 'merge' | 'replace') => {
      const now = Date.now();
      setItems((prev) => {
        if (mode === 'replace') {
          persistLocal(incoming, now);
          return incoming;
        }

        const incomingById = new Map<string, MediaItem>();
        const incomingByKey = new Map<string, MediaItem>();
        for (const item of incoming) {
          incomingById.set(item.id, item);
          incomingByKey.set(getFallbackKey(item), item);
        }

        const usedIncomingIds = new Set<string>();
        const merged = prev.map((existing) => {
          const matchById = incomingById.get(existing.id);
          if (matchById) {
            usedIncomingIds.add(matchById.id);
            return matchById;
          }
          const matchByKey = incomingByKey.get(getFallbackKey(existing));
          if (matchByKey) {
            usedIncomingIds.add(matchByKey.id);
            return { ...matchByKey, id: existing.id };
          }
          return existing;
        });

        const additions = incoming.filter((item) => !usedIncomingIds.has(item.id));
        const finalItems = [...additions, ...merged];
        persistLocal(finalItems, now);
        return finalItems;
      });
    },
    [persistLocal],
  );

  const importCsvItems = useCallback(
    (incoming: MediaItem[], replaceCategory: MediaCategory | null) => {
      const now = Date.now();
      setItems((prev) => {
        const baseList = replaceCategory
          ? prev.filter((item) => item.category !== replaceCategory)
          : prev;

        const existingByKey = new Map<string, number>();
        baseList.forEach((item, idx) => {
          existingByKey.set(`${item.category}:${item.title.toLowerCase().trim()}`, idx);
        });

        const nextList = [...baseList];
        const newItems: MediaItem[] = [];

        for (const row of incoming) {
          const key = `${row.category}:${row.title.toLowerCase().trim()}`;
          const existingIdx = existingByKey.get(key);
          if (existingIdx !== undefined) {
            const old = nextList[existingIdx];
            nextList[existingIdx] = {
              ...row,
              id: old.id,
              titleRu: row.titleRu || old.titleRu,
              director: row.director || old.director,
              directorRu: old.directorRu,
              actors: row.actors.length > 0 ? row.actors : old.actors,
              actorsRu: old.actorsRu,
              studio: row.studio || old.studio,
              author: row.author || old.author,
              authorRu: old.authorRu,
              poster: row.poster || old.poster,
              trailerUrl: row.trailerUrl || old.trailerUrl,
              description: row.description || old.description,
              notes: row.notes || old.notes,
              genres: row.genres.length > 0 ? row.genres : old.genres,
              tags: row.tags.length > 0 ? row.tags : old.tags,
              year: row.year ?? old.year,
              duration: row.duration ?? old.duration,
              seasons: row.seasons ?? old.seasons,
              episodes: row.episodes ?? old.episodes,
              authorityRating: row.authorityRating || old.authorityRating,
            };
          } else {
            newItems.push(row);
          }
        }

        const combined = [...newItems, ...nextList];
        persistLocal(combined, now);
        return combined;
      });
    },
    [persistLocal],
  );

  const clearLibrary = useCallback(() => {
    const now = Date.now();
    setItems([]);
    persistLocal([], now);
  }, [persistLocal]);

  const resetToBaseLibrary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      localStorage.removeItem(STORAGE_LIBRARY_KEY);
      localStorage.removeItem(STORAGE_DIRTY_KEY);
      localStorage.removeItem(STORAGE_LAST_MOD_KEY);
      const payload = await fetchLibraryData();
      setItems(payload.items);
      setBaseCount(payload.items.length);
      setLastModified(payload.lastModified);
      setHasLocalEdits(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reload library.json');
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    items,
    baseCount,
    lastModified,
    loading,
    error,
    hasLocalEdits,
    saveItem,
    deleteItem,
    importJsonItems,
    importCsvItems,
    clearLibrary,
    resetToBaseLibrary,
    reloadBaseLibrary: loadInitial,
  };
}
