import { useState } from 'react';
import {
  Award,
  Clock,
  Cpu,
  ExternalLink,
  Feather,
  FileText,
  Hash,
  Layers,
  ListVideo,
  Megaphone,
  MessageSquareHeart,
  MousePointerClick,
  Pencil,
  ShoppingBag,
  Star,
  Trash2,
  User,
  X,
  Youtube,
} from 'lucide-react';
import { CategoryBadge, PlatformBadge, StatusBadge } from '@/components/common/Badges';
import { PosterImage } from '@/components/common/PosterImage';
import { t } from '@/i18n/translations';
import type { Language, MediaItem } from '@/types/media';
import {
  extractYouTubeId,
  formatMovieDuration,
  formatScore,
  getDisplayTitle,
  getSecondaryTitle,
  isDirectVideoUrl,
} from '@/utils/mediaHelpers';
import { normalizeRussianPersonList, normalizeRussianPersonNames } from '@/utils/personUtils';

interface DetailModalProps {
  item: MediaItem;
  lang: Language;
  getGenreLabel: (genre: string) => string;
  getTagLabel: (tag: string) => string;
  onClose: () => void;
  onEdit: (item: MediaItem) => void;
  onDelete: (id: string) => void;
  onFilterByPerson: (name: string) => void;
  onFilterByGenre: (genre: string) => void;
  onFilterByTag: (tag: string) => void;
}

