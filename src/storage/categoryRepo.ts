import type { CategoryItem } from '../types/domain';
import { openDatabase, reqToPromise, STORES, txDone } from './db';

function normalizeCategory(raw: Partial<CategoryItem> & { id: string }): CategoryItem {
  const now = Date.now();
  return {
    id: raw.id,
    name: typeof raw.name === 'string' ? raw.name : '未命名分类',
    accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#D96B27',
    bgColor: typeof raw.bgColor === 'string' ? raw.bgColor : '#FDF1E8',
    isCustom: Boolean(raw.isCustom ?? true),
    order: typeof raw.order === 'number' ? raw.order : 100,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

export const categoryRepo = {
  async listCustom(): Promise<CategoryItem[]> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.CATEGORIES, 'readonly');
    const rows = await reqToPromise<CategoryItem[]>(tx.objectStore(STORES.CATEGORIES).getAll());
    await txDone(tx);
    return rows
      .filter((r) => r && typeof r.id === 'string')
      .map(normalizeCategory)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  },

  async getById(id: string): Promise<CategoryItem | null> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.CATEGORIES, 'readonly');
    const row = await reqToPromise<CategoryItem | undefined>(
      tx.objectStore(STORES.CATEGORIES).get(id),
    );
    await txDone(tx);
    return row ? normalizeCategory(row) : null;
  },

  async saveCustom(category: CategoryItem): Promise<CategoryItem> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.CATEGORIES, 'readwrite');
    tx.objectStore(STORES.CATEGORIES).put(category);
    await txDone(tx);
    return category;
  },
};
