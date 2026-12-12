import type { CategoryId, ThemeItem } from '../types/domain';
import { openDatabase, reqToPromise, STORES, txDone } from './db';

function normalizeTheme(raw: Partial<ThemeItem> & { id: string }): ThemeItem {
  const now = Date.now();
  return {
    id: raw.id,
    categoryId: raw.categoryId ?? 'color',
    title: typeof raw.title === 'string' ? raw.title : '未命名主题',
    clueHint: typeof raw.clueHint === 'string' ? raw.clueHint : '',
    isCustom: Boolean(raw.isCustom ?? true),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

export const themeRepo = {
  async listCustom(categoryId?: CategoryId): Promise<ThemeItem[]> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.THEMES, 'readonly');
    const store = tx.objectStore(STORES.THEMES);
    const items = categoryId
      ? await reqToPromise<ThemeItem[]>(store.index('by_categoryId').getAll(categoryId))
      : await reqToPromise<ThemeItem[]>(store.getAll());
    await txDone(tx);
    return items
      .filter((item) => item && typeof item.id === 'string')
      .map(normalizeTheme)
      .sort((a, b) => a.createdAt - b.createdAt);
  },

  async getById(id: string): Promise<ThemeItem | null> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.THEMES, 'readonly');
    const row = await reqToPromise<ThemeItem | undefined>(tx.objectStore(STORES.THEMES).get(id));
    await txDone(tx);
    return row ? normalizeTheme(row) : null;
  },

  async saveCustom(theme: ThemeItem): Promise<ThemeItem> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.THEMES, 'readwrite');
    tx.objectStore(STORES.THEMES).put(theme);
    await txDone(tx);
    return theme;
  },

  async deleteCustom(id: string): Promise<boolean> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.THEMES, 'readwrite');
    const store = tx.objectStore(STORES.THEMES);
    const existing = await reqToPromise<ThemeItem | undefined>(store.get(id));
    if (!existing) {
      await txDone(tx);
      return false;
    }
    store.delete(id);
    await txDone(tx);
    return true;
  },
};
