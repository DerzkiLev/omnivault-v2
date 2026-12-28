import { useCallback, useMemo, useState } from 'react';
import { CATEGORY_GENRES } from '@/config/mediaConfig';
import { useDebounce } from '@/hooks/useDebounce';
import type {
  ActiveTab,
  Language,
  MediaCategory,
  MediaItem,
  MediaStatus,
  MediaSubType,
} from '@/types/media';
import { getItemAuditIssues, summarizeAudit, type AuditIssue } from '@/utils/auditUtils';
import {
  lookupGenreTranslation,
  lookupTagTranslation,
  normalizeTaxonomyKey,
} from '@/utils/genreUtils';
import {
  getDisplayTitle,
  getNormalizedAuthScore,
  matchesYearEra,
  type YearEra,
} from '@/utils/mediaHelpers';

export type ViewMode = 'grid' | 'compact';
export type SortField = 'myRating' | 'authorityRating' | 'year' | 'title';
export type SortDirection = 'asc' | 'desc';

export interface MediaFilterLabelHelpers {
  getGenreLabel?: (genre: string) => string;
  getTagLabel?: (tag: string) => string;
}

export function useMediaFilters(
  items: MediaItem[],
  lang: Language,
  labelHelpers?: MediaFilterLabelHelpers,
) {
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
  const [auditMode, setAuditMode] = useState(false);
  const [auditIssueFilter, setAuditIssueFilter] = useState<'all' | AuditIssue>('all');

  const debouncedSearch = useDebounce(searchInput, 200);

  const auditSummary = useMemo(() => summarizeAudit(items), [items]);

  const toggleAuditMode = useCallback(() => {
    setAuditMode((prev) => !prev);
  }, []);

  const getGenreLabel = useCallback(
    (g: string) => labelHelpers?.getGenreLabel?.(g) ?? lookupGenreTranslation(g, lang) ?? g,
    [labelHelpers, lang],
  );
  const getTagLabel = useCallback(
    (tg: string) => labelHelpers?.getTagLabel?.(tg) ?? lookupTagTranslation(tg, lang) ?? tg,
    [labelHelpers, lang],
  );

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

  const { coreGenres, rareGenres, allContextGenreKeys } = useMemo(() => {
    const coreList: string[] = [];
    const coreKeys = new Set<string>();

    const sourceCore =
      contextCategory === 'all'
        ? Object.values(CATEGORY_GENRES).flat()
        : CATEGORY_GENRES[contextCategory];

    for (const g of sourceCore) {
      const k = normalizeTaxonomyKey(g);
      if (k && !coreKeys.has(k)) {
        coreKeys.add(k);
        coreList.push(g);
      }
    }

    const extraFreq = new Map<string, { label: string; count: number }>();
    for (const item of items) {
      if (contextCategory !== 'all' && item.category !== contextCategory) continue;
      for (const g of item.genres) {
        const k = normalizeTaxonomyKey(g);
        if (!k || coreKeys.has(k)) continue;
        const existing = extraFreq.get(k);
        if (existing) {
          existing.count += 1;
        } else {
          extraFreq.set(k, { label: g, count: 1 });
        }
      }
    }

    const sortedRare = Array.from(extraFreq.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .map((entry) => entry.label);

    const allKeys = new Set<string>(coreKeys);
    extraFreq.forEach((_v, k) => allKeys.add(k));

    return {
      coreGenres: coreList,
      rareGenres: sortedRare,
      allContextGenreKeys: allKeys,
    };
  }, [items, contextCategory]);

  const availableGenres = useMemo(
    () => [...coreGenres, ...rareGenres],
    [coreGenres, rareGenres],
  );

  const availableTags = useMemo(() => {
    const tagFreq = new Map<string, { label: string; count: number }>();
    for (const item of items) {
      if (contextCategory !== 'all' && item.category !== contextCategory) continue;
      for (const tg of item.tags) {
        const k = normalizeTaxonomyKey(tg);
        if (!k) continue;
        const existing = tagFreq.get(k);
        if (existing) {
          existing.count += 1;
        } else {
          tagFreq.set(k, { label: tg, count: 1 });
        }
      }
    }
    return Array.from(tagFreq.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .map((entry) => entry.label);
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
        setGenre((prev) => {
          if (prev === 'All') return prev;
          const prevKey = normalizeTaxonomyKey(prev);
          const hasCore = CATEGORY_GENRES[nextContext].some(
            (g) => normalizeTaxonomyKey(g) === prevKey,
          );
          if (hasCore) return prev;
          const hasInItems = items.some(
            (i) =>
              i.category === nextContext &&
              i.genres.some((g) => normalizeTaxonomyKey(g) === prevKey),
          );
          return hasInItems ? prev : 'All';
        });
      }
    },
    [items, leaderboardScope],
  );

  const setLeaderboardScope = useCallback(
    (scope: 'all' | MediaCategory) => {
      setLeaderboardScopeState(scope);
      if (scope !== 'all') {
        setGenre((prev) => {
          if (prev === 'All') return prev;
          const prevKey = normalizeTaxonomyKey(prev);
          return allContextGenreKeys.has(prevKey) ? prev : 'All';
        });
      }
    },
    [allContextGenreKeys],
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
    setAuditMode(false);
    setAuditIssueFilter('all');
  }, []);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      status !== 'All' ||
      genre !== 'All' ||
      tag !== 'All' ||
      year !== 'All' ||
      subType !== 'All' ||
      person.trim() ||
      auditMode,
  );

  const filteredItems = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const personQuery = person.trim().toLowerCase();
    const selectedGenreKey = genre !== 'All' ? normalizeTaxonomyKey(genre) : '';
    const selectedTagKey = tag !== 'All' ? normalizeTaxonomyKey(tag) : '';

    const filtered = items.filter((item) => {
      if (activeCategory === 'leaderboard') {
        if (leaderboardScope !== 'all' && item.category !== leaderboardScope) return false;
      } else if (activeCategory !== 'all') {
        if (item.category !== activeCategory) return false;
      }

      if (status !== 'All' && item.status !== status) return false;
      if (subType !== 'All' && item.subType !== subType) return false;
      if (auditMode) {
        const issues = getItemAuditIssues(item);
        if (issues.length === 0) return false;
        if (auditIssueFilter !== 'all' && !issues.includes(auditIssueFilter)) return false;
      }
      if (
        selectedGenreKey &&
        !item.genres.some((g) => normalizeTaxonomyKey(g) === selectedGenreKey)
      ) {
        return false;
      }
      if (
        selectedTagKey &&
        !item.tags.some((tg) => normalizeTaxonomyKey(tg) === selectedTagKey)
      ) {
        return false;
      }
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
        const translatedGenres = item.genres.map((g) => getGenreLabel(g));
        const ruGenres = item.genres.map((g) => lookupGenreTranslation(g, 'ru') || '');
        const enGenres = item.genres.map((g) => lookupGenreTranslation(g, 'en') || '');
        const translatedTags = item.tags.map((tg) => getTagLabel(tg));
        const ruTags = item.tags.map((tg) => lookupTagTranslation(tg, 'ru') || '');
        const enTags = item.tags.map((tg) => lookupTagTranslation(tg, 'en') || '');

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
          ...translatedGenres,
          ...ruGenres,
          ...enGenres,
          ...item.tags,
          ...translatedTags,
          ...ruTags,
          ...enTags,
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
    auditMode,
    auditIssueFilter,
    lang,
    getGenreLabel,
    getTagLabel,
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
    auditMode,
    auditIssueFilter,
    auditSummary,
    categoryCounts,
    coreGenres,
    rareGenres,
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
    setAuditMode,
    setAuditIssueFilter,
    toggleAuditMode,
    resetAllFilters,
  };
}
