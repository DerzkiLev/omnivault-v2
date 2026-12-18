import { memo } from 'react';
import { Star } from 'lucide-react';
import { CategoryBadge, PlatformBadge, StatusBadge } from '@/components/common/Badges';
import { PosterImage } from '@/components/common/PosterImage';
import type { Language, MediaItem } from '@/types/media';
import {
  formatMovieDuration,
  formatSeasonsEpisodes,
  getCreatorSubtitle,
  getDisplayTitle,
  getSecondaryTitle,
} from '@/utils/mediaHelpers';

interface LeaderboardRowProps {
  item: MediaItem;
  rank: number;
  lang: Language;
  onSelect: (item: MediaItem) => void;
}

export const LeaderboardRow = memo(function LeaderboardRow({
  item,
  rank,
  lang,
  onSelect,
}: LeaderboardRowProps) {
  const displayTitle = getDisplayTitle(item, lang);
  const secondaryTitle = getSecondaryTitle(item, lang);
  const creator = getCreatorSubtitle(item, lang);
  const myScore = item.myRating > 0 ? item.myRating.toFixed(1) : '—';
  const movieRuntime = item.category === 'movie' ? formatMovieDuration(item.duration, lang) : '';
  const seriesEpInfo =
    item.category === 'series' || item.category === 'anime'
      ? formatSeasonsEpisodes(item, lang)
      : '';

  let rankStyle = 'bg-vault-850 text-slate-400 border-white/10';
  if (rank === 1) {
    rankStyle =
      'bg-gradient-to-br from-amber-400 to-yellow-600 text-vault-950 font-extrabold border-amber-300 shadow-glow';
  } else if (rank === 2) {
    rankStyle =
      'bg-gradient-to-br from-slate-200 to-slate-400 text-vault-950 font-extrabold border-slate-200';
  } else if (rank === 3) {
    rankStyle =
      'bg-gradient-to-br from-amber-700 to-orange-800 text-amber-100 font-extrabold border-amber-600';
  }

  return (
    <div
      onClick={() => onSelect(item)}
      className="glass-panel hover:border-indigo-500/40 rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-5 cursor-pointer transition-all hover:translate-x-1"
    >
      <div
        className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center font-mono text-sm sm:text-base shrink-0 ${rankStyle}`}
      >
        #{rank}
      </div>

      <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-vault-950">
        <PosterImage
          src={item.poster}
          alt={displayTitle}
          category={item.category}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <CategoryBadge category={item.category} subType={item.subType} lang={lang} compact />
          <span className="text-xs font-mono text-slate-400">• {item.year ?? '—'}</span>
          {movieRuntime && (
            <span className="text-[11px] font-mono text-indigo-300">• {movieRuntime}</span>
          )}
          {seriesEpInfo && (
            <span className="text-[11px] font-mono text-purple-300">• {seriesEpInfo}</span>
          )}
          {item.category === 'game' && item.platform && (
            <PlatformBadge platform={item.platform} small />
          )}
          <StatusBadge status={item.status} lang={lang} category={item.category} />
        </div>

        <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
          {displayTitle}
        </h3>
        {secondaryTitle && (
          <p className="text-[11px] text-indigo-300/80 truncate">{secondaryTitle}</p>
        )}
        <p className="text-xs text-slate-400 truncate mt-0.5">{creator}</p>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        <div className="text-right hidden sm:block">
          <span className="block text-[10px] font-mono uppercase text-cyan-400">
            {item.authoritySource || 'Critic'}
          </span>
          <span className="font-mono font-bold text-sm text-slate-200">
            {item.authorityRating || '—'}
          </span>
        </div>
        <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center gap-1.5">
          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
          <span className="font-mono font-extrabold text-sm sm:text-base text-amber-300">
            {myScore}
          </span>
        </div>
      </div>
    </div>
  );
});
