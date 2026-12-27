import { useMemo, useRef, useState, type WheelEvent } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Hash,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import type { SortDirection, SortField } from '@/hooks/useMediaFilters';
import { t, translateStatus } from '@/i18n/translations';
import type { ActiveTab, Language, MediaStatus, MediaSubType } from '@/types/media';
import { matchesBilingualLabel, normalizeTaxonomyKey } from '@/utils/genreUtils';
import type { YearEra } from '@/utils/mediaHelpers';

const COLLAPSED_TAGS_LIMIT = 8;

interface FilterPanelProps {
  lang: Language;
  contextCategory: ActiveTab;
  searchInput: string;
  status: 'All' | MediaStatus;
  year: YearEra;
  subType: 'All' | MediaSubType;
  genre: string;
  tag: string;
  person: string;
  sortField: SortField;
  sortDirection: SortDirection;
  coreGenres: string[];
  rareGenres: string[];
  availableTags: string[];
  getGenreLabel: (genre: string) => string;
  getTagLabel: (tag: string) => string;
  hasActiveFilters: boolean;
  onSearchChange: (val: string) => void;
  onStatusChange: (val: 'All' | MediaStatus) => void;
  onYearChange: (val: YearEra) => void;
  onSubTypeChange: (val: 'All' | MediaSubType) => void;
  onGenreChange: (val: string) => void;
  onTagChange: (val: string) => void;
  onClearPerson: () => void;
  onSortFieldChange: (val: SortField) => void;
  onToggleSortDirection: () => void;
  onResetAll: () => void;
}

