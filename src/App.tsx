import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CatalogView } from '@/components/catalog/CatalogView';
import { LeaderboardHeader } from '@/components/catalog/LeaderboardHeader';
import { ToastContainer } from '@/components/common/ToastContainer';
import { WinterSnow } from '@/components/common/WinterSnow';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { Header } from '@/components/layout/Header';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { StatsBar } from '@/components/layout/StatsBar';
import { DataModal } from '@/components/modals/DataModal';
import { DetailModal } from '@/components/modals/DetailModal';
import { MediaFormModal } from '@/components/modals/MediaFormModal';
import { TonightPickerModal } from '@/components/modals/TonightPickerModal';
import { useLabelTranslations } from '@/hooks/useLabelTranslations';
import { useLibrary, type ProfileSeedMode } from '@/hooks/useLibrary';
import { useMediaFilters } from '@/hooks/useMediaFilters';
import { useToasts } from '@/hooks/useToasts';
import { t } from '@/i18n/translations';
import type { Language, MediaCategory, MediaItem } from '@/types/media';

const STORAGE_WINTER_MODE_KEY = 'omnivault_v2_winter_mode';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('omnivault_lang');
    return saved === 'en' ? 'en' : 'ru';
  });
  const [winterMode, setWinterMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_WINTER_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const { toasts, showToast, dismissToast } = useToasts();

  const handleStorageError = useCallback(() => {
    showToast(t(lang, 'toastStorageError'), 'rose');
  }, [lang, showToast]);

  const {
    items,
    lastModified,
    loading,
    error,
    hasLocalEdits,
    profiles,
    activeProfileId,
    activeProfile,
    switchProfile,
    createProfile,
    deleteProfile,
    saveItem,
    deleteItem,
    importJsonItems,
    importCsvItems,
    clearLibrary,
    resetToBaseLibrary,
    reloadBaseLibrary,
  } = useLibrary(handleStorageError);

  const labelTranslations = useLabelTranslations(items, lang);
  const filters = useMediaFilters(items, lang, {
    getGenreLabel: labelTranslations.getGenreLabel,
    getTagLabel: labelTranslations.getTagLabel,
  });

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    editItem: MediaItem | null;
  }>({ open: false, editItem: null });
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [tonightModalOpen, setTonightModalOpen] = useState(false);

  const selectedItem = useMemo(
    () => (selectedItemId ? items.find((i) => i.id === selectedItemId) ?? null : null),
    [items, selectedItemId],
  );

  const allKnownTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => item.tags.forEach((tg) => set.add(tg)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('omnivault_lang', lang);
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WINTER_MODE_KEY, winterMode ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }, [winterMode]);

  useEffect(() => {
    const hasOpenModal = Boolean(
      selectedItem || formModalState.open || dataModalOpen || tonightModalOpen,
    );
    document.body.style.overflow = hasOpenModal ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedItem, formModalState.open, dataModalOpen, tonightModalOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedItemId(null);
        setFormModalState({ open: false, editItem: null });
        setDataModalOpen(false);
        setTonightModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleLang = () => {
    setLang((prev) => (prev === 'ru' ? 'en' : 'ru'));
  };

  const handleSaveItem = (nextItem: MediaItem, isEdit: boolean) => {
    saveItem(nextItem, isEdit);
    setFormModalState({ open: false, editItem: null });
    showToast(t(lang, 'toastSaved'), 'emerald');
  };

  const handleDeleteItem = (id: string) => {
    deleteItem(id);
    setSelectedItemId(null);
    showToast(t(lang, 'toastDeleted'), 'rose');
  };

  const handleImportJson = (incoming: MediaItem[], mode: 'merge' | 'replace') => {
    importJsonItems(incoming, mode);
    showToast(`${t(lang, 'toastJsonImported')} (${incoming.length})`, 'emerald');
  };

  const handleImportCsv = (
    incoming: MediaItem[],
    replaceCategory: MediaCategory | null,
    detectedPrimaryCat: MediaCategory,
  ) => {
    importCsvItems(incoming, replaceCategory);
    filters.setCategory(detectedPrimaryCat);
    showToast(`${t(lang, 'toastCsvImported')} (${incoming.length})`, 'emerald');
  };

  const handleResetBase = async () => {
    await resetToBaseLibrary();
    showToast(t(lang, 'toastReset'), 'amber');
  };

  const handleClearLibrary = () => {
    clearLibrary();
    showToast(t(lang, 'toastCleared'), 'amber');
  };

  const handleSwitchProfile = async (profileId: string) => {
    setSelectedItemId(null);
    await switchProfile(profileId);
    const target = profiles.find((p) => p.id === profileId);
    showToast(
      target
        ? `${t(lang, 'toastProfileSwitched')}: ${target.name}`
        : t(lang, 'toastProfileSwitched'),
      'emerald',
    );
  };

  const handleCreateProfile = async (name: string, seedMode: ProfileSeedMode) => {
    setSelectedItemId(null);
    const created = await createProfile(name, seedMode);
    showToast(`${t(lang, 'toastProfileCreated')}: ${created.name}`, 'emerald');
  };

  const handleDeleteProfile = async (profileId: string) => {
    setSelectedItemId(null);
    await deleteProfile(profileId);
    showToast(t(lang, 'toastProfileDeleted'), 'amber');
  };

  const handleOpenAudit = () => {
    filters.setAuditMode(true);
    filters.setAuditIssueFilter('all');
    if (filters.activeCategory === 'leaderboard') {
      filters.setCategory('all');
    }
  };

  return (
    <div className="min-h-screen flex flex-col pb-20 lg:pb-10 overflow-x-clip">
      {winterMode && <WinterSnow />}

      <Header
        lang={lang}
        activeCategory={filters.activeCategory}
        categoryCounts={filters.categoryCounts}
        hasLocalEdits={hasLocalEdits}
        winterMode={winterMode}
        activeProfileName={activeProfile.name}
        onSelectCategory={filters.setCategory}
        onToggleLang={handleToggleLang}
        onToggleWinterMode={() => setWinterMode((prev) => !prev)}
        onOpenTonightModal={() => setTonightModalOpen(true)}
        onOpenDataModal={() => setDataModalOpen(true)}
        onOpenAddModal={() => setFormModalState({ open: true, editItem: null })}
      />

      <main className="flex-1 max-w-[1800px] w-full min-w-0 mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-5">
        {loading && (
          <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-300">
            {t(lang, 'loadingLibrary')}
          </div>
        )}

        {error && !loading && (
          <div className="glass-panel rounded-2xl p-6 border border-rose-500/40 bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display font-bold text-base text-rose-300">
                {t(lang, 'loadErrorTitle')}
              </h2>
              <p className="text-xs font-mono text-rose-200/80">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void reloadBaseLibrary()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t(lang, 'retryBtn')}</span>
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <StatsBar
              lang={lang}
              total={filters.scopedStats.total}
              completed={filters.scopedStats.completed}
              planned={filters.scopedStats.planned}
            />

            <FilterPanel
              lang={lang}
              contextCategory={filters.contextCategory}
              searchInput={filters.searchInput}
              status={filters.status}
              year={filters.year}
              subType={filters.subType}
              genre={filters.genre}
              tag={filters.tag}
              person={filters.person}
              sortField={filters.sortField}
              sortDirection={filters.sortDirection}
              auditMode={filters.auditMode}
              auditIssueFilter={filters.auditIssueFilter}
              auditSummary={filters.auditSummary}
              coreGenres={filters.coreGenres}
              rareGenres={filters.rareGenres}
              availableTags={filters.availableTags}
              getGenreLabel={labelTranslations.getGenreLabel}
              getTagLabel={labelTranslations.getTagLabel}
              hasActiveFilters={filters.hasActiveFilters}
              onSearchChange={filters.setSearchInput}
              onStatusChange={filters.setStatus}
              onYearChange={filters.setYear}
              onSubTypeChange={filters.setSubType}
              onGenreChange={filters.setGenre}
              onTagChange={filters.setTag}
              onClearPerson={() => filters.filterByPerson('')}
              onSortFieldChange={filters.setSortField}
              onToggleSortDirection={filters.toggleSortDirection}
              onToggleAuditMode={filters.toggleAuditMode}
              onAuditIssueFilterChange={filters.setAuditIssueFilter}
              onResetAll={filters.resetAllFilters}
            />

            {filters.activeCategory === 'leaderboard' && (
              <LeaderboardHeader
                lang={lang}
                scope={filters.leaderboardScope}
                onSelectScope={filters.setLeaderboardScope}
              />
            )}

            <CatalogView
              lang={lang}
              items={filters.filteredItems}
              totalLibraryCount={items.length}
              activeCategory={filters.activeCategory}
              viewMode={filters.viewMode}
              hasActiveFilters={filters.hasActiveFilters}
              auditMode={filters.auditMode}
              getGenreLabel={labelTranslations.getGenreLabel}
              getTagLabel={labelTranslations.getTagLabel}
              onChangeViewMode={filters.setViewMode}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onResetFilters={filters.resetAllFilters}
            />
          </>
        )}
      </main>

      <MobileBottomNav
        lang={lang}
        activeCategory={filters.activeCategory}
        onSelectCategory={filters.setCategory}
      />

      {selectedItem && (
        <DetailModal
          item={selectedItem}
          lang={lang}
          getGenreLabel={labelTranslations.getGenreLabel}
          getTagLabel={labelTranslations.getTagLabel}
          onClose={() => setSelectedItemId(null)}
          onEdit={(item) => {
            setSelectedItemId(null);
            setFormModalState({ open: true, editItem: item });
          }}
          onDelete={handleDeleteItem}
          onFilterByPerson={(name) => filters.filterByPerson(name)}
          onFilterByGenre={(genre) => filters.setGenre(genre)}
          onFilterByTag={(tg) => filters.setTag(tg)}
        />
      )}

      {formModalState.open && (
        <MediaFormModal
          lang={lang}
          editItem={formModalState.editItem}
          defaultCategory={filters.activeCategory}
          allKnownTags={allKnownTags}
          allItems={items}
          getGenreLabel={labelTranslations.getGenreLabel}
          getTagLabel={labelTranslations.getTagLabel}
          onClose={() => setFormModalState({ open: false, editItem: null })}
          onSave={handleSaveItem}
        />
      )}

      {dataModalOpen && (
        <DataModal
          lang={lang}
          items={items}
          lastModified={lastModified}
          hasLocalEdits={hasLocalEdits}
          profiles={profiles}
          activeProfileId={activeProfileId}
          auditSummary={filters.auditSummary}
          autoTranslateLabels={labelTranslations.autoTranslateEnabled}
          onToggleAutoTranslateLabels={labelTranslations.setAutoTranslateEnabled}
          onClearTranslationCache={labelTranslations.clearTranslationCache}
          onClose={() => setDataModalOpen(false)}
          onSwitchProfile={handleSwitchProfile}
          onCreateProfile={handleCreateProfile}
          onDeleteProfile={handleDeleteProfile}
          onOpenAudit={handleOpenAudit}
          onImportJson={handleImportJson}
          onImportCsv={handleImportCsv}
          onResetBase={handleResetBase}
          onClearLibrary={handleClearLibrary}
          onErrorToast={(msg) => showToast(msg, 'rose')}
          onExportToast={() => showToast(t(lang, 'toastJsonExported'), 'emerald')}
        />
      )}

      {tonightModalOpen && (
        <TonightPickerModal
          lang={lang}
          items={items}
          onClose={() => setTonightModalOpen(false)}
          onPickItem={(item) => setSelectedItemId(item.id)}
          onApplyToCatalog={({ category, subType }) => {
            filters.setCategory(category);
            filters.setStatus('Planned');
            filters.setSubType(subType);
          }}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
