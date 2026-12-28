import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  ChevronDown,
  Clapperboard,
  Clock,
  ExternalLink,
  FileText,
  Film,
  Gamepad2,
  Hash,
  Languages,
  Layers,
  ListVideo,
  Loader2,
  MessageSquareHeart,
  Plus,
  Search,
  Sparkles,
  Star,
  Tv,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { PosterImage } from '@/components/common/PosterImage';
import {
  AUTHORITY_SOURCES_BY_CAT,
  CATEGORY_GENRES,
  GAME_PLATFORMS,
  MEDIA_STATUSES,
} from '@/config/mediaConfig';
import { t, translateStatus } from '@/i18n/translations';
import {
  canonicalizeGenre,
  matchesBilingualLabel,
  normalizeTaxonomyKey,
} from '@/utils/genreUtils';
import type {
  ActiveTab,
  Language,
  MediaCategory,
  MediaItem,
  MediaStatus,
  MediaSubType,
} from '@/types/media';
import { detectGamePlatform, extractSteamAppId, getSteamCoverUrl } from '@/utils/mediaHelpers';
import {
  resolveEnrichCandidate,
  searchEnrichCandidates,
  type EnrichCandidate,
  type EnrichedFields,
} from '@/utils/enricher';

interface MediaFormModalProps {
  lang: Language;
  editItem: MediaItem | null;
  defaultCategory: ActiveTab;
  allKnownTags: string[];
  allItems: MediaItem[];
  getGenreLabel: (genre: string) => string;
  getTagLabel: (tag: string) => string;
  onClose: () => void;
  onSave: (item: MediaItem, isEdit: boolean) => void;
}

const HUNDRED_POINT_SOURCES = new Set(['Metacritic', 'Steam', 'OpenCritic']);

const CATEGORY_BUTTONS: Array<{
  id: MediaCategory;
  labelKey: 'catMovieShort' | 'catSeriesShort' | 'catAnimeShort' | 'catGameShort' | 'catBookShort';
  Icon: typeof Film;
}> = [
  { id: 'movie', labelKey: 'catMovieShort', Icon: Film },
  { id: 'series', labelKey: 'catSeriesShort', Icon: Tv },
  { id: 'anime', labelKey: 'catAnimeShort', Icon: Sparkles },
  { id: 'game', labelKey: 'catGameShort', Icon: Gamepad2 },
  { id: 'book', labelKey: 'catBookShort', Icon: BookOpen },
];

