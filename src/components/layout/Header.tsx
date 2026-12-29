import { useRef, type WheelEvent } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Database,
  Dices,
  Film,
  Gamepad2,
  Globe,
  Layers,
  LayoutGrid,
  PlusCircle,
  Snowflake,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import { t } from '@/i18n/translations';
import type { ActiveTab, Language, MediaCategory } from '@/types/media';

interface HeaderProps {
  lang: Language;
  activeCategory: ActiveTab;
  categoryCounts: Record<'all' | MediaCategory, number>;
  hasLocalEdits: boolean;
  winterMode: boolean;
  activeProfileName?: string;
  onSelectCategory: (cat: ActiveTab) => void;
  onToggleLang: () => void;
  onToggleWinterMode: () => void;
  onOpenTonightModal: () => void;
  onOpenDataModal: () => void;
  onOpenAddModal: () => void;
}

const GARLAND_COLORS = ['#fbbf24', '#f87171', '#38bdf8', '#34d399'] as const;
const GARLAND_BULBS = Array.from({ length: 28 }, (_, idx) => ({
  id: idx,
  color: GARLAND_COLORS[idx % GARLAND_COLORS.length],
  delay: `${((idx * 0.37) % 2.8).toFixed(2)}s`,
  hideOnMobile: idx % 2 === 1,
}));

