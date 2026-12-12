import { openDatabase, reqToPromise, STORES, txDone } from '../storage/db';
import { normalizeMeta } from '../storage/metaRepo';
import { photoRepo } from '../storage/photoRepo';
import { normalizeWalk } from '../storage/walkRepo';
import type { AggregateMeta, CategoryId, PhotoAsset, Result, WalkSession } from '../types/domain';
import { fail, mapStorageError, ok } from './result';

export interface CompressedPhotoResult {
  blob: Blob;
  thumbBlob: Blob;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const MAX_MAIN_DIM = 1280;
const MAX_THUMB_DIM = 360;

function computeScaledSize(width: number, height: number, maxDim: number): { width: number; height: number } {
  if (width <= maxDim && height <= maxDim) {
    return { width, height };
  }
  const ratio = width >= height ? maxDim / width : maxDim / height;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob returned null'));
      },
      mimeType,
      quality,
    );
  });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image'));
    };
    img.src = url;
  });
}

async function toBlob(input: File | Blob | string): Promise<Blob> {
  if (typeof input === 'string') {
    const res = await fetch(input);
    return res.blob();
  }
  return input;
}

export async function compressImageInput(input: File | Blob | string): Promise<CompressedPhotoResult> {
  const sourceBlob = await toBlob(input);
  if (sourceBlob.type && !sourceBlob.type.startsWith('image/')) {
    throw new Error('Unsupported file type');
  }

  let source: ImageBitmap | HTMLImageElement;
  let naturalWidth: number;
  let naturalHeight: number;
  let isBitmap = false;

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(sourceBlob);
    source = bitmap;
    naturalWidth = bitmap.width;
    naturalHeight = bitmap.height;
    isBitmap = true;
  } else {
    const img = await loadImageFromBlob(sourceBlob);
    source = img;
    naturalWidth = img.naturalWidth;
    naturalHeight = img.naturalHeight;
  }

  try {
    const mainSize = computeScaledSize(naturalWidth, naturalHeight, MAX_MAIN_DIM);
    const thumbSize = computeScaledSize(naturalWidth, naturalHeight, MAX_THUMB_DIM);

    const mainCanvas = document.createElement('canvas');
    mainCanvas.width = mainSize.width;
    mainCanvas.height = mainSize.height;
    const mainCtx = mainCanvas.getContext('2d');
    if (!mainCtx) throw new Error('2D context unavailable');
    mainCtx.drawImage(source, 0, 0, mainSize.width, mainSize.height);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbSize.width;
    thumbCanvas.height = thumbSize.height;
    const thumbCtx = thumbCanvas.getContext('2d');
    if (!thumbCtx) throw new Error('2D context unavailable');
    thumbCtx.drawImage(source, 0, 0, thumbSize.width, thumbSize.height);

    const mimeType = 'image/jpeg';
    const blob = await canvasToBlob(mainCanvas, mimeType, 0.82);
    const thumbBlob = await canvasToBlob(thumbCanvas, mimeType, 0.74);

    return {
      blob,
      thumbBlob,
      mimeType,
      width: mainSize.width,
      height: mainSize.height,
      sizeBytes: blob.size,
    };
  } finally {
    if (isBitmap && 'close' in source) {
      (source as ImageBitmap).close();
    }
  }
}

export class ObjectUrlManager {
  private readonly cache = new Map<string, string>();

  getUrl(key: string, blob: Blob): string {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const url = URL.createObjectURL(blob);
    this.cache.set(key, url);
    return url;
  }

  revoke(key: string): void {
    const existing = this.cache.get(key);
    if (existing) {
      URL.revokeObjectURL(existing);
      this.cache.delete(key);
    }
  }

  revokeAll(): void {
    for (const url of this.cache.values()) {
      URL.revokeObjectURL(url);
    }
    this.cache.clear();
  }
}

export const objectUrlManager = new ObjectUrlManager();

export const photoService = {
  async listPhotos(categoryId?: CategoryId): Promise<Result<PhotoAsset[]>> {
    try {
      const photos = await photoRepo.list(categoryId);
      return ok(photos);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async listPhotosByWalkId(walkId: string): Promise<Result<PhotoAsset[]>> {
    try {
      const photos = await photoRepo.listByWalkId(walkId);
      return ok(photos);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async deletePhoto(photoId: string): Promise<Result<void>> {
    try {
      const db = await openDatabase();
      const tx = db.transaction([STORES.PHOTOS, STORES.WALKS, STORES.META], 'readwrite');
      const photoStore = tx.objectStore(STORES.PHOTOS);
      const walkStore = tx.objectStore(STORES.WALKS);
      const metaStore = tx.objectStore(STORES.META);

      const photo = await reqToPromise<PhotoAsset | undefined>(photoStore.get(photoId));
      if (!photo) {
        await txDone(tx);
        return fail('NOT_FOUND', '要删除的照片不存在。');
      }

      photoStore.delete(photoId);

      const rawWalk = await reqToPromise<WalkSession | undefined>(walkStore.get(photo.walkId));
      if (rawWalk) {
        const walk = normalizeWalk(rawWalk);
        const removedCount = walk.entries.filter(
          (e) => e.photoId === photoId || e.id === photo.entryId,
        ).length;

        if (removedCount > 0) {
          const nextEntries = walk.entries.filter(
            (e) => e.photoId !== photoId && e.id !== photo.entryId,
          );
          const nextTargets = walk.targets.map((target) => ({
            ...target,
            count: nextEntries.filter((e) => e.themeId === target.themeId).length,
          }));
          const nextTotal = nextTargets.reduce((sum, t) => sum + t.count, 0);

          walkStore.put({
            ...walk,
            entries: nextEntries,
            targets: nextTargets,
            totalCount: nextTotal,
          });

          if (walk.status === 'completed') {
            const rawMeta = await reqToPromise<AggregateMeta | undefined>(metaStore.get('global_meta'));
            const meta = normalizeMeta(rawMeta);
            metaStore.put({
              ...meta,
              totalDiscoveries: Math.max(0, meta.totalDiscoveries - removedCount),
            });
          }
        }
      }

      await txDone(tx);
      objectUrlManager.revoke(`thumb:${photoId}`);
      objectUrlManager.revoke(`full:${photoId}`);
      return ok(undefined);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },
};
