import { isPresetCategoryId, PRESET_CATEGORY_MAP } from '../data/presetThemes';
import { CURRENT_SCHEMA_VERSION, type WalkSession, type WalkTargetProgress } from '../types/domain';
import { openDatabase, reqToPromise, STORES, txDone } from './db';

function normalizeTarget(raw: Partial<WalkTargetProgress>): WalkTargetProgress {
  const categoryId = raw.categoryId ?? 'color';
  const fallbackName = isPresetCategoryId(categoryId)
    ? PRESET_CATEGORY_MAP[categoryId].name
    : '自定义分类';
  return {
    themeId: raw.themeId ?? '',
    themeTitle: typeof raw.themeTitle === 'string' ? raw.themeTitle : '观察主题',
    categoryId,
    categoryName: typeof raw.categoryName === 'string' && raw.categoryName ? raw.categoryName : fallbackName,
    clueHint: typeof raw.clueHint === 'string' ? raw.clueHint : '',
    count: typeof raw.count === 'number' ? Math.max(0, raw.count) : 0,
  };
}

export function normalizeWalk(raw: Partial<WalkSession> & { id: string }): WalkSession {
  const targets = Array.isArray(raw.targets) ? raw.targets.map(normalizeTarget) : [];
  const entries = Array.isArray(raw.entries) ? raw.entries : [];
  const computedTotal = targets.reduce((acc, t) => acc + t.count, 0);

  return {
    id: raw.id,
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : CURRENT_SCHEMA_VERSION,
    status: raw.status === 'completed' ? 'completed' : 'active',
    isMultiTarget: Boolean(raw.isMultiTarget ?? targets.length > 1),
    targets,
    entries,
    totalCount: typeof raw.totalCount === 'number' ? raw.totalCount : computedTotal,
    startedAt: typeof raw.startedAt === 'number' ? raw.startedAt : Date.now(),
    endedAt: typeof raw.endedAt === 'number' ? raw.endedAt : undefined,
    durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : undefined,
    encouragement: typeof raw.encouragement === 'string' ? raw.encouragement : undefined,
  };
}

export const walkRepo = {
  async getById(id: string): Promise<WalkSession | null> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.WALKS, 'readonly');
    const row = await reqToPromise<WalkSession | undefined>(tx.objectStore(STORES.WALKS).get(id));
    await txDone(tx);
    return row ? normalizeWalk(row) : null;
  },

  async getActive(): Promise<WalkSession | null> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.WALKS, 'readonly');
    const index = tx.objectStore(STORES.WALKS).index('by_status');
    const rows = await reqToPromise<WalkSession[]>(index.getAll('active'));
    await txDone(tx);
    if (!rows.length) return null;
    rows.sort((a, b) => b.startedAt - a.startedAt);
    return normalizeWalk(rows[0]);
  },

  async put(session: WalkSession): Promise<WalkSession> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.WALKS, 'readwrite');
    tx.objectStore(STORES.WALKS).put(session);
    await txDone(tx);
    return session;
  },

  async listCompleted(limit?: number): Promise<WalkSession[]> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.WALKS, 'readonly');
    const index = tx.objectStore(STORES.WALKS).index('by_status');
    const rows = await reqToPromise<WalkSession[]>(index.getAll('completed'));
    await txDone(tx);
    const sorted = rows
      .filter((r) => r && typeof r.id === 'string')
      .map(normalizeWalk)
      .sort((a, b) => b.startedAt - a.startedAt);
    return typeof limit === 'number' && limit > 0 ? sorted.slice(0, limit) : sorted;
  },
};
