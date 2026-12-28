import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MediaCategory, MediaItem } from '@/types/media';
import { fetchLibraryData } from '@/utils/libraryLoader';
import { buildLibraryPayload, parseLibraryPayload } from '@/utils/normalizeLibrary';

const DEFAULT_PROFILE_ID = 'default';
const STORAGE_LIBRARY_KEY = 'omnivault_v2_library';
const STORAGE_DIRTY_KEY = 'omnivault_v2_dirty';
const STORAGE_LAST_MOD_KEY = 'omnivault_v2_last_modified';
const STORAGE_TAXONOMY_CLEANED_KEY = 'omnivault_v2_data_cleaned_v3';
const STORAGE_PROFILES_KEY = 'omnivault_v2_profiles_v1';
const STORAGE_ACTIVE_PROFILE_KEY = 'omnivault_v2_active_profile_v1';

export type ProfileSeedMode = 'base' | 'clone' | 'empty';

export interface LibraryProfile {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  itemCount: number;
  hasLocalEdits: boolean;
}

interface SlotKeys {
  libraryKey: string;
  dirtyKey: string;
  lastModKey: string;
}

function getSlotKeys(profileId: string): SlotKeys {
  if (profileId === DEFAULT_PROFILE_ID) {
    return {
      libraryKey: STORAGE_LIBRARY_KEY,
      dirtyKey: STORAGE_DIRTY_KEY,
      lastModKey: STORAGE_LAST_MOD_KEY,
    };
  }
  return {
    libraryKey: `omnivault_v2_profile_${profileId}_library`,
    dirtyKey: `omnivault_v2_profile_${profileId}_dirty`,
    lastModKey: `omnivault_v2_profile_${profileId}_last_modified`,
  };
}

function getDefaultProfileName(): string {
  try {
    return localStorage.getItem('omnivault_lang') === 'en' ? 'My Archive' : 'Мой архив';
  } catch {
    return 'Мой архив';
  }
}

function getFallbackKey(item: MediaItem): string {
  return `${item.category}:${item.title.toLowerCase().trim()}:${item.year ?? ''}`;
}

function readSlotLocalEdits(profileId: string): { items: MediaItem[]; lastModified: number } | null {
  try {
    const keys = getSlotKeys(profileId);
    if (localStorage.getItem(keys.dirtyKey) !== 'true') return null;
    const raw = localStorage.getItem(keys.libraryKey);
    if (!raw) return null;
    const parsed = parseLibraryPayload(JSON.parse(raw));
    if (!parsed) return null;
    return { items: parsed.items, lastModified: parsed.lastModified };
  } catch {
    return null;
  }
}

function readProfilesRegistry(): LibraryProfile[] {
  const now = Date.now();
  const fallbackDefault: LibraryProfile = {
    id: DEFAULT_PROFILE_ID,
    name: getDefaultProfileName(),
    createdAt: now,
    updatedAt: now,
    itemCount: 0,
    hasLocalEdits: false,
  };

  try {
    const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
    if (!raw) return [fallbackDefault];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [fallbackDefault];

    const cleaned: LibraryProfile[] = [];
    const seen = new Set<string>();
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Partial<LibraryProfile>;
      const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      cleaned.push({
        id,
        name:
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim()
            : id === DEFAULT_PROFILE_ID
              ? getDefaultProfileName()
              : id,
        createdAt: typeof obj.createdAt === 'number' && obj.createdAt > 0 ? obj.createdAt : now,
        updatedAt: typeof obj.updatedAt === 'number' && obj.updatedAt > 0 ? obj.updatedAt : now,
        itemCount: typeof obj.itemCount === 'number' && obj.itemCount >= 0 ? obj.itemCount : 0,
        hasLocalEdits: Boolean(obj.hasLocalEdits),
      });
    }

    if (!seen.has(DEFAULT_PROFILE_ID)) {
      cleaned.unshift(fallbackDefault);
    }
    return cleaned;
  } catch {
    return [fallbackDefault];
  }
}

function writeProfilesRegistry(next: LibraryProfile[]): void {
  try {
    localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors for metadata registry
  }
}

