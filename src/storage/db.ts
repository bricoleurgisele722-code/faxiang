import { CURRENT_SCHEMA_VERSION } from '../types/domain';

export const DB_NAME = 'discovery_walk_db';

export const STORES = {
  WALKS: 'walks',
  PHOTOS: 'photos',
  CATEGORIES: 'categories',
  THEMES: 'themes',
  META: 'meta',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(
      Object.assign(new Error('IndexedDB is not available in this environment'), {
        name: 'SecurityError',
      }),
    );
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, CURRENT_SCHEMA_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const upgradeTx = request.transaction;

      if (!db.objectStoreNames.contains(STORES.WALKS)) {
        const walkStore = db.createObjectStore(STORES.WALKS, { keyPath: 'id' });
        walkStore.createIndex('by_status', 'status', { unique: false });
        walkStore.createIndex('by_startedAt', 'startedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PHOTOS)) {
        const photoStore = db.createObjectStore(STORES.PHOTOS, { keyPath: 'id' });
        photoStore.createIndex('by_walkId', 'walkId', { unique: false });
        photoStore.createIndex('by_categoryId', 'categoryId', { unique: false });
        photoStore.createIndex('by_createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.CATEGORIES)) {
        const catStore = db.createObjectStore(STORES.CATEGORIES, { keyPath: 'id' });
        catStore.createIndex('by_order', 'order', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.THEMES)) {
        const themeStore = db.createObjectStore(STORES.THEMES, { keyPath: 'id' });
        themeStore.createIndex('by_createdAt', 'createdAt', { unique: false });
        themeStore.createIndex('by_categoryId', 'categoryId', { unique: false });
      } else if (upgradeTx) {
        const themeStore = upgradeTx.objectStore(STORES.THEMES);
        if (!themeStore.indexNames.contains('by_categoryId')) {
          themeStore.createIndex('by_categoryId', 'categoryId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB open blocked'));
    };
  });

  return dbPromise;
}

export function resetDbConnectionForTest(): void {
  if (dbPromise) {
    dbPromise.then((db) => db.close()).catch(() => {});
    dbPromise = null;
  }
}

export function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
}
