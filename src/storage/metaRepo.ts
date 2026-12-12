import { CURRENT_SCHEMA_VERSION, type AggregateMeta } from '../types/domain';
import { openDatabase, reqToPromise, STORES, txDone } from './db';

export const DEFAULT_META: AggregateMeta = {
  key: 'global_meta',
  schemaVersion: CURRENT_SCHEMA_VERSION,
  totalCompletedWalks: 0,
  totalDiscoveries: 0,
  lastDrawnThemeIds: [],
  preferSyncSystemAlbum: false,
};

export function normalizeMeta(raw?: Partial<AggregateMeta>): AggregateMeta {
  return {
    key: 'global_meta',
    schemaVersion: typeof raw?.schemaVersion === 'number' ? raw.schemaVersion : CURRENT_SCHEMA_VERSION,
    totalCompletedWalks: typeof raw?.totalCompletedWalks === 'number' ? Math.max(0, raw.totalCompletedWalks) : 0,
    totalDiscoveries: typeof raw?.totalDiscoveries === 'number' ? Math.max(0, raw.totalDiscoveries) : 0,
    lastDrawnThemeIds: Array.isArray(raw?.lastDrawnThemeIds) ? raw.lastDrawnThemeIds : [],
    preferSyncSystemAlbum: Boolean(raw?.preferSyncSystemAlbum ?? false),
  };
}

export const metaRepo = {
  async get(): Promise<AggregateMeta> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.META, 'readonly');
    const row = await reqToPromise<AggregateMeta | undefined>(
      tx.objectStore(STORES.META).get('global_meta'),
    );
    await txDone(tx);
    return normalizeMeta(row);
  },

  async save(meta: AggregateMeta): Promise<AggregateMeta> {
    const db = await openDatabase();
    const tx = db.transaction(STORES.META, 'readwrite');
    tx.objectStore(STORES.META).put(meta);
    await txDone(tx);
    return meta;
  },
};
