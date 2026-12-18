import { Bookmark, CheckCircle2, Library } from 'lucide-react';
import { t } from '@/i18n/translations';
import type { Language } from '@/types/media';

interface StatsBarProps {
  lang: Language;
  total: number;
  completed: number;
  planned: number;
}

export function StatsBar({ lang, total, completed, planned }: StatsBarProps) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
          <Library className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            {t(lang, 'statTotal')}
          </p>
          <p className="text-lg sm:text-xl font-mono font-bold text-white">{total}</p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            {t(lang, 'statCompleted')}
          </p>
          <p className="text-lg sm:text-xl font-mono font-bold text-emerald-300">{completed}</p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
          <Bookmark className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
            {t(lang, 'statPlanned')}
          </p>
          <p className="text-lg sm:text-xl font-mono font-bold text-cyan-300">{planned}</p>
        </div>
      </div>
    </section>
  );
}