export function DetailModal({
  item,
  lang,
  getGenreLabel,
  getTagLabel,
  onClose,
  onEdit,
  onDelete,
  onFilterByPerson,
  onFilterByGenre,
  onFilterByTag,
}: DetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const displayTitle = getDisplayTitle(item, lang);
  const secondaryTitle = getSecondaryTitle(item, lang);
  const myScore = formatScore(item.myRating);
  const authScore = formatScore(item.authorityRating);
  const movieRuntime = item.category === 'movie' ? formatMovieDuration(item.duration, lang) : '';
  const ytId = extractYouTubeId(item.trailerUrl);
  const directVideo = isDirectVideoUrl(item.trailerUrl);

  const directorDisplay =
    lang === 'ru' && item.directorRu
      ? normalizeRussianPersonNames(item.directorRu, item.director)
      : item.director;
  const directorList = directorDisplay
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);
  const actorsList =
    lang === 'ru' && item.actorsRu.length > 0
      ? normalizeRussianPersonList(item.actorsRu, item.actors)
      : item.actors;
  const authorDisplay =
    lang === 'ru' && item.authorRu
      ? normalizeRussianPersonNames(item.authorRu, item.author)
      : item.author;

  const hasCreatorsBlock =
    ((item.category === 'movie' || item.category === 'series' || item.category === 'anime') &&
      (directorList.length > 0 || actorsList.length > 0 || (item.category === 'anime' && Boolean(item.studio)))) ||
    (item.category === 'game' && (Boolean(item.studio) || Boolean(item.storeUrl))) ||
    (item.category === 'book' && Boolean(authorDisplay));

  const trailerFallbackSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${item.title} ${item.year ?? ''} Official Trailer`.trim(),
  )}`;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/80 backdrop-blur-md"
    >
      <div className="glass-modal w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-white/15">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-vault-900/90 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <CategoryBadge category={item.category} subType={item.subType} lang={lang} />
            {item.category === 'game' && item.platform && (
              <PlatformBadge platform={item.platform} />
            )}
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-vault-800 text-slate-300">
              {item.year ?? '—'}
            </span>
            <StatusBadge status={item.status} lang={lang} category={item.category} />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-xs font-semibold transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t(lang, 'editBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(lang, 'deleteBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline Delete Confirmation */}
        {confirmDelete && (
          <div className="px-6 py-3 bg-rose-950/80 border-b border-rose-500/40 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs sm:text-sm text-rose-200 font-medium">
              {t(lang, 'confirmDeletePrompt')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1 rounded-lg bg-vault-800 text-slate-300 text-xs"
              >
                {t(lang, 'cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                {t(lang, 'confirmYes')}
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Poster */}
            <div className="md:col-span-4">
              <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-vault-950 border border-white/10 shadow-xl">
                <PosterImage
                  src={item.poster}
                  alt={displayTitle}
                  category={item.category}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Metadata & Notes */}
            <div className="md:col-span-8 space-y-5">
              <div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-tight">
                  {displayTitle}
                </h2>
                {secondaryTitle && (
                  <p className="text-xs sm:text-sm text-indigo-300/90 font-mono mt-1">
                    {secondaryTitle}
                  </p>
                )}

                {/* Clickable Genres & Tags */}
                {(item.genres.length > 0 || item.tags.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {item.genres.map((genre) => {
                      const label = getGenreLabel(genre);
                      return (
                        <button
                          key={genre}
                          type="button"
                          title={label !== genre ? genre : undefined}
                          onClick={() => {
                            onClose();
                            onFilterByGenre(genre);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-sans font-medium tracking-normal bg-vault-800 hover:bg-indigo-600/30 text-slate-200 border border-white/10 transition-colors"
                        >
                          {label}
                        </button>
                      );
                    })}
                    {item.tags.map((tg) => {
                      const display = getTagLabel(tg);
                      return (
                        <button
                          key={`tag-${tg}`}
                          type="button"
                          title={display !== tg ? tg : undefined}
                          onClick={() => {
                            onClose();
                            onFilterByTag(tg);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-sans font-medium tracking-normal bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 transition-colors"
                        >
                          <Hash className="w-3 h-3" />
                          <span>{display}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Dual Rating Cards */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-amber-300/80 font-semibold block">
                      {t(lang, 'myScoreLabel')}
                    </span>
                    <span className="inline-flex items-baseline gap-1 tabular-nums leading-none mt-0.5">
                      <span className="font-mono font-extrabold text-2xl sm:text-[26px] tracking-tight text-amber-300">
                        {myScore}
                      </span>
                      {item.myRating > 0 && (
                        <span className="font-mono font-semibold text-sm sm:text-base text-amber-200/60">
                          /10
                        </span>
                      )}
                    </span>
                  </div>
                  <Star className="w-7 h-7 text-amber-400 fill-amber-400/30" />
                </div>

                <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-cyan-300/80 font-semibold block">
                      {item.authoritySource || t(lang, 'criticScoreLabel')}
                    </span>
                    <span className="font-mono font-extrabold text-2xl text-cyan-300 tabular-nums leading-none mt-0.5 block">
                      {authScore}
                    </span>
                  </div>
                  <Award className="w-7 h-7 text-cyan-400" />
                </div>
              </div>

              {/* Duration / Seasons & Episodes */}
              {item.category === 'movie' && movieRuntime && (
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-indigo-300/80 font-semibold block">
                      {t(lang, 'runtimeLabel')}
                    </span>
                    <span className="font-mono font-bold text-base sm:text-lg text-indigo-200">
                      {movieRuntime} ({item.duration} {t(lang, 'minsShort')})
                    </span>
                  </div>
                  <Clock className="w-6 h-6 text-indigo-400" />
                </div>
              )}

              {(item.category === 'series' || item.category === 'anime') &&
                (item.seasons || item.episodes) && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-purple-300/80 font-semibold block">
                          {t(lang, 'seasonsFull')}
                        </span>
                        <span className="font-mono font-extrabold text-xl text-purple-200">
                          {item.seasons ?? '—'}
                        </span>
                      </div>
                      <Layers className="w-6 h-6 text-purple-400" />
                    </div>
                    <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-purple-300/80 font-semibold block">
                          {t(lang, 'episodesFull')}
                        </span>
                        <span className="font-mono font-extrabold text-xl text-purple-200">
                          {item.episodes ?? '—'}
                        </span>
                      </div>
                      <ListVideo className="w-6 h-6 text-purple-400" />
                    </div>
                  </div>
                )}

              {/* Creators & Store Links */}
              {hasCreatorsBlock && (
                <div className="p-4 rounded-2xl bg-vault-900/90 border border-white/10 space-y-3">
                  {(item.category === 'movie' ||
                    item.category === 'series' ||
                    item.category === 'anime') && (
                    <>
                      {directorList.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                            {t(lang, 'detailDirector')}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {directorList.map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onFilterByPerson(d);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-xs font-semibold transition-colors"
                              >
                                <Megaphone className="w-3.5 h-3.5 text-indigo-400" />
                                <span>{d}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {item.category === 'anime' && item.studio && (
                        <div className="space-y-1">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                            {t(lang, 'detailStudio')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onFilterByPerson(item.studio);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-500/15 hover:bg-purple-500/30 border border-purple-500/30 text-purple-200 text-xs font-semibold transition-colors"
                          >
                            <Cpu className="w-3.5 h-3.5 text-purple-400" />
                            <span>{item.studio}</span>
                          </button>
                        </div>
                      )}

                      {actorsList.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                            {item.category === 'anime'
                              ? t(lang, 'detailAnimeActors')
                              : t(lang, 'detailActors')}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {actorsList.map((actor) => (
                              <button
                                key={actor}
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onFilterByPerson(actor);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-vault-800 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-500/40 text-slate-200 text-xs font-medium transition-colors"
                              >
                                <User className="w-3 h-3 text-slate-400" />
                                <span>{actor}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {item.category === 'game' && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {item.studio && (
                        <div className="space-y-1">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                            {t(lang, 'detailGameStudio')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onFilterByPerson(item.studio);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-200 text-xs font-semibold transition-colors"
                          >
                            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{item.studio}</span>
                          </button>
                        </div>
                      )}

                      {item.storeUrl && (
                        <div className="space-y-1">
                          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                            {t(lang, 'detailGameStore')}
                          </span>
                          <a
                            href={item.storeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white text-xs font-bold shadow-glow transition-all"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>
                              {t(lang, 'openStorePageBtn')}
                              {item.platform ? ` (${item.platform})` : ''}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {item.category === 'book' && authorDisplay && (
                    <div className="space-y-1">
                      <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                        {t(lang, 'detailAuthor')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onFilterByPerson(authorDisplay);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-xs font-semibold transition-colors"
                      >
                        <Feather className="w-3.5 h-3.5 text-amber-400" />
                        <span>{authorDisplay}</span>
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                    <MousePointerClick className="w-3 h-3 text-indigo-400" />
                    <span>{t(lang, 'clickTagHint')}</span>
                  </p>
                </div>
              )}

              {/* Synopsis & Personal Notes */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{t(lang, 'descriptionHeader')}</span>
                  </h4>
                  <p className="text-sm text-slate-200 leading-relaxed bg-vault-900/60 p-4 rounded-2xl border border-white/5 whitespace-pre-line">
                    {item.description || '—'}
                  </p>
                </div>

                {item.notes.trim() && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <MessageSquareHeart className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t(lang, 'notesHeader')}</span>
                    </h4>
                    <p className="text-sm text-slate-200 leading-relaxed bg-amber-500/5 p-4 rounded-2xl border border-amber-500/20 whitespace-pre-line">
                      {item.notes}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* YouTube Trailer / Video Section */}
          {item.category !== 'book' && (
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-rose-500" />
                  <span>{t(lang, 'trailerHeader')}</span>
                </h4>
                {item.trailerUrl && (
                  <a
                    href={item.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-colors"
                  >
                    <span>{t(lang, 'watchOnYoutube')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {ytId ? (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/10 shadow-lg">
                  <iframe
                    className="w-full h-full"
                    src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0`}
                    title={`${displayTitle} Trailer`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              ) : directVideo ? (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/10 shadow-lg">
                  <video
                    className="w-full h-full"
                    controls
                    preload="metadata"
                    src={item.trailerUrl}
                  />
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-vault-900/60 border border-white/5 text-center space-y-3">
                  <p className="text-xs text-slate-400">{t(lang, 'noTrailerMsg')}</p>
                  <a
                    href={item.trailerUrl || trailerFallbackSearch}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-xs font-semibold transition-colors"
                  >
                    <Youtube className="w-4 h-4 text-rose-400" />
                    <span>{t(lang, 'searchTrailerYoutube')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
