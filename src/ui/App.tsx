import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_META } from '../storage/metaRepo';
import { objectUrlManager, photoService } from '../services/photoService';
import { statsService } from '../services/statsService';
import { themeService } from '../services/themeService';
import { walkService } from '../services/walkService';
import type {
  AggregateMeta,
  CategoryId,
  CategoryItem,
  PeriodStats,
  PhotoAsset,
  ThemeItem,
  WalkSession,
} from '../types/domain';
import { CustomCategoryModal } from './CustomCategoryModal';
import { CustomThemeModal } from './CustomThemeModal';
import { GalleryView } from './GalleryView';
import { HistoryView } from './HistoryView';
import { WalkActiveView } from './WalkActiveView';
import { WalkSetupView } from './WalkSetupView';
import { WalkSummaryModal } from './WalkSummaryModal';

type TabKey = 'walk' | 'history' | 'gallery';

const EMPTY_PERIOD_STATS: PeriodStats = {
  period: 'week',
  walkCount: 0,
  discoveryCount: 0,
  categoryBreakdown: [],
};

export function App() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('walk');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [themes, setThemes] = useState<ThemeItem[]>([]);
  const [setupCategory, setSetupCategory] = useState<CategoryId | 'all'>('all');
  const [isMultiTarget, setIsMultiTarget] = useState(false);
  const [selectedThemes, setSelectedThemes] = useState<ThemeItem[]>([]);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);

  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [themeModalCategory, setThemeModalCategory] = useState<CategoryItem | null>(null);
  const [editingTheme, setEditingTheme] = useState<ThemeItem | null>(null);

  const [activeWalk, setActiveWalk] = useState<WalkSession | null>(null);
  const [activeWalkPhotos, setActiveWalkPhotos] = useState<PhotoAsset[]>([]);
  const [focusedThemeId, setFocusedThemeId] = useState('');

  const [meta, setMeta] = useState<AggregateMeta>(DEFAULT_META);
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [periodStats, setPeriodStats] = useState<PeriodStats>(EMPTY_PERIOD_STATS);
  const [completedWalks, setCompletedWalks] = useState<WalkSession[]>([]);

  const [galleryPhotos, setGalleryPhotos] = useState<PhotoAsset[]>([]);
  const [galleryCategory, setGalleryCategory] = useState<CategoryId | 'all'>('all');

  const [summaryWalk, setSummaryWalk] = useState<WalkSession | null>(null);
  const [summaryPhotos, setSummaryPhotos] = useState<PhotoAsset[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  const loadAllData = useCallback(async (targetPeriod: 'week' | 'month' = period) => {
    setLoading(true);
    setErrorMsg(null);
    const [catRes, themesRes, activeRes, metaRes, statsRes, historyRes, photosRes] =
      await Promise.all([
        themeService.listCategories(),
        themeService.listThemes(),
        walkService.getActiveWalk(),
        statsService.getAggregateMeta(),
        statsService.getPeriodStats(targetPeriod),
        walkService.listCompletedWalks(),
        photoService.listPhotos(),
      ]);

    const firstFailure = [catRes, themesRes, activeRes, metaRes, statsRes, historyRes, photosRes].find(
      (r) => !r.success,
    );
    if (firstFailure) {
      setErrorMsg(firstFailure.errorMessage ?? '本地数据加载失败，请重试。');
      setLoading(false);
      return;
    }

    setCategories(catRes.data ?? []);
    setThemes(themesRes.data ?? []);
    const active = activeRes.data ?? null;
    setActiveWalk(active);
    if (active) {
      setFocusedThemeId(active.targets[0]?.themeId ?? '');
      const activePhotosRes = await photoService.listPhotosByWalkId(active.id);
      setActiveWalkPhotos(activePhotosRes.data ?? []);
    } else {
      setActiveWalkPhotos([]);
    }

    setMeta(metaRes.data ?? DEFAULT_META);
    setPeriodStats(statsRes.data ?? EMPTY_PERIOD_STATS);
    setCompletedWalks(historyRes.data ?? []);
    setGalleryPhotos(photosRes.data ?? []);
    setLoading(false);
  }, [period]);

  useEffect(() => {
    void loadAllData('week');
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      objectUrlManager.revokeAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshCatalogAndStats = async (targetPeriod: 'week' | 'month' = period) => {
    const [catRes, themesRes, metaRes, statsRes, historyRes, photosRes] = await Promise.all([
      themeService.listCategories(),
      themeService.listThemes(),
      statsService.getAggregateMeta(),
      statsService.getPeriodStats(targetPeriod),
      walkService.listCompletedWalks(),
      photoService.listPhotos(),
    ]);
    if (catRes.success && catRes.data) setCategories(catRes.data);
    if (themesRes.success && themesRes.data) setThemes(themesRes.data);
    if (metaRes.success && metaRes.data) setMeta(metaRes.data);
    if (statsRes.success && statsRes.data) setPeriodStats(statsRes.data);
    if (historyRes.success && historyRes.data) setCompletedWalks(historyRes.data);
    if (photosRes.success && photosRes.data) setGalleryPhotos(photosRes.data);
  };

  const handleModeChange = (multi: boolean) => {
    setIsMultiTarget(multi);
    if (!multi && selectedThemes.length > 1) {
      setSelectedThemes([selectedThemes[0]]);
    }
  };

  const handleToggleTheme = (theme: ThemeItem) => {
    const exists = selectedThemes.some((t) => t.id === theme.id);
    if (exists) {
      setSelectedThemes(selectedThemes.filter((t) => t.id !== theme.id));
      return;
    }
    if (!isMultiTarget) {
      setSelectedThemes([theme]);
      return;
    }
    if (selectedThemes.length >= 3) {
      showToast('多目标挑战最多选择 3 个主题');
      return;
    }
    setSelectedThemes([...selectedThemes, theme]);
  };

  const handleRandomPick = async () => {
    const count = isMultiTarget ? 3 : 1;
    const categoryId = setupCategory === 'all' ? undefined : setupCategory;
    const res = await themeService.drawRandomThemes({
      count,
      categoryId,
      excludeIds: selectedThemes.map((t) => t.id),
    });
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '抽取主题失败');
      return;
    }
    setSelectedThemes(res.data);
  };

  const handleSaveCategory = async (name: string, editingId?: string): Promise<boolean> => {
    const res = editingId
      ? await themeService.renameCustomCategory(editingId, name)
      : await themeService.createCustomCategory(name);
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '保存分类失败');
      return false;
    }
    await refreshCatalogAndStats();
    setSetupCategory(res.data.id);
    showToast(editingId ? `已重命名为「${res.data.name}」` : `已新建分类「${res.data.name}」`);
    return true;
  };

  const handleDeleteCategory = async (catId: CategoryId) => {
    const res = await themeService.deleteCustomCategory(catId);
    if (!res.success) {
      showToast(res.errorMessage ?? '删除分类失败');
      return;
    }
    setSelectedThemes((prev) => prev.filter((t) => t.categoryId !== catId));
    if (setupCategory === catId) setSetupCategory('all');
    await refreshCatalogAndStats();
    showToast('已删除自定义分类（历史记录与照片不受影响）');
  };

  const handleSaveTheme = async (input: {
    categoryId: string;
    title: string;
    clueHint?: string;
    editingThemeId?: string;
  }): Promise<boolean> => {
    const res = input.editingThemeId
      ? await themeService.updateTheme(input.editingThemeId, {
          title: input.title,
          clueHint: input.clueHint,
        })
      : await themeService.createTheme({
          categoryId: input.categoryId,
          title: input.title,
          clueHint: input.clueHint,
        });
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '保存子主题失败');
      return false;
    }
    await refreshCatalogAndStats();
    if (input.editingThemeId) {
      setSelectedThemes((prev) => prev.map((t) => (t.id === res.data!.id ? res.data! : t)));
      showToast(`已更新「${res.data.title}」`);
    } else {
      if (!isMultiTarget) {
        setSelectedThemes([res.data]);
      } else if (selectedThemes.length < 3) {
        setSelectedThemes([...selectedThemes, res.data]);
      }
      showToast(`已添加子主题「${res.data.title}」`);
    }
    return true;
  };

  const handleDeleteTheme = async (themeId: string) => {
    const res = await themeService.deleteTheme(themeId);
    if (!res.success) {
      showToast(res.errorMessage ?? '删除失败');
      return;
    }
    setThemes((prev) => prev.filter((t) => t.id !== themeId));
    setSelectedThemes((prev) => prev.filter((t) => t.id !== themeId));
    showToast('已删除子主题');
  };

  const handleStartWalk = async () => {
    const res = await walkService.startWalk(selectedThemes.map((t) => t.id));
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '无法开始步行');
      return;
    }
    setActiveWalk(res.data);
    setActiveWalkPhotos([]);
    setFocusedThemeId(res.data.targets[0]?.themeId ?? '');
  };

  const handleTapRecord = async (themeId: string) => {
    if (!activeWalk) return;
    const res = await walkService.recordTap(activeWalk.id, themeId);
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '打卡失败');
      return;
    }
    setActiveWalk(res.data);
    showToast('已轻点打卡 +1');
  };

  const handlePhotoRecord = async (
    themeId: string,
    input: { fileOrDataUrl: File | Blob | string; syncToSystemAlbum: boolean },
  ) => {
    if (!activeWalk) return;
    const res = await walkService.recordPhoto(activeWalk.id, themeId, input);
    if (!res.success || !res.data) {
      setErrorMsg(res.errorMessage ?? '照片处理失败');
      return;
    }
    setActiveWalk(res.data.walk);
    setActiveWalkPhotos((prev) => [res.data!.photo, ...prev]);
    setMeta((prev) => ({ ...prev, preferSyncSystemAlbum: input.syncToSystemAlbum }));
    if (res.data.albumSyncWarning) {
      showToast(res.data.albumSyncWarning);
    } else {
      showToast(input.syncToSystemAlbum ? '已拍照留存并同步系统相册 +1' : '已拍照留存 +1');
    }
  };

  const handleTogglePreferSyncAlbum = (prefer: boolean) => {
    setMeta((prev) => ({ ...prev, preferSyncSystemAlbum: prefer }));
    void walkService.setPreferSyncSystemAlbum(prefer);
  };

  const handleUndoEntry = async (entryId: string) => {
    if (!activeWalk) return;
    const targetEntry = activeWalk.entries.find((e) => e.id === entryId);
    const res = await walkService.undoEntry(activeWalk.id, entryId);
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '撤销失败');
      return;
    }
    setActiveWalk(res.data);
    if (targetEntry?.photoId) {
      setActiveWalkPhotos((prev) => prev.filter((p) => p.id !== targetEntry.photoId));
      objectUrlManager.revoke(`thumb:${targetEntry.photoId}`);
      objectUrlManager.revoke(`full:${targetEntry.photoId}`);
    }
    showToast('已撤销该条记录');
  };

  const handleFinishWalk = async () => {
    if (!activeWalk) return;
    const finishedPhotos = [...activeWalkPhotos];
    const res = await walkService.finishWalk(activeWalk.id);
    if (!res.success || !res.data) {
      showToast(res.errorMessage ?? '结束步行失败');
      return;
    }
    setActiveWalk(null);
    setActiveWalkPhotos([]);
    setSummaryWalk(res.data);
    setSummaryPhotos(finishedPhotos);
    await refreshCatalogAndStats(period);
  };

  const handlePeriodChange = async (nextPeriod: 'week' | 'month') => {
    setPeriod(nextPeriod);
    const res = await statsService.getPeriodStats(nextPeriod);
    if (res.success && res.data) {
      setPeriodStats(res.data);
    }
  };

  const handleOpenWalkDetail = async (walk: WalkSession) => {
    const photosRes = await photoService.listPhotosByWalkId(walk.id);
    setSummaryWalk(walk);
    setSummaryPhotos(photosRes.data ?? []);
  };

  const handleDeletePhoto = async (photoId: string) => {
    const res = await photoService.deletePhoto(photoId);
    if (!res.success) {
      showToast(res.errorMessage ?? '删除照片失败');
      return;
    }
    await refreshCatalogAndStats(period);
    showToast('照片已删除并同步更新统计');
  };

  return (
    <div className="stage-wrapper">
      <div className="app-shell">
        {isOffline && (
          <div className="status-banner offline-banner" role="status">
            <span>● 当前处于离线状态 · 本地记录与拍照正常可用</span>
          </div>
        )}

        {errorMsg && (
          <div className="status-banner error-banner" role="alert">
            <span>⚠ {errorMsg}</span>
            <button type="button" className="banner-retry-btn" onClick={() => void loadAllData(period)}>
              重试
            </button>
          </div>
        )}

        <header className="app-header">
          <div className="header-left">
            <span className="app-logo" aria-hidden="true">◉</span>
            <div style={{ minWidth: 0 }}>
              <h1 className="app-title">发现</h1>
              <p className="app-subtitle">
                {activeWalk ? '正在步行观察中 · 留意身边的日常细节' : '选一个观察主题，去熟悉的路上走走'}
              </p>
            </div>
          </div>
          <div className="header-stats-chip">
            <span className="mini-stat-dot" />
            <span>累计 {meta.totalDiscoveries} 次发现</span>
          </div>
        </header>

        {loading ? (
          <main className="main-content" aria-busy="true" aria-label="正在加载">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </main>
        ) : activeWalk ? (
          <WalkActiveView
            walk={activeWalk}
            categories={categories}
            walkPhotos={activeWalkPhotos}
            focusedThemeId={focusedThemeId}
            preferSyncSystemAlbum={meta.preferSyncSystemAlbum}
            onFocusTheme={setFocusedThemeId}
            onTapRecord={(id) => void handleTapRecord(id)}
            onPhotoRecord={handlePhotoRecord}
            onTogglePreferSyncAlbum={handleTogglePreferSyncAlbum}
            onPhotoPermissionError={(msg) => setErrorMsg(msg)}
            onUndoEntry={(id) => void handleUndoEntry(id)}
            onFinishWalk={() => void handleFinishWalk()}
          />
        ) : (
          <>
            <main className="main-content">
              {activeTab === 'walk' && (
                <WalkSetupView
                  categories={categories}
                  themes={themes}
                  activeCategory={setupCategory}
                  isMultiTarget={isMultiTarget}
                  selectedThemes={selectedThemes}
                  onCategoryChange={setSetupCategory}
                  onModeChange={handleModeChange}
                  onToggleTheme={handleToggleTheme}
                  onRemoveSelected={(id) =>
                    setSelectedThemes((prev) => prev.filter((t) => t.id !== id))
                  }
                  onRandomPick={() => void handleRandomPick()}
                  onStartWalk={() => void handleStartWalk()}
                  onOpenNewCategory={() => {
                    setEditingCategory(null);
                    setCategoryModalOpen(true);
                  }}
                  onOpenRenameCategory={(cat) => {
                    setEditingCategory(cat);
                    setCategoryModalOpen(true);
                  }}
                  onDeleteCategory={handleDeleteCategory}
                  onOpenNewTheme={(cat) => {
                    setEditingTheme(null);
                    setThemeModalCategory(cat);
                    setThemeModalOpen(true);
                  }}
                  onOpenEditTheme={(theme, cat) => {
                    setEditingTheme(theme);
                    setThemeModalCategory(cat);
                    setThemeModalOpen(true);
                  }}
                  onDeleteTheme={(id) => void handleDeleteTheme(id)}
                />
              )}
              {activeTab === 'history' && (
                <HistoryView
                  meta={meta}
                  period={period}
                  periodStats={periodStats}
                  walks={completedWalks}
                  onPeriodChange={(p) => void handlePeriodChange(p)}
                  onSelectWalk={(w) => void handleOpenWalkDetail(w)}
                  onGoToSetup={() => setActiveTab('walk')}
                />
              )}
              {activeTab === 'gallery' && (
                <GalleryView
                  categories={categories}
                  photos={galleryPhotos}
                  filterCategory={galleryCategory}
                  onFilterChange={setGalleryCategory}
                  onDeletePhoto={handleDeletePhoto}
                  onGoToSetup={() => setActiveTab('walk')}
                />
              )}
            </main>

            <nav className="bottom-nav" aria-label="主导航">
              <button
                type="button"
                className={`nav-item ${activeTab === 'walk' ? 'active' : ''}`}
                onClick={() => setActiveTab('walk')}
              >
                <span className="nav-icon" aria-hidden="true">🧭</span>
                <span>观察出发</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
                onClick={() => setActiveTab('history')}
              >
                <span className="nav-icon" aria-hidden="true">👣</span>
                <span>足迹总结</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activeTab === 'gallery' ? 'active' : ''}`}
                onClick={() => setActiveTab('gallery')}
              >
                <span className="nav-icon" aria-hidden="true">🖼️</span>
                <span>照片库</span>
              </button>
            </nav>
          </>
        )}

        <CustomCategoryModal
          open={categoryModalOpen}
          editingCategory={editingCategory}
          onClose={() => {
            setCategoryModalOpen(false);
            setEditingCategory(null);
          }}
          onSubmit={handleSaveCategory}
        />

        <CustomThemeModal
          open={themeModalOpen}
          targetCategory={themeModalCategory}
          editingTheme={editingTheme}
          onClose={() => {
            setThemeModalOpen(false);
            setThemeModalCategory(null);
            setEditingTheme(null);
          }}
          onSubmit={handleSaveTheme}
        />

        <WalkSummaryModal
          walk={summaryWalk}
          photos={summaryPhotos}
          onClose={() => {
            setSummaryWalk(null);
            setSummaryPhotos([]);
          }}
        />

        {toastMsg && (
          <div className="toast" role="status" aria-live="polite">
            {toastMsg}
          </div>
        )}
      </div>
    </div>
  );
}
