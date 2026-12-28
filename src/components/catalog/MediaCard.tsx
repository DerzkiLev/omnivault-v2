import { memo } from 'react';
import { AlertTriangle, Clock, Play, Star } from 'lucide-react';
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

interface MediaCardProps {
  item: MediaItem;
  lang: Language;
  auditMode?: boolean;
  getGenreLabel: (genre: string) => string;
  getTagLabel: (tag: string) => string;
  onSelect: (item: MediaItem) => void;
}

export const MediaCard = memo(function MediaCard({
  item,
  lang,
  auditMode = false,
  getGenreLabel,
  getTagLabel,
  onSelect,
}: MediaCardProps) {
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
  const visibleGenres = item.genres.slice(0, 3);
  const visibleTags = item.tags.slice(0, 2);
  const auditIssues = auditMode ? getItemAuditIssues(item) : [];
  const auditLabelMap: Record<AuditIssue, string> = {
    missing_poster: t(lang, 'auditMissingPoster'),
    missing_year: t(lang, 'auditMissingYear'),
    missing_authority_rating: t(lang, 'auditMissingAuth'),
  };

  return (
    <article
      onClick={() => onSelect(item)}
      className={`media-card glass-panel rounded-2xl overflow-hidden flex flex-col cursor-pointer group ${
        auditIssues.length > 0 ? 'border-amber-500/50 ring-1 ring-amber-500/25' : ''
      }`}
    >
      {/* 2:3 Poster Wrapper */}
      <div className="relative aspect-[2/3] w-full bg-vault-950 overflow-hidden">
        <PosterImage
          src={item.poster}
          alt={displayTitle}
          category={item.category}
          className="poster-zoom w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-vault-950 via-vault-950/20 to-transparent opacity-90 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <CategoryBadge category={item.category} subType={item.subType} lang={lang} />
            {item.category === 'game' && item.platform && (
              <PlatformBadge platform={item.platform} small />
            )}
          </div>
          <StatusBadge status={item.status} lang={lang} category={item.category} />
        </div>

        {/* Trailer Play Indicator on Hover */}
        {item.trailerUrl && (
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-indigo-600/90 text-white flex items-center justify-center shadow-glow transform scale-90 group-hover:scale-100 transition-transform">
              <Play className="w-5 h-5 fill-white ml-0.5" />
            </div>
          </div>
        )}

        {/* Bottom Overlay: Dual Ratings */}
        <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/80 backdrop-blur-md border border-amber-500/40">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span className="font-mono font-bold text-xs sm:text-sm text-amber-300">{myScore}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/80 backdrop-blur-md border border-cyan-500/30">
            <span className="text-[10px] font-mono uppercase text-cyan-300">
              {item.authoritySource || 'Score'}
            </span>
            <span className="font-mono font-bold text-xs text-white">{authScore}</span>
          </div>
        </div>
      </div>

      {/* Card Metadata Body */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2 min-w-0 text-xs text-slate-400 font-mono mb-1">
            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <span className="tabular-nums">{item.year ?? '—'}</span>
              {movieRuntime && (
                <span className="text-indigo-300 font-sans text-[11px] inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 tabular-nums">
                  <Clock className="w-3 h-3 shrink-0" />
                  {movieRuntime}
                </span>
              )}
              {seriesEpInfo && (
                <span className="text-purple-300 font-sans text-[11px] px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 whitespace-nowrap shrink-0 tabular-nums">
                  {seriesEpInfo}
                </span>
              )}
            </div>
            <span className="min-w-0 flex-1 text-right truncate text-slate-300 font-sans font-medium">
              {creator}
            </span>
          </div>

          <h3 className="font-display font-bold text-base text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
            {displayTitle}
          </h3>

          {secondaryTitle && (
            <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{secondaryTitle}</p>
          )}
        </div>

        {/* Genre & Tag Chips */}
        <div className="flex flex-wrap gap-1 pt-1">
          {visibleGenres.map((genre) => {
            const label = getGenreLabel(genre);
            return (
              <span
                key={genre}
                title={label !== genre ? genre : undefined}
                className="px-2 py-0.5 rounded-md text-[10px] font-sans font-medium tracking-normal bg-vault-800/90 text-slate-300 border border-white/5"
              >
                {label}
              </span>
            );
          })}
          {item.genres.length > 3 && (
            <span className="px-1.5 py-0.5 text-[10px] text-slate-400 font-mono">
              +{item.genres.length - 3}
            </span>
          )}
          {visibleTags.map((tg) => {
            const display = getTagLabel(tg);
            return (
              <span
                key={`tag-${tg}`}
                title={display !== tg ? tg : undefined}
                className="px-2 py-0.5 rounded-md text-[10px] font-sans font-medium tracking-normal bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
              >
                #{display}
              </span>
            );
          })}
        </div>

        {auditIssues.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-2 border-t border-amber-500/20">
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
    </article>
  );
});
