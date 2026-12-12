import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRESET_CATEGORIES, PRESET_THEMES } from '../data/presetThemes';
import { photoService, type CompressedPhotoResult } from '../services/photoService';
import { statsService } from '../services/statsService';
import { themeService } from '../services/themeService';
import { walkService } from '../services/walkService';
import { DB_NAME, resetDbConnectionForTest } from '../storage/db';

const mockCompressor = async (): Promise<CompressedPhotoResult> => ({
  blob: new Blob(['main-image'], { type: 'image/jpeg' }),
  thumbBlob: new Blob(['thumb-image'], { type: 'image/jpeg' }),
  mimeType: 'image/jpeg',
  width: 800,
  height: 600,
  sizeBytes: 10,
});

describe('Discovery Walk v2.0 core services', () => {
  beforeEach(async () => {
    resetDbConnectionForTest();
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => resolve();
    });
  });

  it('provides 7 preset categories with 8 themes each (56 total) and clueHints', () => {
    expect(PRESET_CATEGORIES).toHaveLength(7);
    expect(PRESET_THEMES).toHaveLength(56);
    for (const cat of PRESET_CATEGORIES) {
      const inCat = PRESET_THEMES.filter((t) => t.categoryId === cat.id);
      expect(inCat).toHaveLength(8);
    }
    for (const theme of PRESET_THEMES) {
      expect(theme.clueHint.trim().length).toBeGreaterThan(0);
    }
  });

  it('supports P0-5 two-level custom categories & sub-themes across all categories and protects presets', async () => {
    // 预设分类不可重命名或删除
    const renamePreset = await themeService.renameCustomCategory('color', '新颜色');
    expect(renamePreset.success).toBe(false);
    expect(renamePreset.errorCode).toBe('FORBIDDEN_PRESET_MUTATION');

    const delPreset = await themeService.deleteCustomCategory('street');
    expect(delPreset.success).toBe(false);
    expect(delPreset.errorCode).toBe('FORBIDDEN_PRESET_MUTATION');

    // 新建并重命名自定义分类
    const catRes = await themeService.createCustomCategory('传统节日');
    expect(catRes.success).toBe(true);
    const catId = catRes.data!.id;

    const dupCat = await themeService.createCustomCategory('传统节日');
    expect(dupCat.success).toBe(false);
    expect(dupCat.errorCode).toBe('INVALID_INPUT');

    const renamed = await themeService.renameCustomCategory(catId, '岁时节气');
    expect(renamed.success).toBe(true);
    expect(renamed.data!.name).toBe('岁时节气');

    // 在自定义分类与预设分类下分别新建子主题
    const t1 = await themeService.createTheme({ categoryId: catId, title: '春节' });
    const t2 = await themeService.createTheme({
      categoryId: 'color',
      title: '霓虹紫',
      clueHint: '留意夜晚街边招牌',
    });
    expect(t1.success).toBe(true);
    expect(t2.success).toBe(true);

    // 编辑子主题
    const updatedT1 = await themeService.updateTheme(t1.data!.id, {
      title: '端午节',
      clueHint: '艾草与香囊',
    });
    expect(updatedT1.success).toBe(true);
    expect(updatedT1.data!.title).toBe('端午节');

    // 换一换防连续重复
    const first = await themeService.drawRandomThemes({ count: 1, categoryId: 'street' });
    const second = await themeService.drawRandomThemes({ count: 1, categoryId: 'street' });
    expect(first.success && second.success).toBe(true);
    expect(second.data![0].id).not.toBe(first.data![0].id);
  });

  it('preserves historical walk & photo snapshots after deleting custom category, and handles album sync warning gracefully', async () => {
    const catRes = await themeService.createCustomCategory('传统节日');
    const themeRes = await themeService.createTheme({ categoryId: catRes.data!.id, title: '中元节' });

    const startRes = await walkService.startWalk([themeRes.data!.id, 'preset_color_red']);
    expect(startRes.success).toBe(true);
    const walkId = startRes.data!.id;

    // 抗刷新恢复 active 草稿
    const activeRes = await walkService.getActiveWalk();
    expect(activeRes.data?.id).toBe(walkId);

    // 轻点打卡 +1
    const tapRes = await walkService.recordTap(walkId, 'preset_color_red');
    expect(tapRes.success).toBe(true);
    expect(tapRes.data!.totalCount).toBe(1);

    // 拍照记录（模拟系统相册同步失败不回滚本地发现）
    const file = new File(['dummy'], 'lantern.jpg', { type: 'image/jpeg' });
    const photoRes = await walkService.recordPhoto(
      walkId,
      themeRes.data!.id,
      { fileOrDataUrl: file, syncToSystemAlbum: true },
      {
        compressor: mockCompressor,
        albumSaver: async () => ({ synced: false, warning: '权限未开启' }),
      },
    );
    expect(photoRes.success).toBe(true);
    expect(photoRes.data!.walk.totalCount).toBe(2);
    expect(photoRes.data!.albumSyncWarning).toBe('权限未开启');
    const photoId = photoRes.data!.photo.id;

    // 撤销轻点记录
    const tapEntryId = tapRes.data!.entries[0].id;
    const undoRes = await walkService.undoEntry(walkId, tapEntryId);
    expect(undoRes.success).toBe(true);
    expect(undoRes.data!.totalCount).toBe(1);

    // 结束步行
    const finishRes = await walkService.finishWalk(walkId);
    expect(finishRes.success).toBe(true);
    expect(finishRes.data!.status).toBe('completed');

    // 删除自定义分类后，历史记录与照片快照依然完整保留
    const delCatRes = await themeService.deleteCustomCategory(catRes.data!.id);
    expect(delCatRes.success).toBe(true);

    const completed = await walkService.listCompletedWalks();
    expect(completed.data![0].targets[0].categoryName).toBe('传统节日');
    expect(completed.data![0].targets[0].themeTitle).toBe('中元节');

    const photos = await photoService.listPhotos();
    expect(photos.data![0].categoryName).toBe('传统节日');

    // 统计包含已删除自定义分类的历史数据
    const weekStats = await statsService.getPeriodStats('week');
    expect(weekStats.success).toBe(true);
    expect(weekStats.data!.categoryBreakdown.some((b) => b.categoryName === '传统节日' && b.count === 1)).toBe(true);

    // 删除照片联动扣减步行记录与累计发现
    const delPhotoRes = await photoService.deletePhoto(photoId);
    expect(delPhotoRes.success).toBe(true);
    const metaAfterDelete = await statsService.getAggregateMeta();
    expect(metaAfterDelete.data!.totalDiscoveries).toBe(0);
  });
});