export function FilterPanel({
  lang,
  contextCategory,
  searchInput,
  status,
  year,
  subType,
  genre,
  tag,
  person,
  sortField,
  sortDirection,
  coreGenres,
  rareGenres,
  availableTags,
  getGenreLabel,
  getTagLabel,
  hasActiveFilters,
  onSearchChange,
  onStatusChange,
  onYearChange,
  onSubTypeChange,
  onGenreChange,
  onTagChange,
  onClearPerson,
  onSortFieldChange,
  onToggleSortDirection,
  onResetAll,
}: FilterPanelProps) {
  const [genresWrapped, setGenresWrapped] = useState(false);
  const [showRareGenres, setShowRareGenres] = useState(false);
  const [genreSearch, setGenreSearch] = useState('');
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const genreBarRef = useRef<HTMLDivElement>(null);

  const selectedGenreKey = genre !== 'All' ? normalizeTaxonomyKey(genre) : '';
  const selectedTagKey = tag !== 'All' ? normalizeTaxonomyKey(tag) : '';

  const visibleGenres = useMemo(() => {
    const q = genreSearch.trim();
    if (q) {
      return [...coreGenres, ...rareGenres].filter((g) =>
        matchesBilingualLabel(g, getGenreLabel(g), q),
      );
    }

    if (showRareGenres) {
      return [...coreGenres, ...rareGenres];
    }

    const activeRare =
      selectedGenreKey &&
      rareGenres.find((g) => normalizeTaxonomyKey(g) === selectedGenreKey);
    return activeRare ? [...coreGenres, activeRare] : coreGenres;
  }, [coreGenres, rareGenres, showRareGenres, genreSearch, selectedGenreKey, getGenreLabel]);

  const visibleTags = useMemo(() => {
    const q = tagSearch.trim();
    if (q) {
      return availableTags.filter((tg) =>
        matchesBilingualLabel(tg, getTagLabel(tg), q),
      );
    }

    if (tagsExpanded || availableTags.length <= COLLAPSED_TAGS_LIMIT) {
      return availableTags;
    }

    const slice = availableTags.slice(0, COLLAPSED_TAGS_LIMIT);
    if (selectedTagKey && !slice.some((tg) => normalizeTaxonomyKey(tg) === selectedTagKey)) {
      const active = availableTags.find((tg) => normalizeTaxonomyKey(tg) === selectedTagKey);
      if (active) return [...slice, active];
    }
    return slice;
  }, [availableTags, tagsExpanded, tagSearch, selectedTagKey, getTagLabel]);

  const hiddenRareCount = rareGenres.length;
  const hiddenTagsCount = Math.max(0, availableTags.length - COLLAPSED_TAGS_LIMIT);
  const showGenreSearchInput = genresWrapped || showRareGenres || coreGenres.length + rareGenres.length > 14;
  const showTagSearchInput = tagsExpanded || availableTags.length > COLLAPSED_TAGS_LIMIT;

  const scrollGenres = (delta: number) => {
    genreBarRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleGenreWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (genresWrapped) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.currentTarget.scrollLeft += e.deltaY;
    }
  };

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5 shadow-glass space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
        {/* Unified Debounced Search */}
        <div className="lg:col-span-5 relative">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t(lang, 'searchPlaceholder')}
              className="w-full pl-10 pr-9 py-2.5 bg-vault-950/90 border border-white/10 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 rounded-xl text-sm text-white placeholder-slate-500 transition-all outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 p-1 text-slate-400 hover:text-white rounded-lg"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Filter & Sort Controls */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              {t(lang, 'filterStatusLabel')}
            </label>
            <select
              value={status}
              onChange={(e) => onStatusChange(e.target.value as 'All' | MediaStatus)}
              className="w-full px-3 py-2 bg-vault-950/90 border border-white/10 rounded-xl text-xs sm:text-sm text-slate-200 focus:border-indigo-500 outline-none"
            >
              <option value="All">{t(lang, 'statusAll')}</option>
              <option value="Watching">{translateStatus('Watching', lang, contextCategory)}</option>
              <option value="Completed">{t(lang, 'statusCompleted')}</option>
              <option value="Planned">{t(lang, 'statusPlanned')}</option>
              <option value="On Hold">{t(lang, 'statusOnHold')}</option>
              <option value="Dropped">{t(lang, 'statusDropped')}</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              {t(lang, 'filterYearLabel')}
            </label>
            <select
              value={year}
              onChange={(e) => onYearChange(e.target.value as YearEra)}
              className="w-full px-3 py-2 bg-vault-950/90 border border-white/10 rounded-xl text-xs sm:text-sm text-slate-200 focus:border-indigo-500 outline-none"
            >
              <option value="All">{t(lang, 'yearAll')}</option>
              <option value="2020s">{t(lang, 'year2020s')}</option>
              <option value="2010s">{t(lang, 'year2010s')}</option>
              <option value="2000s">{t(lang, 'year2000s')}</option>
              <option value="1990s">{t(lang, 'year1990s')}</option>
              <option value="classic">{t(lang, 'yearClassic')}</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              {t(lang, 'filterFormatLabel')}
            </label>
            <select
              value={subType}
              onChange={(e) => onSubTypeChange(e.target.value as 'All' | MediaSubType)}
              className="w-full px-3 py-2 bg-vault-950/90 border border-white/10 rounded-xl text-xs sm:text-sm text-slate-200 focus:border-indigo-500 outline-none"
            >
              <option value="All">{t(lang, 'formatAll')}</option>
              <option value="live">{t(lang, 'formatLive')}</option>
              <option value="animated">{t(lang, 'formatAnimated')}</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              {t(lang, 'sortByLabel')}
            </label>
            <div className="flex items-center gap-1">
              <select
                value={sortField}
                onChange={(e) => onSortFieldChange(e.target.value as SortField)}
                className="w-full px-2.5 py-2 bg-vault-950/90 border border-white/10 rounded-l-xl text-xs sm:text-sm text-slate-200 focus:border-indigo-500 outline-none"
              >
                <option value="myRating">{t(lang, 'sortMyRating')}</option>
                <option value="authorityRating">{t(lang, 'sortAuthRating')}</option>
                <option value="year">{t(lang, 'sortYear')}</option>
                <option value="title">{t(lang, 'sortTitle')}</option>
              </select>
              <button
                type="button"
                onClick={onToggleSortDirection}
                className="px-2.5 py-2 bg-vault-950/90 hover:bg-vault-800 border border-white/10 rounded-r-xl text-indigo-400 transition-colors shrink-0"
                title="Toggle Ascending / Descending"
              >
                {sortDirection === 'desc' ? (
                  <ArrowDownWideNarrow className="w-4 h-4" />
                ) : (
                  <ArrowUpNarrowWide className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Category-Specific Genre Bar */}
      <div className="pt-3 border-t border-white/5 flex flex-col gap-2.5">
        {showGenreSearchInput && (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="relative flex items-center w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={genreSearch}
                onChange={(e) => setGenreSearch(e.target.value)}
                placeholder={t(lang, 'searchGenresPlaceholder')}
                className="w-full pl-8 pr-7 py-1.5 bg-vault-950/80 border border-white/10 focus:border-indigo-500 rounded-lg text-xs text-white placeholder-slate-500 outline-none"
              />
              {genreSearch && (
                <button
                  type="button"
                  onClick={() => setGenreSearch('')}
                  className="absolute right-2 text-slate-400 hover:text-white"
                  aria-label="Clear genre search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          {!genresWrapped && (
            <button
              type="button"
              onClick={() => scrollGenres(-260)}
              className="p-1.5 rounded-xl bg-vault-950/90 hover:bg-vault-800 text-slate-300 hover:text-white border border-white/10 transition-colors shrink-0"
              aria-label="Scroll genres left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <div
            ref={genreBarRef}
            onWheel={handleGenreWheel}
            className={`flex-1 flex items-center gap-1.5 py-0.5 ${
              genresWrapped ? 'flex-wrap' : 'overflow-x-auto no-scrollbar scroll-smooth'
            }`}
          >
            {!genreSearch.trim() && (
              <button
                type="button"
                onClick={() => onGenreChange('All')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                  genre === 'All'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-vault-950/90 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                {t(lang, 'allGenres')}
              </button>
            )}

            {visibleGenres.length === 0 ? (
              <span className="text-xs text-slate-500 px-2">{t(lang, 'noMatchingGenres')}</span>
            ) : (
              visibleGenres.map((g) => {
                const isActive =
                  selectedGenreKey !== '' && normalizeTaxonomyKey(g) === selectedGenreKey;
                const label = getGenreLabel(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onGenreChange(g)}
                    title={label !== g ? g : undefined}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-vault-950/90 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {label}
                  </button>
                );
              })
            )}

            {!genreSearch.trim() && hiddenRareCount > 0 && (
              <button
                type="button"
                onClick={() => setShowRareGenres((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-full text-[11px] font-mono whitespace-nowrap shrink-0 bg-vault-900/90 hover:bg-vault-800 text-indigo-300 border border-indigo-500/25 transition-colors"
              >
                {showRareGenres
                  ? t(lang, 'hideRareBtn')
                  : `+${hiddenRareCount} ${t(lang, 'rareGenresToggle')}`}
              </button>
            )}
          </div>

          {!genresWrapped && (
            <button
              type="button"
              onClick={() => scrollGenres(260)}
              className="p-1.5 rounded-xl bg-vault-950/90 hover:bg-vault-800 text-slate-300 hover:text-white border border-white/10 transition-colors shrink-0"
              aria-label="Scroll genres right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setGenresWrapped((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1 transition-colors shrink-0 ${
              genresWrapped
                ? 'bg-indigo-600/30 border-indigo-500/50 text-white'
                : 'bg-vault-950/90 hover:bg-vault-800 text-slate-300 hover:text-white border-white/10'
            }`}
          >
            <ChevronsUpDown className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">
              {genresWrapped ? t(lang, 'collapseGenresBtn') : t(lang, 'expandGenresBtn')}
            </span>
          </button>
        </div>

        {/* Free-form Personal Tags Filter Row */}
        {availableTags.length > 0 && (
          <div className="space-y-2 pt-1 border-t border-white/5">
            {showTagSearchInput && (
              <div className="relative flex items-center w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-cyan-500/70 absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  placeholder={t(lang, 'searchTagsPlaceholder')}
                  className="w-full pl-8 pr-7 py-1 bg-vault-950/80 border border-cyan-500/20 focus:border-cyan-500 rounded-lg text-xs text-white placeholder-slate-500 outline-none"
                />
                {tagSearch && (
                  <button
                    type="button"
                    onClick={() => setTagSearch('')}
                    className="absolute right-2 text-slate-400 hover:text-white"
                    aria-label="Clear tag search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 flex-wrap py-0.5">
              <span className="text-[11px] font-mono text-cyan-400/80 uppercase tracking-wider mr-1 shrink-0 flex items-center gap-1">
                <Hash className="w-3 h-3" />
              </span>

              {!tagSearch.trim() && (
                <button
                  type="button"
                  onClick={() => onTagChange('All')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-all ${
                    tag === 'All'
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'bg-vault-950/70 text-cyan-200/75 hover:text-white border border-cyan-500/20'
                  }`}
                >
                  {t(lang, 'allTags')}
                </button>
              )}

              {visibleTags.map((tg) => {
                const isActive =
                  selectedTagKey !== '' && normalizeTaxonomyKey(tg) === selectedTagKey;
                const display = getTagLabel(tg);
                return (
                  <button
                    key={tg}
                    type="button"
                    onClick={() => onTagChange(tg)}
                    title={display !== tg ? tg : undefined}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-all ${
                      isActive
                        ? 'bg-cyan-600 text-white shadow-sm'
                        : 'bg-vault-950/70 text-cyan-200/75 hover:text-white border border-cyan-500/20'
                    }`}
                  >
                    #{display}
                  </button>
                );
              })}

              {!tagSearch.trim() && hiddenTagsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTagsExpanded((prev) => !prev)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-mono text-cyan-300 bg-vault-900/90 hover:bg-vault-800 border border-cyan-500/25 transition-colors"
                >
                  {tagsExpanded
                    ? t(lang, 'collapseGenresBtn')
                    : `+${hiddenTagsCount} ${t(lang, 'moreTagsBtn')}`}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Filter Chips */}
        {(person || tag !== 'All' || hasActiveFilters) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {person && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  {t(lang, 'filteredByPerson')}: {person}
                </span>
                <button
                  type="button"
                  onClick={onClearPerson}
                  className="hover:text-white ml-1"
                  aria-label="Clear person filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}

            {tag !== 'All' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                <Hash className="w-3.5 h-3.5" />
                <span>
                  {t(lang, 'filteredByTag')}: #{getTagLabel(tag)}
                </span>
                <button
                  type="button"
                  onClick={() => onTagChange('All')}
                  className="hover:text-white ml-1"
                  aria-label="Clear tag filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t(lang, 'clearFilters')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
