import { pickEncouragement } from '../data/encouragements';
import { PRESET_CATEGORIES, PRESET_THEMES } from '../data/presetThemes';
import { capBridge } from '../native/capBridge';
import { categoryRepo } from '../storage/categoryRepo';
import { openDatabase, reqToPromise, STORES, txDone } from '../storage/db';
import { metaRepo, normalizeMeta } from '../storage/metaRepo';
import { themeRepo } from '../storage/themeRepo';
import { normalizeWalk, walkRepo } from '../storage/walkRepo';
import {
  CURRENT_SCHEMA_VERSION,
  type AggregateMeta,
  type CategoryItem,
  type DiscoveryEntry,
  type PhotoAsset,
  type Result,
  type ThemeItem,
  type WalkSession,
} from '../types/domain';
import { hapticService } from './hapticService';
import { compressImageInput, type CompressedPhotoResult } from './photoService';
import { fail, mapStorageError, ok } from './result';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function resolveThemesAndCategories(themeIds: string[]): Promise<{
  themes: ThemeItem[];
  categoryById: Map<string, CategoryItem>;
}> {
  const [customThemes, customCategories] = await Promise.all([
    themeRepo.listCustom(),
    categoryRepo.listCustom(),
  ]);
  const allThemes = [...PRESET_THEMES, ...customThemes];
  const allCategories = [...PRESET_CATEGORIES, ...customCategories];
  const themeById = new Map(allThemes.map((t) => [t.id, t]));
  const categoryById = new Map(allCategories.map((c) => [c.id, c]));

  const themes: ThemeItem[] = [];
  for (const id of themeIds) {
    const item = themeById.get(id);
    if (item) themes.push(item);
  }
  return { themes, categoryById };
}

