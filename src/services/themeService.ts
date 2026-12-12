import {
  CUSTOM_CATEGORY_PALETTE,
  isPresetCategoryId,
  PRESET_CATEGORIES,
  PRESET_THEMES,
} from '../data/presetThemes';
import { categoryRepo } from '../storage/categoryRepo';
import { openDatabase, reqToPromise, STORES, txDone } from '../storage/db';
import { metaRepo } from '../storage/metaRepo';
import { themeRepo } from '../storage/themeRepo';
import type { CategoryId, CategoryItem, Result, ThemeItem } from '../types/domain';
import { fail, mapStorageError, ok } from './result';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function categoryExists(categoryId: CategoryId): Promise<boolean> {
  if (isPresetCategoryId(categoryId)) return true;
  const custom = await categoryRepo.getById(categoryId);
  return custom !== null;
}

export const themeService = {
  async listCategories(): Promise<Result<CategoryItem[]>> {
    try {
      const custom = await categoryRepo.listCustom();
      return ok([...PRESET_CATEGORIES, ...custom]);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async createCustomCategory(name: string): Promise<Result<CategoryItem>> {
    const trimmed = name.trim();
    if (!trimmed) {
      return fail('INVALID_INPUT', '分类名称不能为空。');
    }
    if ([...trimmed].length > 16) {
      return fail('INVALID_INPUT', '分类名称不能超过 16 个字。');
    }

    try {
      const existingCustom = await categoryRepo.listCustom();
      const all = [...PRESET_CATEGORIES, ...existingCustom];
      if (all.some((c) => c.name.trim() === trimmed)) {
        return fail('INVALID_INPUT', `已存在名为「${trimmed}」的分类。`);
      }

      const palette = CUSTOM_CATEGORY_PALETTE[existingCustom.length % CUSTOM_CATEGORY_PALETTE.length];
      const now = Date.now();
      const category: CategoryItem = {
        id: generateId('cat'),
        name: trimmed,
        accentColor: palette.accentColor,
        bgColor: palette.bgColor,
        isCustom: true,
        order: PRESET_CATEGORIES.length + existingCustom.length + 1,
        createdAt: now,
        updatedAt: now,
      };
      await categoryRepo.saveCustom(category);
      return ok(category);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async renameCustomCategory(id: CategoryId, name: string): Promise<Result<CategoryItem>> {
    if (isPresetCategoryId(id)) {
      return fail('FORBIDDEN_PRESET_MUTATION', '预设分类不可重命名。');
    }
    const trimmed = name.trim();
    if (!trimmed) {
      return fail('INVALID_INPUT', '分类名称不能为空。');
    }
    if ([...trimmed].length > 16) {
      return fail('INVALID_INPUT', '分类名称不能超过 16 个字。');
    }

    try {
      const existing = await categoryRepo.getById(id);
      if (!existing) {
        return fail('NOT_FOUND', '未找到要重命名的自定义分类。');
      }
      const all = [...PRESET_CATEGORIES, ...(await categoryRepo.listCustom())];
      if (all.some((c) => c.id !== id && c.name.trim() === trimmed)) {
        return fail('INVALID_INPUT', `已存在名为「${trimmed}」的分类。`);
      }

      const updated: CategoryItem = {
        ...existing,
        name: trimmed,
        updatedAt: Date.now(),
      };
      await categoryRepo.saveCustom(updated);
      return ok(updated);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async deleteCustomCategory(id: CategoryId): Promise<Result<void>> {
    if (isPresetCategoryId(id)) {
      return fail('FORBIDDEN_PRESET_MUTATION', '预设分类不可删除。');
    }

    try {
      const db = await openDatabase();
      const tx = db.transaction([STORES.CATEGORIES, STORES.THEMES], 'readwrite');
      const catStore = tx.objectStore(STORES.CATEGORIES);
      const themeStore = tx.objectStore(STORES.THEMES);

      const existing = await reqToPromise<CategoryItem | undefined>(catStore.get(id));
      if (!existing) {
        await txDone(tx);
        return fail('NOT_FOUND', '要删除的自定义分类不存在。');
      }

      catStore.delete(id);
      const themesInCat = await reqToPromise<ThemeItem[]>(
        themeStore.index('by_categoryId').getAll(id),
      );
      for (const theme of themesInCat) {
        themeStore.delete(theme.id);
      }

      // 仅删除分类与自定义子主题配置，不修改 walks 与 photos 历史快照
      await txDone(tx);
      return ok(undefined);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async listThemes(categoryId?: CategoryId): Promise<Result<ThemeItem[]>> {
    try {
      const customThemes = await themeRepo.listCustom(categoryId);
      const preset = categoryId
        ? PRESET_THEMES.filter((t) => t.categoryId === categoryId)
        : PRESET_THEMES;
      return ok([...preset, ...customThemes]);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async createTheme(input: {
    categoryId: CategoryId;
    title: string;
    clueHint?: string;
  }): Promise<Result<ThemeItem>> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      return fail('INVALID_INPUT', '主题名称不能为空。');
    }
    if ([...trimmedTitle].length > 24) {
      return fail('INVALID_INPUT', '主题名称不能超过 24 个字。');
    }

    try {
      const exists = await categoryExists(input.categoryId);
      if (!exists) {
        return fail('NOT_FOUND', '所属分类不存在。');
      }

      const now = Date.now();
      const theme: ThemeItem = {
        id: generateId('custom'),
        categoryId: input.categoryId,
        title: trimmedTitle,
        clueHint: (input.clueHint ?? '').trim(),
        isCustom: true,
        createdAt: now,
        updatedAt: now,
      };
      await themeRepo.saveCustom(theme);
      return ok(theme);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async updateTheme(
    id: string,
    input: { title: string; clueHint?: string },
  ): Promise<Result<ThemeItem>> {
    if (PRESET_THEMES.some((t) => t.id === id)) {
      return fail('FORBIDDEN_PRESET_MUTATION', '预设主题不可编辑。');
    }
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      return fail('INVALID_INPUT', '主题名称不能为空。');
    }
    if ([...trimmedTitle].length > 24) {
      return fail('INVALID_INPUT', '主题名称不能超过 24 个字。');
    }

    try {
      const existing = await themeRepo.getById(id);
      if (!existing) {
        return fail('NOT_FOUND', '未找到要编辑的自定义主题。');
      }
      const updated: ThemeItem = {
        ...existing,
        title: trimmedTitle,
        clueHint: (input.clueHint ?? '').trim(),
        updatedAt: Date.now(),
      };
      await themeRepo.saveCustom(updated);
      return ok(updated);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async deleteTheme(id: string): Promise<Result<void>> {
    if (PRESET_THEMES.some((t) => t.id === id)) {
      return fail('FORBIDDEN_PRESET_MUTATION', '预设主题不可删除。');
    }
    try {
      const deleted = await themeRepo.deleteCustom(id);
      if (!deleted) {
        return fail('NOT_FOUND', '未找到要删除的自定义主题。');
      }
      return ok(undefined);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },

  async drawRandomThemes(params: {
    count: 1 | 2 | 3;
    categoryId?: CategoryId;
    excludeIds?: string[];
  }): Promise<Result<ThemeItem[]>> {
    try {
      const { count, categoryId, excludeIds = [] } = params;
      if (count !== 1 && count !== 2 && count !== 3) {
        return fail('INVALID_INPUT', '抽取数量必须为 1、2 或 3。');
      }

      const customThemes = await themeRepo.listCustom(categoryId);
      const preset = categoryId
        ? PRESET_THEMES.filter((t) => t.categoryId === categoryId)
        : PRESET_THEMES;
      const pool = [...preset, ...customThemes];

      if (pool.length === 0) {
        return fail('NOT_FOUND', '当前分类下暂无可用观察主题，请先新建子主题。');
      }

      const meta = await metaRepo.get();
      const avoidSet = new Set<string>([...meta.lastDrawnThemeIds, ...excludeIds]);

      const preferred = shuffleArray(pool.filter((t) => !avoidSet.has(t.id)));
      let picked: ThemeItem[] = preferred.slice(0, count);

      if (picked.length < count) {
        const pickedIds = new Set(picked.map((t) => t.id));
        const excludeSet = new Set(excludeIds);
        const fallback = shuffleArray(
          pool.filter((t) => !pickedIds.has(t.id) && !excludeSet.has(t.id)),
        );
        picked = [...picked, ...fallback.slice(0, count - picked.length)];
      }

      if (picked.length < count) {
        const pickedIds = new Set(picked.map((t) => t.id));
        const rest = shuffleArray(pool.filter((t) => !pickedIds.has(t.id)));
        picked = [...picked, ...rest.slice(0, count - picked.length)];
      }

      await metaRepo.save({
        ...meta,
        lastDrawnThemeIds: picked.map((t) => t.id),
      });

      return ok(picked);
    } catch (err) {
      const { errorCode, errorMessage } = mapStorageError(err);
      return fail(errorCode, errorMessage);
    }
  },
};
