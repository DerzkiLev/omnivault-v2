import { useCallback, useMemo, useState } from 'react';
import { CATEGORY_GENRES, GENRE_TRANSLATIONS } from '@/config/mediaConfig';
import { useDebounce } from '@/hooks/useDebounce';
import type { ActiveTab, Language, MediaCategory, MediaItem, MediaStatus, MediaSubType } from '@/types/media';
import {
  getDisplayTitle,
  getNormalizedAuthScore,
  matchesYearEra,
  type YearEra,
} from '@/utils/mediaHelpers';

export type ViewMode = 'grid' | 'compact';
export type SortField = 'myRating' | 'authorityRating' | 'year' | 'title';
export type SortDirection = 'asc' | 'desc';

export function useMediaFilters(items: MediaItem[], lang: Language) {
  const [activeCategory, setActiveCategoryState] = useState<ActiveTab>('all');
  const [leaderboardScope, setLeaderboardScopeState] = useState<'all' | MediaCategory>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState<'All' | MediaStatus>('All');
  const [genre, setGenre] = useState<string>('All');
  const [tag, setTag] = useState<string>('All');
  const [year, setYear] = useState<YearEra>('All');
  const [subType, setSubType] = useState<'All' | MediaSubType>('All');
  const [person, setPerson] = useState<string>('');
  const [sortField, setSortFieldState] = useState<SortField>('myRating');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const debouncedSearch = useDebounce(searchInput, 200);

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | MediaCategory, number> = {
      all: items.length,
      movie: 0,
      series: 0,
      anime: 0,
      game: 0,
      book: 0,
    };
    for (const item of items) {
      counts[item.category] += 1;
    }
    return counts;
  }, [items]);

  const contextCategory: 'all' | MediaCategory =
    activeCategory === 'leaderboard' ? leaderboardScope : activeCategory;

  const genresByCategory = useMemo(() => {
    const map: Record<MediaCategory, Set<string>> = {
      movie: new Set(CATEGORY_GENRES.movie),
      series: new Set(CATEGORY_GENRES.series),
      anime: new Set(CATEGORY_GENRES.anime),
      game: new Set(CATEGORY_GENRES.game),
      book: new Set(CATEGORY_GENRES.book),
    };
    for (const item of items) {
      const target = map[item.category];
      for (const g of item.genres) {
        target.add(g);
      }
    }
    return map;
  }, [items]);

  const availableGenres = useMemo(() => {
    if (contextCategory !== 'all') {
      return Array.from(genresByCategory[contextCategory]);
    }
    const union = new Set<string>();
    Object.values(genresByCategory).forEach((set) => {
      set.forEach((g) => union.add(g));
    });
    return Array.from(union);
  }, [contextCategory, genresByCategory]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const item of items) {
      if (contextCategory !== 'all' && item.category !== contextCategory) continue;
      for (const tg of item.tags) {
        tagSet.add(tg);
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [items, contextCategory]);

  const scopedStats = useMemo(() => {
    let total = 0;
    let completed = 0;
    let planned = 0;
    for (const item of items) {
      if (activeCategory !== 'all' && activeCategory !== 'leaderboard') {
        if (item.category !== activeCategory) continue;
      }
      total += 1;
      if (item.status === 'Completed') completed += 1;
      if (item.status === 'Planned') planned += 1;
    }
    return { total, completed, planned };
  }, [items, activeCategory]);

  const setCategory = useCallback(
    (cat: ActiveTab) => {
      setActiveCategoryState(cat);
      const nextContext = cat === 'leaderboard' ? leaderboardScope : cat;
      if (nextContext !== 'all') {
        const nextSet = genresByCategory[nextContext];
        setGenre((prev) => (prev !== 'All' && !nextSet.has(prev) ? 'All' : prev));
      }
    },
    [genresByCategory, leaderboardScope],
  );

  const setLeaderboardScope = useCallback(
    (scope: 'all' | MediaCategory) => {
      setLeaderboardScopeState(scope);
      if (scope !== 'all') {
        const nextSet = genresByCategory[scope];
        setGenre((prev) => (prev !== 'All' && !nextSet.has(prev) ? 'All' : prev));
      }
    },
    [genresByCategory],
  );

  const setSortField = useCallback((field: SortField) => {
    setSortFieldState(field);
    setSortDirection(field === 'title' ? 'asc' : 'desc');
  }, []);

  const toggleSortDirection = useCallback(() => {
    setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
  }, []);

  const filterByPerson = useCallback((personName: string) => {
    setPerson(personName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const resetAllFilters = useCallback(() => {
    setSearchInput('');
    setStatus('All');
    setGenre('All');
    setTag('All');
    setYear('All');
    setSubType('All');
    setPerson('');
  }, []);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      status !== 'All' ||
      genre !== 'All' ||
      tag !== 'All' ||
      year !== 'All' ||
      subType !== 'All' ||
      person.trim(),
  );

  const filteredItems = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const personQuery = person.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (activeCategory === 'leaderboard') {
        if (leaderboardScope !== 'all' && item.category !== leaderboardScope) return false;
      } else if (activeCategory !== 'all') {
        if (item.category !== activeCategory) return false;
      }

      if (status !== 'All' && item.status !== status) return false;
      if (subType !== 'All' && item.subType !== subType) return false;
      if (genre !== 'All' && !item.genres.includes(genre)) return false;
      if (tag !== 'All' && !item.tags.includes(tag)) return false;
      if (!matchesYearEra(item.year, year)) return false;

      if (personQuery) {
        const matchDir =
          item.director.toLowerCase().includes(personQuery) ||
          item.directorRu.toLowerCase().includes(personQuery);
        const matchAct =
          item.actors.some((a) => a.toLowerCase().includes(personQuery)) ||
          item.actorsRu.some((a) => a.toLowerCase().includes(personQuery));
        const matchStu = item.studio.toLowerCase().includes(personQuery);
        const matchAut =
          item.author.toLowerCase().includes(personQuery) ||
          item.authorRu.toLowerCase().includes(personQuery);
        if (!matchDir && !matchAct && !matchStu && !matchAut) return false;
      }

      if (query) {
        const ruGenres = item.genres.map((g) => GENRE_TRANSLATIONS[g] || '');
        const haystack = [
          item.title,
          item.titleRu,
          item.titleRomaji,
          item.director,
          item.directorRu,
          ...item.actors,
          ...item.actorsRu,
          item.studio,
          item.platform,
          item.author,
          item.authorRu,
          ...item.genres,
          ...ruGenres,
          ...item.tags,
          item.year ? String(item.year) : '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    const effectiveSortField = activeCategory === 'leaderboard' ? 'myRating' : sortField;

    filtered.sort((a, b) => {
      if (effectiveSortField === 'title') {
        return getDisplayTitle(a, lang).localeCompare(getDisplayTitle(b, lang)) * dir;
      }
      if (effectiveSortField === 'year') {
        return ((a.year ?? 0) - (b.year ?? 0)) * dir;
      }
      if (effectiveSortField === 'authorityRating') {
        return (getNormalizedAuthScore(a) - getNormalizedAuthScore(b)) * dir;
      }
      const diff = (a.myRating || 0) - (b.myRating || 0);
      if (diff !== 0) return diff * dir;
      return (getNormalizedAuthScore(a) - getNormalizedAuthScore(b)) * dir;
    });

    return filtered;
  }, [
    items,
    activeCategory,
    leaderboardScope,
    status,
    subType,
    genre,
    tag,
    year,
    person,
    debouncedSearch,
    sortField,
    sortDirection,
    lang,
  ]);

  return {
    activeCategory,
    leaderboardScope,
    contextCategory,
    viewMode,
    searchInput,
    status,
    genre,
    tag,
    year,
    subType,
    person,
    sortField,
    sortDirection,
    categoryCounts,
    availableGenres,
    availableTags,
    scopedStats,
    filteredItems,
    hasActiveFilters,
    setCategory,
    setLeaderboardScope,
    setViewMode,
    setSearchInput,
    setStatus,
    setGenre,
    setTag,
    setYear,
    setSubType,
    filterByPerson,
    setSortField,
    toggleSortDirection,
    resetAllFilters,
  };
}
