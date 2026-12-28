import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, List, SearchX } from 'lucide-react';
import { LeaderboardRow } from '@/components/catalog/LeaderboardRow';
import { MediaCard } from '@/components/catalog/MediaCard';
import type { ViewMode } from '@/hooks/useMediaFilters';
import { t } from '@/i18n/translations';
import type { ActiveTab, Language, MediaItem } from '@/types/media';

const PAGE_SIZE = 60;

interface CatalogViewProps {
  lang: Language;
  items: MediaItem[];
  totalLibraryCount: number;
  activeCategory: ActiveTab;
  viewMode: ViewMode;
  hasActiveFilters: boolean;
  auditMode: boolean;
  getGenreLabel: (genre: string) => string;
  getTagLabel: (tag: string) => string;
  onChangeViewMode: (mode: ViewMode) => void;
  onSelectItem: (item: MediaItem) => void;
  onResetFilters: () => void;
}

export function CatalogView({
  lang,
  items,
  totalLibraryCount: _totalLibraryCount,
  activeCategory,
  viewMode,
  hasActiveFilters,
  auditMode,
  getGenreLabel,
  getTagLabel,
  onChangeViewMode,
  onSelectItem,
  onResetFilters,
}: CatalogViewProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Reset pagination whenever filtered list changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [items]);

  const hasMore = visibleCount < items.length;

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(items.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '400px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, items.length]);

  const visibleItems = items.slice(0, visibleCount);
  const isListMode = activeCategory === 'leaderboard' || viewMode === 'compact';
  const showToolbar = hasActiveFilters || activeCategory !== 'leaderboard';

  return (
    <section className="space-y-4">
      {/* Results Counter (only when actively filtered) & View Mode Bar */}
      {showToolbar && (
        <div className="flex items-center justify-between gap-3 px-1">
          <div>
            {hasActiveFilters && (
              <div className="text-xs sm:text-sm text-slate-400 font-medium tabular-nums">
                {t(lang, 'filteredFoundLabel')}:{' '}
                <span className="text-white font-mono font-bold">{items.length}</span>
              </div>
            )}
          </div>

          {activeCategory !== 'leaderboard' && (
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => onChangeViewMode('grid')}
                className={`p-2 rounded-lg border transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-vault-800 text-indigo-400 border-white/10'
                    : 'bg-vault-900 text-slate-400 hover:text-white border-white/5'
                }`}
                title={t(lang, 'gridViewTitle')}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('compact')}
                className={`p-2 rounded-lg border transition-colors ${
                  viewMode === 'compact'
                    ? 'bg-vault-800 text-indigo-400 border-white/10'
                    : 'bg-vault-900 text-slate-400 hover:text-white border-white/5'
                }`}
                title={t(lang, 'compactViewTitle')}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center max-w-lg mx-auto my-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto text-indigo-400">
            <SearchX className="w-8 h-8" />
          </div>
          <h3 className="font-display font-bold text-lg text-white">
            {t(lang, 'noResultsTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-400">{t(lang, 'noResultsDesc')}</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            {t(lang, 'clearFilters')}
          </button>
        </div>
      ) : isListMode ? (
        <div className="space-y-3">
          {visibleItems.length > 0 && (
            <div className="hidden sm:flex items-center justify-end gap-3 px-4 text-[10px] font-mono uppercase tracking-wider text-slate-500">
              <div className="grid grid-cols-[104px_56px] items-center gap-2 px-3">
                <span className="text-right">{t(lang, 'colSourceLabel')}</span>
                <span className="text-right">{t(lang, 'colSourceScoreLabel')}</span>
              </div>
              <span className="w-[86px] text-center">{t(lang, 'colMyRatingLabel')}</span>
            </div>
          )}
          {visibleItems.map((item, idx) => (
            <LeaderboardRow
              key={item.id}
              item={item}
              rank={idx + 1}
              lang={lang}
              auditMode={auditMode}
              onSelect={onSelectItem}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5">
          {visibleItems.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              lang={lang}
              auditMode={auditMode}
              getGenreLabel={getGenreLabel}
              getTagLabel={getTagLabel}
              onSelect={onSelectItem}
            />
          ))}
        </div>
      )}

      {/* Progressive Render Sentinel & Controls */}
      {hasMore && (
        <div ref={sentinelRef} className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => Math.min(items.length, prev + PAGE_SIZE))}
            className="px-5 py-2.5 rounded-xl bg-vault-800 hover:bg-vault-700 border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 transition-colors"
          >
            {t(lang, 'loadMoreBtn')} ({visibleCount} / {items.length})
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount(items.length)}
            className="px-4 py-2.5 rounded-xl bg-vault-900 hover:bg-vault-800 border border-white/10 text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            {t(lang, 'showAllBtn')}
          </button>
        </div>
      )}
    </section>
  );
}
