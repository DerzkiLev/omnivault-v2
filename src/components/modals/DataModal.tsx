import { useState, type ChangeEvent } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { t } from '@/i18n/translations';
import type { Language, MediaCategory, MediaItem } from '@/types/media';
import { parseCsvToMediaItems, type CsvImportMode } from '@/utils/csvImport';
import {
  getStoredRawgKey,
  getStoredTmdbKey,
  setStoredRawgKey,
  setStoredTmdbKey,
} from '@/utils/enricher';
import { downloadLibraryJson, readUploadedTextFile } from '@/utils/fileIO';
import { buildLibraryPayload, parseLibraryPayload } from '@/utils/normalizeLibrary';

interface DataModalProps {
  lang: Language;
  items: MediaItem[];
  lastModified: number;
  hasLocalEdits: boolean;
  autoTranslateLabels: boolean;
  onToggleAutoTranslateLabels: (enabled: boolean) => void;
  onClearTranslationCache: () => void;
  onClose: () => void;
  onImportJson: (incoming: MediaItem[], mode: 'merge' | 'replace') => void;
  onImportCsv: (
    incoming: MediaItem[],
    replaceCategory: MediaCategory | null,
    detectedPrimaryCat: MediaCategory,
  ) => void;
  onResetBase: () => Promise<void>;
  onClearLibrary: () => void;
  onErrorToast: (msg: string) => void;
  onExportToast: () => void;
}