export const walkService = {
  async getActiveWalk(): Promise<Result<WalkSession | null>> {
    try {
      const active = await walkRepo.getActive();
      return ok(active);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async startWalk(themeIds: string[]): Promise<Result<WalkSession>> {
    const uniqueIds = Array.from(new Set(themeIds.filter(Boolean)));
    if (uniqueIds.length < 1 || uniqueIds.length > 3) {
      return fail('INVALID_INPUT', '每次步行需选择 1 到 3 个观察主题。');
    }

    try {
      const existingActive = await walkRepo.getActive();
      if (existingActive) {
        return fail('INVALID_STATE_TRANSITION', '当前已有正在进行的步行观察，请先结束后再开始新步行。');
      }

      const { themes, categoryById } = await resolveThemesAndCategories(uniqueIds);
      if (themes.length !== uniqueIds.length) {
        return fail('NOT_FOUND', '部分所选观察主题不存在或已被删除。');
      }

      const now = Date.now();
      const session: WalkSession = {
        id: generateId('walk'),
        schemaVersion: CURRENT_SCHEMA_VERSION,
        status: 'active',
        isMultiTarget: themes.length > 1,
        targets: themes.map((t) => ({
          themeId: t.id,
          themeTitle: t.title,
          categoryId: t.categoryId,
          categoryName: categoryById.get(t.categoryId)?.name ?? '自定义分类',
          clueHint: t.clueHint,
          count: 0,
        })),
        entries: [],
        totalCount: 0,
        startedAt: now,
      };

      await walkRepo.put(session);
      return ok(session);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async recordTap(walkId: string, themeId: string): Promise<Result<WalkSession>> {
    try {
      const walk = await walkRepo.getById(walkId);
      if (!walk) {
        return fail('NOT_FOUND', '未找到对应的步行记录。');
      }
      if (walk.status !== 'active') {
        return fail('INVALID_STATE_TRANSITION', '该次步行已结束，无法继续打卡。');
      }
      if (!walk.targets.some((t) => t.themeId === themeId)) {
        return fail('INVALID_INPUT', '所选目标不在本次步行主题中。');
      }

      // 触发轻微触感震动反馈（静默失败，不阻断打卡）
      void hapticService.triggerLightImpact();

      const entry: DiscoveryEntry = {
        id: generateId('entry'),
        walkId,
        themeId,
        mode: 'tap',
        createdAt: Date.now(),
      };

      const nextTargets = walk.targets.map((t) =>
        t.themeId === themeId ? { ...t, count: t.count + 1 } : t,
      );
      const nextWalk: WalkSession = {
        ...walk,
        targets: nextTargets,
        entries: [entry, ...walk.entries],
        totalCount: nextTargets.reduce((sum, t) => sum + t.count, 0),
      };

      await walkRepo.put(nextWalk);
      return ok(nextWalk);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async recordPhoto(
    walkId: string,
    themeId: string,
    input: { fileOrDataUrl: File | Blob | string; syncToSystemAlbum: boolean },
    deps?: {
      compressor?: (src: File | Blob | string) => Promise<CompressedPhotoResult>;
      albumSaver?: (blob: Blob) => Promise<{ synced: boolean; warning?: string }>;
    },
  ): Promise<Result<{ walk: WalkSession; photo: PhotoAsset; albumSyncWarning?: string }>> {
    const compressor = deps?.compressor ?? compressImageInput;
    const albumSaver = deps?.albumSaver ?? ((b: Blob) => capBridge.saveToSystemAlbum(b));

    let compressed: CompressedPhotoResult;
    try {
      compressed = await compressor(input.fileOrDataUrl);
    } catch {
      return fail('PHOTO_DECODE_FAILED', '无法读取或处理该图片文件，请换一张图片重试。');
    }

    let syncedToSystemAlbum = false;
    let albumSyncWarning: string | undefined;
    if (input.syncToSystemAlbum) {
      const syncRes = await albumSaver(compressed.blob);
      syncedToSystemAlbum = syncRes.synced;
      albumSyncWarning = syncRes.warning;
    }

    try {
      const db = await openDatabase();
      const tx = db.transaction([STORES.WALKS, STORES.PHOTOS, STORES.META], 'readwrite');
      const walkStore = tx.objectStore(STORES.WALKS);
      const photoStore = tx.objectStore(STORES.PHOTOS);
      const metaStore = tx.objectStore(STORES.META);

      const rawWalk = await reqToPromise<WalkSession | undefined>(walkStore.get(walkId));
      if (!rawWalk) {
        await txDone(tx);
        return fail('NOT_FOUND', '未找到对应的步行记录。');
      }

      const walk = normalizeWalk(rawWalk);
      if (walk.status !== 'active') {
        await txDone(tx);
        return fail('INVALID_STATE_TRANSITION', '该次步行已结束，无法继续拍照记录。');
      }

      const target = walk.targets.find((t) => t.themeId === themeId);
      if (!target) {
        await txDone(tx);
        return fail('INVALID_INPUT', '所选目标不在本次步行主题中。');
      }

      const now = Date.now();
      const entryId = generateId('entry');
      const photoId = generateId('photo');

      const photo: PhotoAsset = {
        id: photoId,
        walkId,
        entryId,
        themeId: target.themeId,
        themeTitle: target.themeTitle,
        categoryId: target.categoryId,
        categoryName: target.categoryName,
        blob: compressed.blob,
        thumbBlob: compressed.thumbBlob,
        mimeType: compressed.mimeType,
        width: compressed.width,
        height: compressed.height,
        sizeBytes: compressed.sizeBytes,
        syncedToSystemAlbum,
        createdAt: now,
      };

      const entry: DiscoveryEntry = {
        id: entryId,
        walkId,
        themeId,
        mode: 'photo',
        photoId,
        syncedToSystemAlbum,
        createdAt: now,
      };

      const nextTargets = walk.targets.map((t) =>
        t.themeId === themeId ? { ...t, count: t.count + 1 } : t,
      );
      const nextWalk: WalkSession = {
        ...walk,
        targets: nextTargets,
        entries: [entry, ...walk.entries],
        totalCount: nextTargets.reduce((sum, t) => sum + t.count, 0),
      };

      const rawMeta = await reqToPromise<AggregateMeta | undefined>(metaStore.get('global_meta'));
      const meta = normalizeMeta(rawMeta);
      metaStore.put({ ...meta, preferSyncSystemAlbum: input.syncToSystemAlbum });

      photoStore.put(photo);
      walkStore.put(nextWalk);
      await txDone(tx);

      return ok({ walk: nextWalk, photo, albumSyncWarning });
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async setPreferSyncSystemAlbum(prefer: boolean): Promise<void> {
    try {
      const meta = await metaRepo.get();
      await metaRepo.save({ ...meta, preferSyncSystemAlbum: prefer });
    } catch {
      // ignore preference persistence failure
    }
  },

  async undoEntry(walkId: string, entryId: string): Promise<Result<WalkSession>> {
    try {
      const db = await openDatabase();
      const tx = db.transaction([STORES.WALKS, STORES.PHOTOS], 'readwrite');
      const walkStore = tx.objectStore(STORES.WALKS);
      const photoStore = tx.objectStore(STORES.PHOTOS);

      const rawWalk = await reqToPromise<WalkSession | undefined>(walkStore.get(walkId));
      if (!rawWalk) {
        await txDone(tx);
        return fail('NOT_FOUND', '未找到对应的步行记录。');
      }

      const walk = normalizeWalk(rawWalk);
      if (walk.status !== 'active') {
        await txDone(tx);
        return fail('INVALID_STATE_TRANSITION', '已结束的步行不支持撤销单条流水。');
      }

      const targetEntry = walk.entries.find((e) => e.id === entryId);
      if (!targetEntry) {
        await txDone(tx);
        return fail('NOT_FOUND', '要撤销的记录不存在。');
      }

      if (targetEntry.photoId) {
        photoStore.delete(targetEntry.photoId);
      }

      const nextEntries = walk.entries.filter((e) => e.id !== entryId);
      const nextTargets = walk.targets.map((target) => ({
        ...target,
        count: nextEntries.filter((e) => e.themeId === target.themeId).length,
      }));
      const nextWalk: WalkSession = {
        ...walk,
        targets: nextTargets,
        entries: nextEntries,
        totalCount: nextTargets.reduce((sum, t) => sum + t.count, 0),
      };

      walkStore.put(nextWalk);
      await txDone(tx);
      return ok(nextWalk);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async finishWalk(walkId: string): Promise<Result<WalkSession>> {
    try {
      const db = await openDatabase();
      const tx = db.transaction([STORES.WALKS, STORES.META], 'readwrite');
      const walkStore = tx.objectStore(STORES.WALKS);
      const metaStore = tx.objectStore(STORES.META);

      const rawWalk = await reqToPromise<WalkSession | undefined>(walkStore.get(walkId));
      if (!rawWalk) {
        await txDone(tx);
        return fail('NOT_FOUND', '未找到对应的步行记录。');
      }

      const walk = normalizeWalk(rawWalk);
      if (walk.status !== 'active') {
        await txDone(tx);
        return fail('INVALID_STATE_TRANSITION', '该次步行已经结束。');
      }

      const endedAt = Date.now();
      const durationSec = Math.max(1, Math.round((endedAt - walk.startedAt) / 1000));
      const completedWalk: WalkSession = {
        ...walk,
        status: 'completed',
        endedAt,
        durationSec,
        encouragement: pickEncouragement(walk),
      };

      const rawMeta = await reqToPromise<AggregateMeta | undefined>(metaStore.get('global_meta'));
      const meta = normalizeMeta(rawMeta);
      const nextMeta: AggregateMeta = {
        ...meta,
        totalCompletedWalks: meta.totalCompletedWalks + 1,
        totalDiscoveries: meta.totalDiscoveries + completedWalk.totalCount,
      };

      walkStore.put(completedWalk);
      metaStore.put(nextMeta);
      await txDone(tx);

      return ok(completedWalk);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async listCompletedWalks(limit?: number): Promise<Result<WalkSession[]>> {
    try {
      const list = await walkRepo.listCompleted(limit);
      return ok(list);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },
};
