import { useMemo, useState } from 'react';
import {
  BookOpen,
  Clapperboard,
  Clock,
  Dices,
  Film,
  Gamepad2,
  LayoutGrid,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { t } from '@/i18n/translations';
import type { Language, MediaCategory, MediaItem, MediaSubType } from '@/types/media';

type DurationBucket = 'any' | 'short' | 'medium' | 'long';

interface TonightPickerModalProps {
  lang: Language;
  items: MediaItem[];
  onClose: () => void;
  onPickItem: (item: MediaItem) => void;
  onApplyToCatalog: (opts: {
    category: 'all' | MediaCategory;
    subType: 'All' | MediaSubType;
  }) => void;
}

function matchesDurationBucket(item: MediaItem, bucket: DurationBucket): boolean {
  if (bucket === 'any') return true;
  if (item.category === 'game' || item.category === 'book') return false;

  if (item.category === 'movie') {
    const mins = item.duration ?? 0;
    if (mins <= 0) return false;
    if (bucket === 'short') return mins <= 105;
    if (bucket === 'medium') return mins >= 106 && mins <= 140;
    return mins > 140;
  }

  const eps = item.episodes ?? 0;
  const seasons = item.seasons ?? 0;
  if (bucket === 'short') return (eps > 0 && eps <= 12) || (eps === 0 && seasons === 1);
  if (bucket === 'medium') return eps >= 13 && eps <= 26;
  return eps > 26;
}

export function TonightPickerModal({
  lang,
  items,
  onClose,
  onPickItem,
  onApplyToCatalog,
}: TonightPickerModalProps) {
  const [category, setCategory] = useState<'all' | MediaCategory>('all');
  const [durationBucket, setDurationBucket] = useState<DurationBucket>('any');
  const [subType, setSubType] = useState<'All' | MediaSubType>('All');
  const [lastPickedId, setLastPickedId] = useState<string | null>(null);

  const supportsWatchFilters = category !== 'game' && category !== 'book';

  const plannedItems = useMemo(
    () => items.filter((item) => item.status === 'Planned'),
    [items],
  );

  const matchingItems = useMemo(
    () =>
      plannedItems.filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (supportsWatchFilters && subType !== 'All' && item.subType !== subType) return false;
        if (supportsWatchFilters && !matchesDurationBucket(item, durationBucket)) return false;
        return true;
      }),
    [plannedItems, category, supportsWatchFilters, subType, durationBucket],
  );

  const handleCategoryChange = (next: 'all' | MediaCategory) => {
    setCategory(next);
    if (next === 'game' || next === 'book') {
      setDurationBucket('any');
      setSubType('All');
    }
  };

  const handlePickRandom = () => {
    if (matchingItems.length === 0) return;
    const pool =
      matchingItems.length > 1 && lastPickedId
        ? matchingItems.filter((item) => item.id !== lastPickedId)
        : matchingItems;
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? matchingItems[0];
    setLastPickedId(chosen.id);
    onClose();
    onPickItem(chosen);
  };

  const handleApplyToCatalog = () => {
    onApplyToCatalog({
      category,
      subType: supportsWatchFilters ? subType : 'All',
    });
    onClose();
  };

  const categoryButtons: Array<{
    id: 'all' | MediaCategory;
    label: string;
    Icon: typeof LayoutGrid;
  }> = [
    { id: 'all', label: t(lang, 'navAll'), Icon: LayoutGrid },
    { id: 'movie', label: t(lang, 'catMovieShort'), Icon: Film },
    { id: 'series', label: t(lang, 'catSeriesShort'), Icon: Tv },
    { id: 'anime', label: t(lang, 'catAnimeShort'), Icon: Sparkles },
    { id: 'game', label: t(lang, 'catGameShort'), Icon: Gamepad2 },
    { id: 'book', label: t(lang, 'catBookShort'), Icon: BookOpen },
  ];

  const durationButtons: Array<{ id: DurationBucket; label: string }> = [
    { id: 'any', label: t(lang, 'tonightDurationAny') },
    { id: 'short', label: t(lang, 'tonightDurationShort') },
    { id: 'medium', label: t(lang, 'tonightDurationMedium') },
    { id: 'long', label: t(lang, 'tonightDurationLong') },
  ];

  const formatButtons: Array<{ id: 'All' | MediaSubType; label: string }> = [
    { id: 'All', label: t(lang, 'formatAll') },
    { id: 'live', label: t(lang, 'formatLive') },
    { id: 'animated', label: t(lang, 'formatAnimated') },
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/80 backdrop-blur-md"
    >
      <div className="glass-modal w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden my-auto border border-violet-500/25">
        {/* Header */}
        <div className="px-6 py-4 bg-vault-900/90 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/40 flex items-center justify-center text-violet-300 shrink-0">
              <Dices className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {t(lang, 'tonightModalTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t(lang, 'tonightModalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Category */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              {t(lang, 'tonightCategoryLabel')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categoryButtons.map(({ id, label, Icon }) => {
                const active = category === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleCategoryChange(id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                      active
                        ? 'bg-violet-600 text-white border-violet-400 shadow-glow'
                        : 'bg-vault-950/90 text-slate-300 border-white/10 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duration & Format (for watchable categories) */}
          {supportsWatchFilters && (
            <>
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{t(lang, 'tonightDurationLabel')}</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {durationButtons.map((btn) => {
                    const active = durationBucket === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setDurationBucket(btn.id)}
                        className={`px-3 py-2 rounded-xl border text-xs font-medium text-left transition-all ${
                          active
                            ? 'bg-indigo-600/25 text-indigo-100 border-indigo-500/50'
                            : 'bg-vault-950/90 text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Clapperboard className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t(lang, 'tonightFormatLabel')}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {formatButtons.map((btn) => {
                    const active = subType === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setSubType(btn.id)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                          active
                            ? 'bg-cyan-600/25 text-cyan-100 border-cyan-500/50'
                            : 'bg-vault-950/90 text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Match Summary */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              matchingItems.length > 0
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            {matchingItems.length > 0 ? (
              <>
                <span className="text-xs font-medium">{t(lang, 'tonightMatchingCount')}</span>
                <span className="font-mono font-extrabold text-lg tabular-nums">
                  {matchingItems.length}
                </span>
              </>
            ) : (
              <div className="space-y-0.5">
                <p className="text-xs font-bold">{t(lang, 'tonightEmptyTitle')}</p>
                <p className="text-[11px] text-amber-200/80">{t(lang, 'tonightEmptyDesc')}</p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleApplyToCatalog}
              className="px-4 py-2.5 rounded-xl bg-vault-800 hover:bg-vault-700 border border-white/10 text-slate-200 text-xs sm:text-sm font-semibold transition-colors"
            >
              {t(lang, 'tonightApplyFilterBtn')}
            </button>
            <button
              type="button"
              disabled={matchingItems.length === 0}
              onClick={handlePickRandom}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-glow flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Dices className="w-4 h-4" />
              <span>{t(lang, 'tonightPickRandomBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