export function DataModal({
  lang,
  items,
  lastModified,
  hasLocalEdits,
  autoTranslateLabels,
  onToggleAutoTranslateLabels,
  onClearTranslationCache,
  onClose,
  onImportJson,
  onImportCsv,
  onResetBase,
  onClearLibrary,
  onErrorToast,
  onExportToast,
}: DataModalProps) {
  const [jsonMode, setJsonMode] = useState<'merge' | 'replace'>('merge');
  const [csvMode, setCsvMode] = useState<CsvImportMode>('auto');
  const [csvReplaceCat, setCsvReplaceCat] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [tmdbKey, setTmdbKey] = useState(() => getStoredTmdbKey());
  const [rawgKey, setRawgKey] = useState(() => getStoredRawgKey());
  const [showTmdbKey, setShowTmdbKey] = useState(false);
  const [showRawgKey, setShowRawgKey] = useState(false);

  const handleExportJson = () => {
    const payload = buildLibraryPayload(items, lastModified);
    downloadLibraryJson(payload, 'library.json');
    onExportToast();
  };

  const handleJsonFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await readUploadedTextFile(file);
      const raw: unknown = JSON.parse(text);
      const parsed = parseLibraryPayload(raw);
      if (!parsed || parsed.items.length === 0) {
        onErrorToast(t(lang, 'toastInvalidFile'));
        return;
      }
      onImportJson(parsed.items, jsonMode);
      onClose();
    } catch {
      onErrorToast(t(lang, 'toastInvalidFile'));
    }
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await readUploadedTextFile(file);
      const imported = parseCsvToMediaItems(text, file.name, csvMode);
      if (imported.length === 0) {
        onErrorToast(t(lang, 'toastInvalidFile'));
        return;
      }

      const catCounts: Record<MediaCategory, number> = {
        movie: 0,
        series: 0,
        anime: 0,
        game: 0,
        book: 0,
      };
      imported.forEach((item) => {
        catCounts[item.category] += 1;
      });
      const primaryCat = (Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
        'movie') as MediaCategory;

      onImportCsv(imported, csvReplaceCat ? primaryCat : null, primaryCat);
      onClose();
    } catch {
      onErrorToast(t(lang, 'toastInvalidFile'));
    }
  };

  const csvCategories: Array<{ id: CsvImportMode; label: string }> = [
    { id: 'auto', label: t(lang, 'csvModeAuto') },
    { id: 'movie', label: t(lang, 'catMovieShort') },
    { id: 'series', label: t(lang, 'catSeriesShort') },
    { id: 'anime', label: t(lang, 'catAnimeShort') },
    { id: 'game', label: t(lang, 'catGameShort') },
    { id: 'book', label: t(lang, 'catBookShort') },
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/80 backdrop-blur-md"
    >
      <div className="glass-modal w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-white/15">
        {/* Header */}
        <div className="px-6 py-4 bg-vault-900/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {t(lang, 'dataModalTitle')}
              </h3>
              <p className="text-xs text-slate-400">{t(lang, 'dataModalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Status Indicator */}
          <div
            className={`px-4 py-3 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
              hasLocalEdits
                ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
            }`}
          >
            <span>{hasLocalEdits ? t(lang, 'localEditsActive') : t(lang, 'usingBaseFile')}</span>
            <span className="font-mono font-bold shrink-0">{items.length}</span>
          </div>

          {/* 1. JSON Backup & Import */}
          <div className="p-5 rounded-2xl bg-vault-900/80 border border-white/10 space-y-3.5">
            <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>{t(lang, 'jsonSectionTitle')}</span>
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t(lang, 'jsonSectionDesc')}</p>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">{t(lang, 'importModeLabel')}</span>
              <button
                type="button"
                onClick={() => setJsonMode('merge')}
                className={`px-3 py-1 rounded-lg border font-semibold transition-colors ${
                  jsonMode === 'merge'
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : 'bg-vault-950 text-slate-300 border-white/10'
                }`}
              >
                {t(lang, 'importModeMerge')}
              </button>
              <button
                type="button"
                onClick={() => setJsonMode('replace')}
                className={`px-3 py-1 rounded-lg border font-semibold transition-colors ${
                  jsonMode === 'replace'
                    ? 'bg-rose-600 text-white border-rose-400'
                    : 'bg-vault-950 text-slate-300 border-white/10'
                }`}
              >
                {t(lang, 'importModeReplace')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handleExportJson}
                className="py-2.5 px-4 rounded-xl bg-vault-800 hover:bg-vault-700 border border-white/10 text-slate-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                <span>{t(lang, 'exportJsonBtn')}</span>
              </button>

              <label className="py-2.5 px-4 rounded-xl bg-vault-800 hover:bg-vault-700 border border-white/10 text-slate-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-amber-400" />
                <span>{t(lang, 'importJsonBtn')}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => void handleJsonFileChange(e)}
                />
              </label>
            </div>
          </div>

          {/* 2. CSV Importer */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-900/25 via-vault-900 to-indigo-900/20 border border-emerald-500/35 space-y-3.5">
            <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{t(lang, 'csvSectionTitle')}</span>
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">{t(lang, 'csvSectionDesc')}</p>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-300">
                {t(lang, 'csvCategoryModeLabel')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {csvCategories.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCsvMode(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                      csvMode === opt.id
                        ? 'bg-indigo-600 text-white border-indigo-400'
                        : 'bg-vault-950 text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={csvReplaceCat}
                onChange={(e) => setCsvReplaceCat(e.target.checked)}
                className="rounded border-white/20 bg-vault-950 text-emerald-500 focus:ring-0"
              />
              <span>{t(lang, 'csvReplaceToggle')}</span>
            </label>

            <label className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all">
              <Upload className="w-4 h-4" />
              <span>{t(lang, 'importCsvBtn')}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => void handleCsvFileChange(e)}
              />
            </label>
          </div>

          {/* 3. Optional API Keys for Auto-Enrich */}
          <div className="p-5 rounded-2xl bg-vault-900/80 border border-white/10 space-y-3.5">
            <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>{t(lang, 'apiKeysSectionTitle')}</span>
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">{t(lang, 'apiKeysSectionDesc')}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  {t(lang, 'tmdbKeyLabel')}
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showTmdbKey ? 'text' : 'password'}
                    value={tmdbKey}
                    onChange={(e) => {
                      setTmdbKey(e.target.value);
                      setStoredTmdbKey(e.target.value);
                    }}
                    placeholder="TMDB API Key / v4 Token"
                    autoComplete="off"
                    className="w-full pl-3 pr-16 py-2 bg-vault-950 border border-white/10 focus:border-amber-500 rounded-xl text-xs text-white font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTmdbKey((prev) => !prev)}
                    className="absolute right-1.5 px-2 py-1 rounded-lg bg-vault-800 hover:bg-vault-700 text-[10px] font-mono text-slate-300"
                  >
                    {showTmdbKey ? t(lang, 'hideKeyBtn') : t(lang, 'showKeyBtn')}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  {t(lang, 'rawgKeyLabel')}
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showRawgKey ? 'text' : 'password'}
                    value={rawgKey}
                    onChange={(e) => {
                      setRawgKey(e.target.value);
                      setStoredRawgKey(e.target.value);
                    }}
                    placeholder="RAWG API Key"
                    autoComplete="off"
                    className="w-full pl-3 pr-16 py-2 bg-vault-950 border border-white/10 focus:border-cyan-500 rounded-xl text-xs text-white font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRawgKey((prev) => !prev)}
                    className="absolute right-1.5 px-2 py-1 rounded-lg bg-vault-800 hover:bg-vault-700 text-[10px] font-mono text-slate-300"
                  >
                    {showRawgKey ? t(lang, 'hideKeyBtn') : t(lang, 'showKeyBtn')}
                  </button>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoTranslateLabels}
                  onChange={(e) => onToggleAutoTranslateLabels(e.target.checked)}
                  className="rounded border-white/20 bg-vault-950 text-indigo-500 focus:ring-0"
                />
                <span>{t(lang, 'autoTranslateTagsLabel')}</span>
              </label>
              <button
                type="button"
                onClick={onClearTranslationCache}
                className="px-2.5 py-1 rounded-lg bg-vault-800 hover:bg-vault-700 text-[11px] text-slate-300 hover:text-white border border-white/10 transition-colors shrink-0"
              >
                {t(lang, 'clearTranslationCacheBtn')}
              </button>
            </div>
          </div>

          {/* 4. Reset Local Edits & Clear Library */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{t(lang, 'resetBasePrompt')}</span>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-vault-800 text-slate-300 text-xs"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetBase();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                  >
                    {t(lang, 'confirmResetBtn')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    setConfirmReset(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-medium transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t(lang, 'resetBaseBtn')}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{t(lang, 'clearLibraryPrompt')}</span>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-1.5 rounded-lg bg-vault-800 text-slate-300 text-xs"
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearLibrary();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    {t(lang, 'confirmClearBtn')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    setConfirmClear(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'clearLibraryBtn')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