export function Header({
  lang,
  activeCategory,
  categoryCounts,
  hasLocalEdits,
  winterMode,
  activeProfileName,
  onSelectCategory,
  onToggleLang,
  onToggleWinterMode,
  onOpenTonightModal,
  onOpenDataModal,
  onOpenAddModal,
}: HeaderProps) {
  const desktopNavRef = useRef<HTMLElement>(null);
  const tabletNavRef = useRef<HTMLDivElement>(null);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    Icon: typeof LayoutGrid;
    count?: number;
    isSpecial?: boolean;
  }> = [
    { id: 'all', label: t(lang, 'navAll'), Icon: LayoutGrid, count: categoryCounts.all },
    { id: 'movie', label: t(lang, 'navMovies'), Icon: Film, count: categoryCounts.movie },
    { id: 'series', label: t(lang, 'navSeries'), Icon: Tv, count: categoryCounts.series },
    { id: 'anime', label: t(lang, 'navAnime'), Icon: Sparkles, count: categoryCounts.anime },
    { id: 'game', label: t(lang, 'navGames'), Icon: Gamepad2, count: categoryCounts.game },
    { id: 'book', label: t(lang, 'navBooks'), Icon: BookOpen, count: categoryCounts.book },
    { id: 'leaderboard', label: t(lang, 'navLeaderboard'), Icon: Trophy, isSpecial: true },
  ];

  const scrollNav = (delta: number) => {
    desktopNavRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleWheel = (e: WheelEvent<HTMLElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.currentTarget.scrollLeft += e.deltaY;
    }
  };

  return (
    <header className="glass-header sticky top-0 z-40 w-full transition-all">
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2 xl:gap-3 min-w-0">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0 text-left"
          >
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-cyan-500 p-[1px] shadow-glow shrink-0">
              <div className="w-full h-full bg-vault-950 rounded-[11px] flex items-center justify-center group-hover:bg-transparent transition-colors">
                <Layers className="w-5 h-5 text-indigo-400 group-hover:text-white transition-colors" />
              </div>
              {winterMode && (
                <svg
                  viewBox="0 0 36 30"
                  aria-hidden="true"
                  className="absolute -top-2.5 -right-2 w-6 h-6 rotate-[16deg] pointer-events-none select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                >
                  <path
                    d="M5 20 C8 6, 20 2, 29 10 C31 12, 31 14, 30 15 C25 11, 20 13, 19 20 Z"
                    fill="#ef4444"
                  />
                  <path
                    d="M8 19 C11 9, 20 5, 27 11 C23 11, 18 14, 17 19 Z"
                    fill="#dc2626"
                    opacity="0.55"
                  />
                  <rect x="3" y="18" width="21" height="5.5" rx="2.75" fill="#f8fafc" />
                  <circle cx="31" cy="14" r="3.4" fill="#ffffff" />
                </svg>
              )}
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-base sm:text-lg leading-tight tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-300 bg-clip-text text-transparent">
                OmniWorld
              </span>
              <span className="text-[10px] leading-none text-slate-400 whitespace-nowrap mt-0.5">
                by Kasatka
              </span>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <div className="hidden lg:flex items-center gap-1 min-w-0 flex-1 max-w-2xl xl:max-w-3xl 2xl:max-w-4xl">
            <button
              type="button"
              onClick={() => scrollNav(-220)}
              className="p-1.5 rounded-xl bg-vault-900/90 hover:bg-vault-800 text-slate-400 hover:text-white border border-white/10 transition-colors shrink-0"
              aria-label="Scroll Tabs Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <nav
              ref={desktopNavRef}
              onWheel={handleWheel}
              className="flex-1 flex items-center gap-1 p-1 rounded-2xl bg-vault-900/90 border border-white/5 min-w-0 overflow-x-auto no-scrollbar scroll-smooth"
            >
              {navItems.map(({ id, label, Icon, count, isSpecial }) => {
                const isActive = activeCategory === id;
                const activeClass = isSpecial
                  ? isActive
                    ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-amber-300/80 hover:text-amber-200 hover:bg-white/5'
                  : isActive
                    ? 'bg-indigo-600 text-white shadow-glow'
                    : 'text-slate-300 hover:text-white hover:bg-white/5';

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectCategory(id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${activeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                    {count !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] rounded-full font-mono ${
                          isActive ? 'bg-black/30 text-white' : 'bg-vault-800 text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => scrollNav(220)}
              className="p-1.5 rounded-xl bg-vault-900/90 hover:bg-vault-800 text-slate-400 hover:text-white border border-white/10 transition-colors shrink-0"
              aria-label="Scroll Tabs Right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-vault-850 hover:bg-vault-800 border border-white/10 text-xs font-mono font-bold transition-all active:scale-95 whitespace-nowrap"
              title="Switch Language / Сменить язык"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              <span className={lang === 'en' ? 'text-indigo-400 font-extrabold' : 'text-slate-500'}>
                EN
              </span>
              <span className="text-slate-600">|</span>
              <span className={lang === 'ru' ? 'text-indigo-400 font-extrabold' : 'text-slate-500'}>
                RU
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleWinterMode}
              aria-pressed={winterMode}
              aria-label={t(lang, 'winterModeTitle')}
              title={winterMode ? t(lang, 'winterModeDisable') : t(lang, 'winterModeEnable')}
              className={`p-2 rounded-xl border transition-all active:scale-95 shrink-0 ${
                winterMode
                  ? 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/50 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                  : 'bg-vault-850 hover:bg-vault-800 border-white/10 text-slate-400 hover:text-sky-300'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenTonightModal}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-200 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap"
              title={t(lang, 'tonightBtnTitle')}
            >
              <Dices className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="hidden xl:inline">{t(lang, 'tonightBtnShort')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDataModal}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-vault-850 hover:bg-vault-800 border border-white/10 text-slate-200 text-xs font-medium transition-all hover:border-cyan-500/40 active:scale-95 whitespace-nowrap"
              title={
                activeProfileName
                  ? `${activeProfileName} • ${hasLocalEdits ? t(lang, 'localEditsBadge') : t(lang, 'dataCenterBtn')}`
                  : hasLocalEdits
                    ? t(lang, 'localEditsBadge')
                    : t(lang, 'dataCenterBtn')
              }
            >
              <Database className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden md:inline">{t(lang, 'dataCenterBtn')}</span>
              {hasLocalEdits && (
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title={t(lang, 'localEditsBadge')} />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAddModal}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-xs shadow-glow transition-all active:scale-95 whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'addTitleBtn')}</span>
            </button>
          </div>
        </div>

        {/* Tablet Navigation Bar */}
        <div
          ref={tabletNavRef}
          onWheel={handleWheel}
          className="flex lg:hidden overflow-x-auto no-scrollbar scroll-smooth py-2 gap-1.5 border-t border-white/5"
        >
          {navItems.map(({ id, label, Icon, count, isSpecial }) => {
            const isActive = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCategory(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-vault-900/90 text-slate-300 border-white/5 hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSpecial ? 'text-amber-400' : ''}`} />
                <span>{label}</span>
                {count !== undefined && (
                  <span className="text-[10px] font-mono opacity-75">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {winterMode && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-full -mt-[2px] h-4 pointer-events-none select-none overflow-hidden"
        >
          <svg
            viewBox="0 0 1200 16"
            preserveAspectRatio="none"
            className="w-full h-2.5 block"
          >
            <path
              d="M0 1 Q75 11 150 1 T300 1 T450 1 T600 1 T750 1 T900 1 T1050 1 T1200 1"
              fill="none"
              stroke="rgba(148,163,184,0.32)"
              strokeWidth="1.2"
            />
          </svg>
          <div className="absolute inset-x-0 top-0.5 flex items-start justify-around px-2">
            {GARLAND_BULBS.map((bulb) => (
              <span
                key={bulb.id}
                className={`flex-col items-center ${bulb.hideOnMobile ? 'hidden sm:flex' : 'flex'}`}
              >
                <span className="w-1 h-1 rounded-t-[2px] bg-slate-500/70" />
                <span
                  className="w-1.5 h-2 rounded-full winter-bulb"
                  style={{
                    backgroundColor: bulb.color,
                    boxShadow: `0 0 6px 1px ${bulb.color}`,
                    animationDelay: bulb.delay,
                  }}
                />
              </span>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