function readInitialActiveProfileId(registry: LibraryProfile[]): string {
  try {
    const stored = localStorage.getItem(STORAGE_ACTIVE_PROFILE_KEY);
    if (stored && registry.some((p) => p.id === stored)) {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_PROFILE_ID;
}

export function useLibrary(onStorageError?: () => void) {
  const initialRegistryRef = useRef<LibraryProfile[] | null>(null);
  if (!initialRegistryRef.current) {
    initialRegistryRef.current = readProfilesRegistry();
  }
  const initialActiveIdRef = useRef<string>(
    readInitialActiveProfileId(initialRegistryRef.current),
  );

  const [profiles, setProfiles] = useState<LibraryProfile[]>(initialRegistryRef.current);
  const [activeProfileId, setActiveProfileId] = useState<string>(initialActiveIdRef.current);
  const activeProfileIdRef = useRef<string>(initialActiveIdRef.current);

  const [items, setItems] = useState<MediaItem[]>([]);
  const [baseCount, setBaseCount] = useState(0);
  const [lastModified, setLastModified] = useState<number>(Date.now());
  const [hasLocalEdits, setHasLocalEdits] = useState<boolean>(() => {
    try {
      return localStorage.getItem(getSlotKeys(initialActiveIdRef.current).dirtyKey) === 'true';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const updateProfileMeta = useCallback(
    (
      profileId: string,
      patch: Partial<Pick<LibraryProfile, 'name' | 'itemCount' | 'updatedAt' | 'hasLocalEdits'>>,
    ) => {
      setProfiles((prev) => {
        const exists = prev.some((p) => p.id === profileId);
        const now = Date.now();
        const next = exists
          ? prev.map((p) => (p.id === profileId ? { ...p, ...patch } : p))
          : [
              ...prev,
              {
                id: profileId,
                name: patch.name || getDefaultProfileName(),
                createdAt: now,
                updatedAt: patch.updatedAt ?? now,
                itemCount: patch.itemCount ?? 0,
                hasLocalEdits: patch.hasLocalEdits ?? false,
              },
            ];
        writeProfilesRegistry(next);
        return next;
      });
    },
    [],
  );

  const persistLocalForProfile = useCallback(
    (profileId: string, nextItems: MediaItem[], nextModified = Date.now()) => {
      try {
        const keys = getSlotKeys(profileId);
        const payload = buildLibraryPayload(nextItems, nextModified);
        localStorage.setItem(keys.libraryKey, JSON.stringify(payload));
        localStorage.setItem(keys.dirtyKey, 'true');
        localStorage.setItem(keys.lastModKey, String(nextModified));
        if (activeProfileIdRef.current === profileId) {
          setHasLocalEdits(true);
          setLastModified(nextModified);
        }
        updateProfileMeta(profileId, {
          itemCount: nextItems.length,
          updatedAt: nextModified,
          hasLocalEdits: true,
        });
      } catch (err) {
        console.error('Failed to persist library in localStorage:', err);
        onStorageError?.();
      }
    },
    [onStorageError, updateProfileMeta],
  );

  const persistLocal = useCallback(
    (nextItems: MediaItem[], nextModified = Date.now()) => {
      persistLocalForProfile(activeProfileIdRef.current, nextItems, nextModified);
    },
    [persistLocalForProfile],
  );

  const loadSlot = useCallback(
    async (profileId: string) => {
      setLoading(true);
      setError(null);

      activeProfileIdRef.current = profileId;
      setActiveProfileId(profileId);
      try {
        localStorage.setItem(STORAGE_ACTIVE_PROFILE_KEY, profileId);
      } catch {
        // Ignore storage errors
      }

      const localData = readSlotLocalEdits(profileId);
      if (localData) {
        setItems(localData.items);
        setLastModified(localData.lastModified);
        setHasLocalEdits(true);
        setLoading(false);
        updateProfileMeta(profileId, {
          itemCount: localData.items.length,
          updatedAt: localData.lastModified,
          hasLocalEdits: true,
        });

        // One-time safe cleanup persistence for existing localStorage libraries
        try {
          const cleanedFlagKey = `${STORAGE_TAXONOMY_CLEANED_KEY}_${profileId}`;
          if (localStorage.getItem(cleanedFlagKey) !== 'true') {
            const keys = getSlotKeys(profileId);
            const payload = buildLibraryPayload(localData.items, localData.lastModified);
            localStorage.setItem(keys.libraryKey, JSON.stringify(payload));
            localStorage.setItem(cleanedFlagKey, 'true');
          }
        } catch {
          // Ignore storage errors
        }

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
        updateProfileMeta(profileId, {
          itemCount: payload.items.length,
          updatedAt: payload.lastModified,
          hasLocalEdits: false,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load library');
      } finally {
        setLoading(false);
      }
    },
    [updateProfileMeta],
  );

  const loadInitial = useCallback(async () => {
    await loadSlot(activeProfileIdRef.current);
  }, [loadSlot]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const switchProfile = useCallback(
    async (profileId: string) => {
      if (profileId === activeProfileIdRef.current) return;
      await loadSlot(profileId);
    },
    [loadSlot],
  );

  const createProfile = useCallback(
    async (name: string, seedMode: ProfileSeedMode): Promise<LibraryProfile> => {
      const cleanName = name.trim() || `Slot ${profiles.length + 1}`;
      const now = Date.now();
      const newId = `slot-${now}`;
      let seedItems: MediaItem[] = [];
      let seededDirty = false;
      let seededModified = now;

      if (seedMode === 'clone') {
        seedItems = items.map((item) => ({
          ...item,
          genres: [...item.genres],
          tags: [...item.tags],
          actors: [...item.actors],
          actorsRu: [...item.actorsRu],
        }));
        seededDirty = true;
      } else if (seedMode === 'empty') {
        seedItems = [];
        seededDirty = true;
      } else {
        try {
          const base = await fetchLibraryData();
          seedItems = base.items;
          seededModified = base.lastModified;
          setBaseCount(base.items.length);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to load base library');
        }
        seededDirty = false;
      }

      const newProfile: LibraryProfile = {
        id: newId,
        name: cleanName,
        createdAt: now,
        updatedAt: seededModified,
        itemCount: seedItems.length,
        hasLocalEdits: seededDirty,
      };

      setProfiles((prev) => {
        const next = [...prev, newProfile];
        writeProfilesRegistry(next);
        return next;
      });

      if (seededDirty) {
        persistLocalForProfile(newId, seedItems, now);
      }

      activeProfileIdRef.current = newId;
      setActiveProfileId(newId);
      try {
        localStorage.setItem(STORAGE_ACTIVE_PROFILE_KEY, newId);
      } catch {
        // Ignore storage errors
      }
      setItems(seedItems);
      setLastModified(seededModified);
      setHasLocalEdits(seededDirty);
      setError(null);
      setLoading(false);

      return newProfile;
    },
    [items, persistLocalForProfile, profiles.length],
  );

  const renameProfile = useCallback(
    (profileId: string, nextName: string) => {
      const clean = nextName.trim();
      if (!clean) return;
      updateProfileMeta(profileId, { name: clean });
    },
    [updateProfileMeta],
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      if (profileId === DEFAULT_PROFILE_ID) return;

      const keys = getSlotKeys(profileId);
      try {
        localStorage.removeItem(keys.libraryKey);
        localStorage.removeItem(keys.dirtyKey);
        localStorage.removeItem(keys.lastModKey);
      } catch {
        // Ignore storage errors
      }

      setProfiles((prev) => {
        const next = prev.filter((p) => p.id !== profileId);
        writeProfilesRegistry(next);
        return next;
      });

      if (activeProfileIdRef.current === profileId) {
        await loadSlot(DEFAULT_PROFILE_ID);
      }
    },
    [loadSlot],
  );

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
    const currentId = activeProfileIdRef.current;
    const keys = getSlotKeys(currentId);
    try {
      localStorage.removeItem(keys.libraryKey);
      localStorage.removeItem(keys.dirtyKey);
      localStorage.removeItem(keys.lastModKey);
      const payload = await fetchLibraryData();
      setItems(payload.items);
      setBaseCount(payload.items.length);
      setLastModified(payload.lastModified);
      setHasLocalEdits(false);
      updateProfileMeta(currentId, {
        itemCount: payload.items.length,
        updatedAt: payload.lastModified,
        hasLocalEdits: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reload library.json');
    } finally {
      setLoading(false);
    }
  }, [updateProfileMeta]);

  const activeProfile = useMemo<LibraryProfile>(
    () =>
      profiles.find((p) => p.id === activeProfileId) ??
      profiles[0] ?? {
        id: DEFAULT_PROFILE_ID,
        name: getDefaultProfileName(),
        createdAt: Date.now(),
        updatedAt: lastModified,
        itemCount: items.length,
        hasLocalEdits,
      },
    [profiles, activeProfileId, lastModified, items.length, hasLocalEdits],
  );

  return {
    items,
    baseCount,
    lastModified,
    loading,
    error,
    hasLocalEdits,
    profiles,
    activeProfileId,
    activeProfile,
    switchProfile,
    createProfile,
    renameProfile,
    deleteProfile,
    saveItem,
    deleteItem,
    importJsonItems,
    importCsvItems,
    clearLibrary,
    resetToBaseLibrary,
    reloadBaseLibrary: loadInitial,
  };
}
