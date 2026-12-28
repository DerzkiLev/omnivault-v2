import { memo } from 'react';
import { AlertTriangle, Star } from 'lucide-react';
import { CategoryBadge, PlatformBadge, StatusBadge } from '@/components/common/Badges';
import { PosterImage } from '@/components/common/PosterImage';
import { t } from '@/i18n/translations';
import type { Language, MediaItem } from '@/types/media';
import { getItemAuditIssues, type AuditIssue } from '@/utils/auditUtils';
import {
  formatMovieDuration,
  formatScore,
  formatSeasonsEpisodes,
  getCreatorSubtitle,
  getDisplayTitle,
  getSecondaryTitle,
} from '@/utils/mediaHelpers';

interface LeaderboardRowProps {
  item: MediaItem;
  rank: number;
  lang: Language;
  auditMode?: boolean;
  onSelect: (item: MediaItem) => void;
}

export const LeaderboardRow = memo(function LeaderboardRow({
  item,
  rank,
  lang,
  auditMode = false,
  onSelect,
}: LeaderboardRowProps) {
  const displayTitle = getDisplayTitle(item, lang);
  const secondaryTitle = getSecondaryTitle(item, lang);
  const creator = getCreatorSubtitle(item, lang);
  const myScore = formatScore(item.myRating);
  const authScore = formatScore(item.authorityRating);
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

  const auditIssues = auditMode ? getItemAuditIssues(item) : [];
  const auditLabelMap: Record<AuditIssue, string> = {
    missing_poster: t(lang, 'auditMissingPoster'),
    missing_year: t(lang, 'auditMissingYear'),
    missing_authority_rating: t(lang, 'auditMissingAuth'),
  };

  return (
    <div
      onClick={() => onSelect(item)}
      className={`glass-panel hover:border-indigo-500/40 rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-5 cursor-pointer transition-all hover:translate-x-1 ${
        auditIssues.length > 0 ? 'border-amber-500/50 ring-1 ring-amber-500/20' : ''
      }`}
    >
      <div
        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center font-mono text-sm sm:text-base tabular-nums shrink-0 ${rankStyle}`}
      >
        #{rank}
      </div>

      <div className="w-12 h-[72px] sm:w-14 sm:h-[84px] rounded-xl overflow-hidden shrink-0 border border-white/10 bg-vault-950">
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
          <span className="text-xs font-mono text-slate-400 tabular-nums">• {item.year ?? '—'}</span>
          {movieRuntime && (
            <span className="text-[11px] font-mono text-indigo-300 whitespace-nowrap shrink-0 tabular-nums">
              • {movieRuntime}
            </span>
          )}
          {seriesEpInfo && (
            <span className="text-[11px] font-mono text-purple-300 whitespace-nowrap shrink-0 tabular-nums">
              • {seriesEpInfo}
            </span>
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
        {item.authorityRating > 0 ? (
          <p className="text-[11px] font-mono text-cyan-400/90 mt-1 sm:hidden tabular-nums truncate">
            {item.authoritySource || 'Critic'}:{' '}
            <span className="text-slate-200 font-bold">{authScore}</span>
          </p>
        ) : null}
        {auditIssues.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {auditIssues.map((issue) => (
              <span
                key={issue}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 text-amber-200 border border-amber-500/35"
              >
                <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                <span>{auditLabelMap[issue]}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden sm:grid sm:grid-cols-[104px_56px] items-center gap-2 px-3 py-2 rounded-xl bg-vault-950/60 border border-white/5">
          <span
            className="text-right text-[11px] font-mono uppercase tracking-wide text-cyan-400/90 truncate"
            title={item.authoritySource || 'Critic'}
          >
            {item.authoritySource || 'Critic'}
          </span>
          <span className="text-right font-mono font-bold text-sm text-slate-100 tabular-nums">
            {authScore}
          </span>
        </div>
        <div className="w-[76px] sm:w-[86px] h-[38px] sm:h-[40px] px-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center gap-1.5 shrink-0">
          <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
          <span className="font-mono font-extrabold text-sm sm:text-base text-amber-300 tabular-nums">
            {myScore}
          </span>
        </div>
      </div>
    </div>
  );
});
