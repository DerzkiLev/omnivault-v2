import { Trophy } from 'lucide-react';
import { t } from '@/i18n/translations';
import type { Language, MediaCategory } from '@/types/media';

interface LeaderboardHeaderProps {
  lang: Language;
  scope: 'all' | MediaCategory;
  onSelectScope: (scope: 'all' | MediaCategory) => void;
}

export function LeaderboardHeader({ lang, scope, onSelectScope }: LeaderboardHeaderProps) {
  const scopes: Array<{ id: 'all' | MediaCategory; label: string }> = [
    { id: 'all', label: t(lang, 'navAll') },
    { id: 'movie', label: t(lang, 'catMovieShort') },
    { id: 'series', label: t(lang, 'catSeriesShort') },
    { id: 'anime', label: t(lang, 'catAnimeShort') },
    { id: 'game', label: t(lang, 'catGameShort') },
    { id: 'book', label: t(lang, 'catBookShort') },
  ];

  return (
    <section className="glass-panel rounded-2xl p-5 border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-vault-900 to-indigo-500/10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-display font-bold text-white">
              {t(lang, 'leaderboardTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">{t(lang, 'leaderboardDesc')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {scopes.map((s) => {
            const active = scope === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectScope(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  active
                    ? 'bg-amber-500 text-vault-950 font-bold shadow-sm'
                    : 'bg-vault-950/80 text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
