import { useRef, useState, type WheelEvent } from 'react';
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
import { t, translateGenre, translateStatus } from '@/i18n/translations';
import type { ActiveTab, Language, MediaStatus, MediaSubType } from '@/types/media';
import type { YearEra } from '@/utils/mediaHelpers';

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
  availableGenres: string[];
  availableTags: string[];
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
  availableGenres,
  availableTags,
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
  const genreBarRef = useRef<HTMLDivElement>(null);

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
            {['All', ...availableGenres].map((g) => {
              const isActive = genre === g;
              const label = g === 'All' ? t(lang, 'allGenres') : translateGenre(g, lang);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => onGenreChange(g)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-vault-950/90 text-slate-400 hover:text-white border border-white/5'
                  }`}
                >
                  {label}
                </button>
              );
            })}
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

        {/* Free-form Personal Tags Filter Row (shown when tags exist) */}
        {availableTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[11px] font-mono text-cyan-400/80 uppercase tracking-wider mr-1 shrink-0 flex items-center gap-1">
              <Hash className="w-3 h-3" />
            </span>
            {['All', ...availableTags].map((tg) => {
              const isActive = tag === tg;
              return (
                <button
                  key={tg}
                  type="button"
                  onClick={() => onTagChange(tg)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-all ${
                    isActive
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'bg-vault-950/70 text-cyan-200/75 hover:text-white border border-cyan-500/20'
                  }`}
                >
                  {tg === 'All' ? t(lang, 'allTags') : `#${tg}`}
                </button>
              );
            })}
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
                  {t(lang, 'filteredByTag')}: #{tag}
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