export function MediaFormModal({
  lang,
  editItem,
  defaultCategory,
  allKnownTags,
  allItems,
  getGenreLabel,
  getTagLabel,
  onClose,
  onSave,
}: MediaFormModalProps) {
  const initialCategory: MediaCategory =
    editItem?.category ??
    (defaultCategory !== 'all' && defaultCategory !== 'leaderboard' ? defaultCategory : 'movie');

  const [category, setCategory] = useState<MediaCategory>(initialCategory);
  const [subType, setSubType] = useState<MediaSubType>(editItem?.subType ?? 'live');
  const [title, setTitle] = useState(editItem?.title ?? '');
  const [titleRu, setTitleRu] = useState(editItem?.titleRu ?? '');
  const [titleRomaji, setTitleRomaji] = useState(editItem?.titleRomaji ?? '');
  const [year, setYear] = useState<string>(
    editItem?.year ? String(editItem.year) : '',
  );
  const [status, setStatus] = useState<MediaStatus | ''>(editItem?.status ?? '');
  const [statusError, setStatusError] = useState(false);
  const statusSelectRef = useRef<HTMLSelectElement>(null);
  const [duration, setDuration] = useState<string>(
    editItem?.duration ? String(editItem.duration) : '',
  );
  const [seasons, setSeasons] = useState<string>(editItem?.seasons ? String(editItem.seasons) : '');
  const [episodes, setEpisodes] = useState<string>(
    editItem?.episodes ? String(editItem.episodes) : '',
  );

  const [director, setDirector] = useState(editItem?.director ?? '');
  const [directorRu, setDirectorRu] = useState(editItem?.directorRu ?? '');
  const [actorsText, setActorsText] = useState((editItem?.actors ?? []).join(', '));
  const [studio, setStudio] = useState(editItem?.studio ?? '');
  const [platform, setPlatform] = useState(editItem?.platform || 'Steam');
  const [storeUrl, setStoreUrl] = useState(editItem?.storeUrl ?? '');
  const [author, setAuthor] = useState(editItem?.author ?? '');
  const [authorRu, setAuthorRu] = useState(editItem?.authorRu ?? '');

  const [myRating, setMyRating] = useState<number>(editItem?.myRating ?? 0);
  const [authoritySource, setAuthoritySource] = useState<string>(
    editItem?.authoritySource || AUTHORITY_SOURCES_BY_CAT[initialCategory][0],
  );
  const [authorityRating, setAuthorityRating] = useState<number>(
    editItem?.authorityRating ?? 0,
  );

  const [enriching, setEnriching] = useState(false);
  const [candidates, setCandidates] = useState<EnrichCandidate[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [enrichNotice, setEnrichNotice] = useState<{
    tone: 'emerald' | 'amber' | 'rose';
    text: string;
  } | null>(null);

  const [selectedGenres, setSelectedGenres] = useState<string[]>(editItem?.genres ?? []);
  const [customGenreInput, setCustomGenreInput] = useState('');
  const [genreSearch, setGenreSearch] = useState('');
  const [showRareGenres, setShowRareGenres] = useState(false);
  const [tags, setTags] = useState<string[]>(editItem?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [extraOpen, setExtraOpen] = useState(false);

  const [poster, setPoster] = useState(editItem?.poster ?? '');
  const [trailerUrl, setTrailerUrl] = useState(editItem?.trailerUrl ?? '');
  const [description, setDescription] = useState(editItem?.description ?? '');
  const [notes, setNotes] = useState(editItem?.notes ?? '');

  const { coreCategoryGenres, rareCategoryGenres } = useMemo(() => {
    const coreKeys = new Set<string>();
    const coreList: string[] = [];
    for (const g of CATEGORY_GENRES[category]) {
      const k = normalizeTaxonomyKey(g);
      if (k && !coreKeys.has(k)) {
        coreKeys.add(k);
        coreList.push(g);
      }
    }

    const extraFreq = new Map<string, { label: string; count: number }>();
    for (const item of allItems) {
      if (item.category !== category) continue;
      for (const g of item.genres) {
        const k = normalizeTaxonomyKey(g);
        if (!k || coreKeys.has(k)) continue;
        const existing = extraFreq.get(k);
        if (existing) existing.count += 1;
        else extraFreq.set(k, { label: g, count: 1 });
      }
    }
    for (const g of selectedGenres) {
      const k = normalizeTaxonomyKey(g);
      if (!k || coreKeys.has(k) || extraFreq.has(k)) continue;
      extraFreq.set(k, { label: g, count: 0 });
    }

    const rareList = Array.from(extraFreq.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .map((entry) => entry.label);

    return { coreCategoryGenres: coreList, rareCategoryGenres: rareList };
  }, [category, allItems, selectedGenres]);

  const hasSelectedRareGenre = useMemo(
    () =>
      rareCategoryGenres.some((rg) => {
        const rk = normalizeTaxonomyKey(rg);
        return selectedGenres.some((sg) => normalizeTaxonomyKey(sg) === rk);
      }),
    [rareCategoryGenres, selectedGenres],
  );

  const visibleFormGenres = useMemo(() => {
    const q = genreSearch.trim();
    if (q) {
      return [...coreCategoryGenres, ...rareCategoryGenres].filter((g) =>
        matchesBilingualLabel(g, getGenreLabel(g), q),
      );
    }
    if (showRareGenres || hasSelectedRareGenre) {
      return [...coreCategoryGenres, ...rareCategoryGenres];
    }
    return coreCategoryGenres;
  }, [
    coreCategoryGenres,
    rareCategoryGenres,
    genreSearch,
    showRareGenres,
    hasSelectedRareGenre,
    getGenreLabel,
  ]);

  const is100Scale = HUNDRED_POINT_SOURCES.has(authoritySource) || authorityRating > 10;

  const handleCategoryChange = (nextCat: MediaCategory) => {
    setCategory(nextCat);
    setCandidates([]);
    setEnrichNotice(null);
    const sources = AUTHORITY_SOURCES_BY_CAT[nextCat];
    if (!sources.includes(authoritySource)) {
      const nextSource = sources[0];
      setAuthoritySource(nextSource);
      if (HUNDRED_POINT_SOURCES.has(nextSource) && authorityRating > 0 && authorityRating <= 10) {
        setAuthorityRating(Math.round(authorityRating * 10));
      } else if (!HUNDRED_POINT_SOURCES.has(nextSource) && authorityRating > 10) {
        setAuthorityRating(Number((authorityRating / 10).toFixed(1)));
      }
    }
  };

  const handleAuthoritySourceChange = (nextSource: string) => {
    setAuthoritySource(nextSource);
    if (HUNDRED_POINT_SOURCES.has(nextSource) && authorityRating > 0 && authorityRating <= 10) {
      setAuthorityRating(Math.round(authorityRating * 10));
    } else if (!HUNDRED_POINT_SOURCES.has(nextSource) && authorityRating > 10) {
      setAuthorityRating(Number((authorityRating / 10).toFixed(1)));
    }
  };

  const handleStoreUrlChange = (url: string) => {
    setStoreUrl(url);
    const trimmed = url.trim();
    if (!trimmed) return;
    setPlatform(detectGamePlatform(trimmed));
    const appId = extractSteamAppId(trimmed);
    if (appId && (!poster.trim() || poster.includes('media.rawg.io'))) {
      setPoster(getSteamCoverUrl(appId));
    }
  };

  const toggleGenre = (genre: string) => {
    const targetKey = normalizeTaxonomyKey(genre);
    setSelectedGenres((prev) => {
      const exists = prev.some((g) => normalizeTaxonomyKey(g) === targetKey);
      return exists
        ? prev.filter((g) => normalizeTaxonomyKey(g) !== targetKey)
        : [...prev, genre];
    });
  };

  const addCustomGenre = () => {
    const canonical = canonicalizeGenre(customGenreInput);
    if (!canonical) {
      setCustomGenreInput('');
      return;
    }
    const targetKey = normalizeTaxonomyKey(canonical);
    setSelectedGenres((prev) =>
      prev.some((g) => normalizeTaxonomyKey(g) === targetKey) ? prev : [...prev, canonical],
    );
    setCustomGenreInput('');
  };

  const addTag = (rawTag: string) => {
    const clean = rawTag.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const targetKey = normalizeTaxonomyKey(clean);
    setTags((prev) =>
      prev.some((item) => normalizeTaxonomyKey(item) === targetKey) ? prev : [...prev, clean],
    );
    setTagInput('');
  };

  const removeTag = (tg: string) => {
    setTags((prev) => prev.filter((tItem) => tItem !== tg));
  };

  const applyEnrichedFields = (
    source: string,
    d: EnrichedFields,
    noteCode?: 'steam_only',
  ) => {
    let filledCount = 0;
    let filledAutoRuField = false;

    if (d.title && d.title.trim() && d.title.trim() !== title.trim()) {
      setTitle(d.title.trim());
      filledCount += 1;
    }

    if (!titleRu.trim() && d.titleRu) {
      setTitleRu(d.titleRu.trim());
      filledCount += 1;
      if (d.titleRuAutoTranslated) filledAutoRuField = true;
    } else if (
      d.titleRu &&
      !d.titleRuAutoTranslated &&
      d.titleRu.trim() !== titleRu.trim()
    ) {
      setTitleRu(d.titleRu.trim());
      filledCount += 1;
    }
    if (category === 'anime' && !titleRomaji.trim() && d.titleRomaji) {
      setTitleRomaji(d.titleRomaji);
      filledCount += 1;
    }
    if (!year.trim() && d.year) {
      setYear(String(d.year));
      filledCount += 1;
    }
    if (category === 'movie' && !duration.trim() && d.duration) {
      setDuration(String(d.duration));
      filledCount += 1;
    }
    if ((category === 'series' || category === 'anime') && !seasons.trim() && d.seasons) {
      setSeasons(String(d.seasons));
      filledCount += 1;
    }
    if ((category === 'series' || category === 'anime') && !episodes.trim() && d.episodes) {
      setEpisodes(String(d.episodes));
      filledCount += 1;
    }
    if (!editItem && subType === 'live' && d.subType === 'animated') {
      setSubType('animated');
      filledCount += 1;
    }
    if (
      (category === 'movie' || category === 'series' || category === 'anime') &&
      !director.trim() &&
      d.director
    ) {
      setDirector(d.director);
      filledCount += 1;
    }
    if (
      (category === 'movie' || category === 'series' || category === 'anime') &&
      !directorRu.trim() &&
      d.directorRu
    ) {
      setDirectorRu(d.directorRu);
      filledCount += 1;
      if (d.autoTranslatedRu) filledAutoRuField = true;
    }
    if (
      (category === 'movie' || category === 'series' || category === 'anime') &&
      !actorsText.trim() &&
      d.actors &&
      d.actors.length > 0
    ) {
      setActorsText(d.actors.join(', '));
      filledCount += 1;
    }
    if ((category === 'game' || category === 'anime') && !studio.trim() && d.studio) {
      setStudio(d.studio);
      filledCount += 1;
    }
    if (category === 'game' && d.platform && platform !== d.platform) {
      setPlatform(d.platform);
    }
    if (category === 'game' && !storeUrl.trim() && d.storeUrl) {
      setStoreUrl(d.storeUrl);
      filledCount += 1;
    }
    if ((category === 'book' || category === 'anime') && !author.trim() && d.author) {
      setAuthor(d.author);
      filledCount += 1;
    }
    if ((category === 'book' || category === 'anime') && !authorRu.trim() && d.authorRu) {
      setAuthorRu(d.authorRu);
      filledCount += 1;
      if (d.autoTranslatedRu) filledAutoRuField = true;
    }
    let appliedHorizontalPoster = false;
    if (d.poster) {
      if (!poster.trim()) {
        setPoster(d.poster);
        filledCount += 1;
        if (d.posterIsHorizontal && !d.posterIsSteam) {
          appliedHorizontalPoster = true;
        }
      } else if (
        category === 'game' &&
        d.posterIsSteam &&
        poster.includes('media.rawg.io')
      ) {
        setPoster(d.poster);
        filledCount += 1;
      }
    }
    if (!trailerUrl.trim() && d.trailerUrl) {
      setTrailerUrl(d.trailerUrl);
      filledCount += 1;
    }
    if (!description.trim() && d.description) {
      setDescription(d.description);
      filledCount += 1;
    }
    if (selectedGenres.length === 0 && d.genres && d.genres.length > 0) {
      setSelectedGenres(d.genres);
      filledCount += 1;
    }
    if (authorityRating === 0 && d.authorityRating && d.authorityRating > 0) {
      setAuthorityRating(d.authorityRating);
      if (d.authoritySource) setAuthoritySource(d.authoritySource);
      filledCount += 1;
    }

    if (noteCode === 'steam_only') {
      setEnrichNotice({ tone: 'amber', text: t(lang, 'enrichSteamCoverOnly') });
    } else if (filledCount === 0) {
      setEnrichNotice({
        tone: 'amber',
        text: `${source}: ${t(lang, 'enrichNothingToFill')}`,
      });
    } else {
      const autoNote = filledAutoRuField
        ? ` • ${t(lang, 'enrichAutoTranslatedNote')}`
        : '';
      if (appliedHorizontalPoster) {
        setEnrichNotice({
          tone: 'amber',
          text: `${source}: ${t(lang, 'enrichSuccessFilled')} (${filledCount})${autoNote} — ${t(lang, 'enrichHorizontalArtWarning')}`,
        });
      } else {
        setEnrichNotice({
          tone: 'emerald',
          text: `${source}: ${t(lang, 'enrichSuccessFilled')} (${filledCount})${autoNote}`,
        });
      }
    }
  };

  const handleSelectCandidate = async (candidate: EnrichCandidate) => {
    setResolvingId(candidate.id);
    setEnrichNotice(null);
    try {
      const resolved = await resolveEnrichCandidate(candidate, {
        category,
        needTitleRu: true,
        allowAutoTranslateTitleRu: !titleRu.trim(),
        needCreatorRu:
          category === 'book'
            ? !authorRu.trim()
            : category === 'movie' || category === 'series'
              ? !directorRu.trim()
              : false,
      });
      if (!resolved.ok) {
        setEnrichNotice({
          tone: 'rose',
          text: resolved.detail
            ? `${t(lang, 'enrichNetworkError')} (${resolved.detail})`
            : t(lang, 'enrichNetworkError'),
        });
        return;
      }
      applyEnrichedFields(resolved.source, resolved.data, resolved.noteCode);
      setCandidates([]);
    } finally {
      setResolvingId(null);
    }
  };

  const handleEnrich = async () => {
    const cleanTitle = title.trim();
    const cleanStoreUrl = storeUrl.trim();
    if (!cleanTitle && !(category === 'game' && cleanStoreUrl)) {
      setEnrichNotice({ tone: 'amber', text: t(lang, 'enrichEnterTitleFirst') });
      return;
    }

    setEnriching(true);
    setEnrichNotice(null);
    setCandidates([]);

    try {
      const parsedYear = parseInt(year, 10);
      const validYear = Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : null;
      const cleanAuthor = author.trim() || authorRu.trim();
      const cleanDirector = director.trim() || directorRu.trim();
      const cleanStudio = studio.trim();

      const res = await searchEnrichCandidates({
        category,
        title: cleanTitle,
        year: validYear,
        author: cleanAuthor || undefined,
        director: cleanDirector || undefined,
        studio: cleanStudio || undefined,
        storeUrl: cleanStoreUrl,
        lang,
      });

      if (!res.ok) {
        if (res.code === 'missing_key') {
          setEnrichNotice({
            tone: 'amber',
            text:
              res.provider === 'tmdb'
                ? t(lang, 'enrichMissingTmdbKey')
                : t(lang, 'enrichMissingRawgKey'),
          });
        } else if (res.code === 'invalid_key') {
          setEnrichNotice({ tone: 'rose', text: t(lang, 'enrichInvalidKey') });
        } else if (res.code === 'not_found') {
          setEnrichNotice({ tone: 'rose', text: t(lang, 'enrichNotFound') });
        } else {
          setEnrichNotice({
            tone: 'rose',
            text: res.detail
              ? `${t(lang, 'enrichNetworkError')} (${res.detail})`
              : t(lang, 'enrichNetworkError'),
          });
        }
        return;
      }

      const exactMatches = res.candidates.filter((c) => c.isExactMatch);
      const hasDisambiguator =
        Boolean(validYear) || (category === 'book' && Boolean(cleanAuthor));

      if (res.candidates.length === 1) {
        await handleSelectCandidate(res.candidates[0]);
      } else if (hasDisambiguator && exactMatches.length === 1) {
        await handleSelectCandidate(exactMatches[0]);
      } else {
        setCandidates(res.candidates);
      }
    } finally {
      setEnriching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    if (!status) {
      setStatusError(true);
      statusSelectRef.current?.focus();
      return;
    }

    const now = Date.now();
    const parsedYear = parseInt(year, 10);
    const actors = actorsText
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    let finalPoster = poster.trim();
    if (category === 'game' && !finalPoster && storeUrl.trim()) {
      const appId = extractSteamAppId(storeUrl.trim());
      if (appId) finalPoster = getSteamCoverUrl(appId);
    }

    const nextItem: MediaItem = {
      id: editItem?.id || `item-${now}`,
      updatedAt: now,
      title: cleanTitle,
      titleRu: titleRu.trim(),
      titleRomaji: category === 'anime' ? titleRomaji.trim() : '',
      category,
      subType,
      platform: category === 'game' ? platform : '',
      storeUrl: category === 'game' ? storeUrl.trim() : '',
      year: Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : null,
      duration: category === 'movie' ? parseInt(duration, 10) || null : null,
      seasons: category === 'series' || category === 'anime' ? parseInt(seasons, 10) || null : null,
      episodes:
        category === 'series' || category === 'anime' ? parseInt(episodes, 10) || null : null,
      genres: selectedGenres,
      tags,
      status,
      myRating: Number.isFinite(myRating) ? Math.min(10, Math.max(0, myRating)) : 0,
      authorityRating: Number.isFinite(authorityRating)
        ? Math.min(100, Math.max(0, authorityRating))
        : 0,
      authoritySource,
      director: category === 'movie' || category === 'series' || category === 'anime' ? director.trim() : '',
      directorRu:
        category === 'movie' || category === 'series' || category === 'anime'
          ? directorRu.trim()
          : '',
      actors:
        category === 'movie' || category === 'series' || category === 'anime' ? actors : [],
      actorsRu: editItem?.actorsRu ?? [],
      studio: category === 'game' || category === 'anime' ? studio.trim() : '',
      author: category === 'book' || category === 'anime' ? author.trim() : '',
      authorRu: category === 'book' || category === 'anime' ? authorRu.trim() : '',
      poster: finalPoster,
      trailerUrl: trailerUrl.trim(),
      description: description.trim(),
      notes: notes.trim(),
    };

    onSave(nextItem, Boolean(editItem));
  };

  const hasExtraContent =
    tags.length > 0 ||
    Boolean(description.trim()) ||
    Boolean(notes.trim()) ||
    (category !== 'book' && Boolean(trailerUrl.trim()));

  const suggestedTags = useMemo(() => {
    const q = tagInput.trim();
    if (!q) return [];
    const existingKeys = new Set(tags.map((tg) => normalizeTaxonomyKey(tg)));
    return allKnownTags
      .filter((tg) => {
        if (existingKeys.has(normalizeTaxonomyKey(tg))) return false;
        return matchesBilingualLabel(tg, getTagLabel(tg), q);
      })
      .slice(0, 6);
  }, [allKnownTags, tags, tagInput, getTagLabel]);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/80 backdrop-blur-md"
    >
      <div className="glass-modal w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-white/15">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-vault-900/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-lg text-white">
              {editItem ? t(lang, 'modalEditTitle') : t(lang, 'modalAddTitle')}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={enriching}
              onClick={() => void handleEnrich()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 disabled:opacity-60 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-colors"
            >
              {enriching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{enriching ? t(lang, 'enrichLoading') : t(lang, 'enrichBtn')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {enrichNotice && (
          <div
            className={`px-6 py-2.5 border-b text-xs font-medium flex items-center justify-between gap-3 shrink-0 ${
              enrichNotice.tone === 'emerald'
                ? 'bg-emerald-950/70 border-emerald-500/30 text-emerald-200'
                : enrichNotice.tone === 'amber'
                  ? 'bg-amber-950/60 border-amber-500/30 text-amber-200'
                  : 'bg-rose-950/70 border-rose-500/35 text-rose-200'
            }`}
          >
            <span>{enrichNotice.text}</span>
            <button
              type="button"
              onClick={() => setEnrichNotice(null)}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {candidates.length > 0 && (
          <div className="bg-vault-950/95 border-b border-indigo-500/30 px-5 py-3 space-y-2.5 max-h-72 overflow-y-auto shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-indigo-300">
                  {t(lang, 'enrichPickerTitle')} ({candidates.length})
                </p>
                <p className="text-[11px] text-slate-400">{t(lang, 'enrichPickerHint')}</p>
              </div>
              <button
                type="button"
                onClick={() => setCandidates([])}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
                aria-label="Close picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {candidates.map((cand) => {
                const isResolving = resolvingId === cand.id;
                return (
                  <button
                    key={cand.id}
                    type="button"
                    disabled={resolvingId !== null}
                    onClick={() => void handleSelectCandidate(cand)}
                    className="w-full text-left p-2 rounded-xl bg-vault-900/90 hover:bg-indigo-600/20 border border-white/10 hover:border-indigo-500/40 flex items-center gap-3 transition-all disabled:opacity-60"
                  >
                    <div className="w-10 h-14 rounded-lg overflow-hidden bg-vault-950 border border-white/10 shrink-0">
                      <PosterImage
                        src={cand.poster || ''}
                        alt={cand.title}
                        category={category}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                          {cand.title}
                        </span>
                        {cand.year && (
                          <span className="px-1.5 py-0.5 rounded bg-vault-800 text-[10px] font-mono text-slate-300">
                            {cand.year}
                          </span>
                        )}
                        {cand.rating && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
                            {cand.rating}
                          </span>
                        )}
                      </div>
                      {cand.subtitle && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {cand.subtitle}
                        </p>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-600/25 border border-indigo-500/40 text-indigo-200 text-[11px] font-semibold shrink-0 flex items-center gap-1">
                      {isResolving && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>
                        {isResolving ? t(lang, 'enrichResolving') : t(lang, 'enrichSelectBtn')}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Top Row: Live Poster Preview + Primary Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-4 flex flex-col items-center">
              <div className="w-40 sm:w-full aspect-[2/3] rounded-2xl overflow-hidden bg-vault-950 border border-white/10 shadow-lg relative">
                <PosterImage
                  src={poster}
                  alt={title || 'OmniWorld'}
                  category={category}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 inset-x-2 px-2 py-1 rounded-lg bg-black/75 backdrop-blur-sm text-[10px] text-center text-slate-300 font-mono">
                  {t(lang, 'livePosterPreview')}
                </div>
              </div>
            </div>

            <div className="sm:col-span-8 space-y-4">
              {/* Category Selector */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  {t(lang, 'fieldCategory')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {CATEGORY_BUTTONS.map(({ id, labelKey, Icon }) => {
                    const active = category === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleCategoryChange(id)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-400 shadow-glow'
                            : 'bg-vault-950 text-slate-400 border-white/10 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{t(lang, labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sub-Type Toggle */}
              {(category === 'movie' || category === 'series' || category === 'anime') && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    {t(lang, 'fieldSubType')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSubType('live')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                        subType === 'live'
                          ? 'bg-indigo-600/30 text-indigo-200 border-indigo-500/50'
                          : 'bg-vault-950 text-slate-400 border-white/10'
                      }`}
                    >
                      <Clapperboard className="w-3.5 h-3.5" />
                      <span>
                        {category === 'anime'
                          ? t(lang, 'subTypeAnimeSeries')
                          : t(lang, 'subTypeLive')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubType('animated')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                        subType === 'animated'
                          ? 'bg-purple-600/30 text-purple-200 border-purple-500/50'
                          : 'bg-vault-950 text-slate-400 border-white/10'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {category === 'anime'
                          ? t(lang, 'subTypeAnimeMovie')
                          : t(lang, 'subTypeAnimated')}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bilingual Titles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    {t(lang, 'fieldTitleEn')}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t(lang, 'placeholderTitleEn')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    {t(lang, 'fieldTitleRu')}
                  </label>
                  <input
                    type="text"
                    value={titleRu}
                    onChange={(e) => setTitleRu(e.target.value)}
                    placeholder={t(lang, 'placeholderTitleRu')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
              </div>

              {category === 'anime' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-purple-400" />
                    <span>{t(lang, 'fieldTitleRomaji')}</span>
                  </label>
                  <input
                    type="text"
                    value={titleRomaji}
                    onChange={(e) => setTitleRomaji(e.target.value)}
                    placeholder={t(lang, 'placeholderTitleRomaji')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-purple-500/30 focus:border-purple-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
              )}

              {/* Year & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    {t(lang, 'fieldYear')}
                  </label>
                  <input
                    type="number"
                    min={1800}
                    max={2035}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder={t(lang, 'placeholderYear')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    {t(lang, 'fieldStatus')}
                  </label>
                  <select
                    ref={statusSelectRef}
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as MediaStatus);
                      setStatusError(false);
                    }}
                    aria-invalid={statusError}
                    className={`w-full px-3.5 py-2 bg-vault-950 rounded-xl text-sm outline-none border transition-colors ${
                      statusError
                        ? 'border-rose-500 ring-2 ring-rose-500/20 text-slate-300'
                        : 'border-white/10 focus:border-indigo-500'
                    } ${status ? 'text-white' : 'text-slate-400'}`}
                  >
                    <option value="" disabled className="bg-vault-950 text-slate-400">
                      {t(lang, 'selectStatusPlaceholder')}
                    </option>
                    {MEDIA_STATUSES.map((st) => (
                      <option key={st} value={st} className="bg-vault-950 text-white">
                        {translateStatus(st, lang, category)}
                      </option>
                    ))}
                  </select>
                  {statusError && (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {t(lang, 'statusRequiredHint')}
                    </p>
                  )}
                </div>
              </div>

              {/* Movie Duration OR Series/Anime Seasons & Episodes */}
              {category === 'movie' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{t(lang, 'fieldDuration')}</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1200}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder={t(lang, 'placeholderDuration')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-indigo-500/30 focus:border-indigo-500 rounded-xl text-sm text-white font-mono outline-none"
                  />
                </div>
              )}

              {(category === 'series' || category === 'anime') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-purple-400" />
                      <span>{t(lang, 'fieldSeasons')}</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={seasons}
                      onChange={(e) => setSeasons(e.target.value)}
                      placeholder={t(lang, 'placeholderSeasons')}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-purple-500/30 focus:border-purple-500 rounded-xl text-sm text-white font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300 mb-1 flex items-center gap-1.5">
                      <ListVideo className="w-3.5 h-3.5 text-purple-400" />
                      <span>{t(lang, 'fieldEpisodes')}</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={episodes}
                      onChange={(e) => setEpisodes(e.target.value)}
                      placeholder={t(lang, 'placeholderEpisodes')}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-purple-500/30 focus:border-purple-500 rounded-xl text-sm text-white font-mono outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Category-Specific Creator & Cast Section */}
          <div className="p-4 rounded-2xl bg-vault-900/70 border border-white/5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Users className="w-4 h-4" />
              <span>
                {category === 'game'
                  ? t(lang, 'creatorSectionGame')
                  : category === 'book'
                    ? t(lang, 'creatorSectionBook')
                    : category === 'anime'
                      ? t(lang, 'creatorSectionAnime')
                      : t(lang, 'creatorSectionMovie')}
              </span>
            </div>

            {(category === 'movie' || category === 'series' || category === 'anime') && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {category === 'anime'
                        ? t(lang, 'fieldAnimeDirector')
                        : t(lang, 'fieldDirector')}
                    </label>
                    <input
                      type="text"
                      value={director}
                      onChange={(e) => setDirector(e.target.value)}
                      placeholder={t(lang, 'placeholderDirector')}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {t(lang, 'fieldDirectorRu')}
                    </label>
                    <input
                      type="text"
                      value={directorRu}
                      onChange={(e) => setDirectorRu(e.target.value)}
                      placeholder={t(lang, 'placeholderDirectorRu')}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                    />
                  </div>
                </div>

                {category === 'anime' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        {t(lang, 'detailStudio')}
                      </label>
                      <input
                        type="text"
                        value={studio}
                        onChange={(e) => setStudio(e.target.value)}
                        placeholder={t(lang, 'placeholderAnimeStudio')}
                        className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        {t(lang, 'fieldAuthor')}
                      </label>
                      <input
                        type="text"
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        placeholder={t(lang, 'placeholderAnimeAuthor')}
                        className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {category === 'anime' ? t(lang, 'fieldAnimeActors') : t(lang, 'fieldActors')}
                  </label>
                  <input
                    type="text"
                    value={actorsText}
                    onChange={(e) => setActorsText(e.target.value)}
                    placeholder={t(lang, 'placeholderActors')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}

            {category === 'game' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {t(lang, 'fieldStudio')}
                    </label>
                    <input
                      type="text"
                      value={studio}
                      onChange={(e) => setStudio(e.target.value)}
                      placeholder={t(lang, 'placeholderGameStudio')}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {t(lang, 'fieldGamePlatform')}
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full px-3.5 py-2 bg-vault-950 border border-emerald-500/30 focus:border-emerald-500 rounded-xl text-sm text-white outline-none"
                    >
                      {GAME_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-emerald-300 mb-1 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t(lang, 'fieldStoreUrl')}</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {t(lang, 'steamAutoDetectHint')}
                    </span>
                  </label>
                  <input
                    type="url"
                    value={storeUrl}
                    onChange={(e) => handleStoreUrlChange(e.target.value)}
                    placeholder="https://store.steampowered.com/app/1091500/Cyberpunk_2077/"
                    className="w-full px-3.5 py-2 bg-vault-950 border border-emerald-500/30 focus:border-emerald-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}

            {category === 'book' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {t(lang, 'fieldAuthor')}
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder={t(lang, 'placeholderAuthor')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {t(lang, 'fieldAuthorRu')}
                  </label>
                  <input
                    type="text"
                    value={authorRu}
                    onChange={(e) => setAuthorRu(e.target.value)}
                    placeholder={t(lang, 'placeholderAuthorRu')}
                    className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Dual Ratings Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-vault-900/70 border border-white/5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  <span>{t(lang, 'fieldMyRating')}</span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={myRating}
                  onChange={(e) => setMyRating(parseFloat(e.target.value) || 0)}
                  className="w-20 px-2.5 py-1 bg-vault-950 border border-amber-500/40 rounded-lg text-sm font-mono font-bold text-amber-300 text-center outline-none"
                />
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.1}
                value={myRating}
                onChange={(e) => setMyRating(parseFloat(e.target.value) || 0)}
                className="w-full rating-slider-my"
              />
              <p className="text-[11px] text-slate-400">{t(lang, 'ratingZeroHint')}</p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  <span>{t(lang, 'fieldAuthRating')}</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={authoritySource}
                    onChange={(e) => handleAuthoritySourceChange(e.target.value)}
                    className="px-2 py-1 bg-vault-950 border border-cyan-500/30 rounded-lg text-xs font-mono text-cyan-300 outline-none"
                  >
                    {AUTHORITY_SOURCES_BY_CAT[category].map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={is100Scale ? 1 : 0.1}
                    value={authorityRating}
                    onChange={(e) => setAuthorityRating(parseFloat(e.target.value) || 0)}
                    className="w-20 px-2 py-1 bg-vault-950 border border-cyan-500/40 rounded-lg text-sm font-mono font-bold text-cyan-300 text-center outline-none"
                  />
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={is100Scale ? 100 : 10}
                step={is100Scale ? 1 : 0.1}
                value={Math.min(is100Scale ? 100 : 10, authorityRating)}
                onChange={(e) => setAuthorityRating(parseFloat(e.target.value) || 0)}
                className="w-full rating-slider-auth"
              />
              <p className="text-[11px] text-slate-400">{t(lang, 'authScaleHint')}</p>
            </div>
          </div>

          {/* Genres Multi-Select */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t(lang, 'fieldGenres')}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customGenreInput}
                  onChange={(e) => setCustomGenreInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomGenre();
                    }
                  }}
                  placeholder={t(lang, 'customGenrePlaceholder')}
                  className="px-2.5 py-1 bg-vault-950 border border-white/10 rounded-lg text-xs text-white outline-none w-36 sm:w-44"
                />
                <button
                  type="button"
                  onClick={addCustomGenre}
                  className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 rounded-lg text-xs font-semibold transition-colors"
                >
                  {t(lang, 'addCustomGenreBtn')}
                </button>
              </div>
            </div>

            <div className="relative flex items-center w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={genreSearch}
                onChange={(e) => setGenreSearch(e.target.value)}
                placeholder={t(lang, 'searchGenresPlaceholder')}
                className="w-full pl-8 pr-7 py-1.5 bg-vault-950/80 border border-white/10 focus:border-indigo-500 rounded-lg text-xs text-white placeholder-slate-500 outline-none"
              />
              {genreSearch && (
                <button
                  type="button"
                  onClick={() => setGenreSearch('')}
                  className="absolute right-2 text-slate-400 hover:text-white"
                  aria-label="Clear genre search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-vault-950/80 border border-white/10 max-h-40 overflow-y-auto">
              {visibleFormGenres.length === 0 ? (
                <span className="text-xs text-slate-500">{t(lang, 'noMatchingGenres')}</span>
              ) : (
                visibleFormGenres.map((genre) => {
                  const gKey = normalizeTaxonomyKey(genre);
                  const selected = selectedGenres.some(
                    (sg) => normalizeTaxonomyKey(sg) === gKey,
                  );
                  const label = getGenreLabel(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => toggleGenre(genre)}
                      title={label !== genre ? genre : undefined}
                      className={`px-3 py-1 rounded-xl text-xs font-medium transition-all ${
                        selected
                          ? 'bg-indigo-600 text-white shadow-sm border border-indigo-400'
                          : 'bg-vault-900 text-slate-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })
              )}

              {!genreSearch.trim() && rareCategoryGenres.length > 0 && !hasSelectedRareGenre && (
                <button
                  type="button"
                  onClick={() => setShowRareGenres((prev) => !prev)}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-sans font-medium tracking-normal text-indigo-300 bg-vault-900 hover:bg-vault-800 border border-indigo-500/30 transition-colors"
                >
                  {showRareGenres
                    ? t(lang, 'hideRareBtn')
                    : `+${rareCategoryGenres.length} ${t(lang, 'rareGenresToggle')}`}
                </button>
              )}
            </div>
          </div>

          {/* Poster URL (kept visible for live cover preview) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
              {t(lang, 'fieldPosterUrl')}
            </label>
            <input
              type="text"
              value={poster}
              onChange={(e) => setPoster(e.target.value)}
              placeholder={t(lang, 'placeholderPosterUrl')}
              className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
            />
          </div>

          {/* Collapsible Additional Fields */}
          <div className="rounded-2xl bg-vault-900/60 border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setExtraOpen((prev) => !prev)}
              aria-expanded={extraOpen}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors"
            >
              <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  {t(lang, 'extraSectionTitle')}
                </span>
                {hasExtraContent && (
                  <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                )}
                <span className="text-[11px] text-slate-400 truncate">
                  {category === 'book'
                    ? t(lang, 'extraSectionHintBook')
                    : t(lang, 'extraSectionHint')}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                  extraOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {extraOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                {/* Personal Free-Form Tags */}
                <div className="p-3.5 rounded-xl bg-vault-950/60 border border-cyan-500/20 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{t(lang, 'fieldTags')}</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            addTag(tagInput);
                          }
                        }}
                        placeholder={t(lang, 'customTagPlaceholder')}
                        className="px-2.5 py-1 bg-vault-950 border border-cyan-500/30 rounded-lg text-xs text-white outline-none w-48 sm:w-56"
                      />
                      <button
                        type="button"
                        onClick={() => addTag(tagInput)}
                        className="px-2.5 py-1 bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{t(lang, 'addCustomGenreBtn')}</span>
                      </button>
                    </div>
                  </div>

                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((tg) => {
                        const display = getTagLabel(tg);
                        return (
                          <span
                            key={tg}
                            title={display !== tg ? tg : undefined}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-sans font-medium tracking-normal bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                          >
                            #{display}
                            <button
                              type="button"
                              onClick={() => removeTag(tg)}
                              className="hover:text-white ml-0.5"
                              aria-label={`Remove tag ${tg}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {suggestedTags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {suggestedTags.map((tg) => {
                        const display = getTagLabel(tg);
                        return (
                          <button
                            key={`suggest-${tg}`}
                            type="button"
                            title={display !== tg ? tg : undefined}
                            onClick={() => addTag(tg)}
                            className="px-2 py-0.5 rounded-full text-[11px] font-sans font-medium tracking-normal bg-vault-900 text-slate-300 hover:text-cyan-300 border border-white/10 transition-colors"
                          >
                            + #{display}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">{t(lang, 'tagsHint')}</p>
                </div>

                {/* YouTube Trailer URL (hidden for books) */}
                {category !== 'book' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      {t(lang, 'fieldTrailerUrl')}
                    </label>
                    <input
                      type="url"
                      value={trailerUrl}
                      onChange={(e) => setTrailerUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3.5 py-2 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none"
                    />
                  </div>
                )}

                {/* Description & Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{t(lang, 'fieldDescription')}</span>
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t(lang, 'placeholderDescription')}
                      className="w-full px-3.5 py-2.5 bg-vault-950 border border-white/10 focus:border-indigo-500 rounded-xl text-sm text-white outline-none resize-y"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1 flex items-center gap-1.5">
                      <MessageSquareHeart className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t(lang, 'fieldNotes')}</span>
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t(lang, 'placeholderNotes')}
                      className="w-full px-3.5 py-2.5 bg-vault-950 border border-amber-500/20 focus:border-amber-500 rounded-xl text-sm text-white outline-none resize-y"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-vault-800 hover:bg-vault-700 text-slate-300 text-sm font-medium transition-colors"
            >
              {t(lang, 'cancelBtn')}
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-semibold shadow-glow transition-all"
            >
              {t(lang, 'saveTitleBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
