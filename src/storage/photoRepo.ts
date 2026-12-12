import type { CategoryId, PhotoAsset } from '../types/domain';
import { openDatabase, reqToPromise, STORES, txDone } from './db';

export const photoRepo = {
  async put(photo: PhotoAsset): Promise<PhotoAsset> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.PHOTOS, 'readwrite');
    tx.objectStore(STORES.PHOTOS).put(photo);
    await txDone(tx);
    return photo;
  },

  async getById(id: string): Promise<PhotoAsset | null> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.PHOTOS, 'readonly');
    const row = await reqToPromise<PhotoAsset | undefined>(tx.objectStore(STORES.PHOTOS).get(id));
    await txDone(tx);
    return row ?? null;
  },

  async list(categoryId?: CategoryId): Promise<PhotoAsset[]> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.PHOTOS, 'readonly');
    const store = tx.objectStore(STORES.PHOTOS);
    const rows = categoryId
      ? await reqToPromise<PhotoAsset[]>(store.index('by_categoryId').getAll(categoryId))
      : await reqToPromise<PhotoAsset[]>(store.getAll());
    await txDone(tx);
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },

  async listByWalkId(walkId: string): Promise<PhotoAsset[]> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.PHOTOS, 'readonly');
    const rows = await reqToPromise<PhotoAsset[]>(
      tx.objectStore(STORES.PHOTOS).index('by_walkId').getAll(walkId),
    );
    await txDone(tx);
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },

  async deleteById(id: string): Promise<void> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.PHOTOS, 'readwrite');
    tx.objectStore(STORES.PHOTOS).delete(id);
    await txDone(tx);
  },
};
