import { BookOpen, Film, Gamepad2, Sparkles, Trophy, Tv } from 'lucide-react';
import { t } from '@/i18n/translations';
import type { ActiveTab, Language } from '@/types/media';

interface MobileBottomNavProps {
  lang: Language;
  activeCategory: ActiveTab;
  onSelectCategory: (cat: ActiveTab) => void;
}

export function MobileBottomNav({
  lang,
  activeCategory,
  onSelectCategory,
}: MobileBottomNavProps) {
  const tabs: Array<{
    id: ActiveTab;
    label: string;
    Icon: typeof Film;
    isSpecial?: boolean;
  }> = [
    { id: 'movie', label: t(lang, 'navMovies'), Icon: Film },
    { id: 'series', label: t(lang, 'navSeries'), Icon: Tv },
    { id: 'anime', label: t(lang, 'navAnime'), Icon: Sparkles },
    { id: 'game', label: t(lang, 'navGames'), Icon: Gamepad2 },
    { id: 'book', label: t(lang, 'navBooks'), Icon: BookOpen },
    { id: 'leaderboard', label: t(lang, 'navLeaderboard'), Icon: Trophy, isSpecial: true },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-header border-t border-white/10 px-2 py-1.5 flex items-center justify-around">
      {tabs.map(({ id, label, Icon, isSpecial }) => {
        const isActive = activeCategory === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectCategory(id)}
            className={`flex flex-col items-center justify-center py-1 px-1.5 rounded-xl transition-all ${
              isActive ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className={`w-4 h-4 ${isSpecial && isActive ? 'text-amber-400' : ''}`} />
            <span className="text-[10px] mt-0.5 truncate max-w-[58px]">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
