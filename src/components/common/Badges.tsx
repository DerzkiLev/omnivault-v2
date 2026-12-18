import { BookOpen, Film, Gamepad2, Sparkles, Tv } from 'lucide-react';
import { translateStatus } from '@/i18n/translations';
import type { ActiveTab, Language, MediaCategory, MediaStatus, MediaSubType } from '@/types/media';
import { getCategoryLabel } from '@/utils/mediaHelpers';

const STATUS_STYLES: Record<MediaStatus, string> = {
  Watching:
    'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.25)]',
  Completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  Planned: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  'On Hold': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Dropped: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

const PLATFORM_STYLES: Record<string, string> = {
  Steam: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  'Epic Games': 'bg-zinc-700/60 text-zinc-100 border-zinc-400/40',
  'Xbox / PC': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  'itch.io': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  GOG: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  'Official Site': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Other: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
};

const CATEGORY_ICON: Record<MediaCategory, { Icon: typeof Film; color: string }> = {
  movie: { Icon: Film, color: 'text-indigo-400' },
  series: { Icon: Tv, color: 'text-purple-400' },
  anime: { Icon: Sparkles, color: 'text-pink-400' },
  game: { Icon: Gamepad2, color: 'text-emerald-400' },
  book: { Icon: BookOpen, color: 'text-amber-400' },
};

export function StatusBadge({
  status,
  lang,
  category = 'all',
}: {
  status: MediaStatus;
  lang: Language;
  category?: ActiveTab;
}) {
  const cls = STATUS_STYLES[status] || 'bg-slate-500/20 text-slate-300 border-slate-500/40';
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border backdrop-blur-md inline-flex items-center shrink-0 ${cls}`}
    >
      {status === 'Watching' && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse mr-1.5" />
      )}
      {translateStatus(status, lang, category)}
    </span>
  );
}

export function PlatformBadge({
  platform,
  small = false,
}: {
  platform: string;
  small?: boolean;
}) {
  const clean = platform.trim();
  if (!clean) return null;
  const cls = PLATFORM_STYLES[clean] || PLATFORM_STYLES.Other;
  const sizeCls = small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-mono font-semibold border backdrop-blur-md ${sizeCls} ${cls}`}
    >
      {clean}
    </span>
  );
}

export function CategoryBadge({
  category,
  subType,
  lang,
  compact = false,
}: {
  category: MediaCategory;
  subType: MediaSubType;
  lang: Language;
  compact?: boolean;
}) {
  const { Icon, color } = CATEGORY_ICON[category];
  const label = getCategoryLabel(category, subType, lang);

  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${color}`}>
        <Icon className="w-3.5 h-3.5" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/75 backdrop-blur-md text-white border border-white/10">
      <Icon className={`w-3 h-3 ${color}`} />
      <span>{label}</span>
    </span>
  );
}
