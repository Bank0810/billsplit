import type { AppPreferences, Bill, TaxSettings } from '../types/bill';
import { DEFAULT_PREFERENCES, DEFAULT_TAX_SETTINGS } from '../types/bill';
import {
  createEmptyBill,
  loadDraftBill,
  loadPreferences,
  loadSavedBills,
} from './storage';

const DB_NAME = 'billsplit_offline_db';
const DB_VERSION = 1;
const STORE_BILLS = 'bills';
const STORE_META = 'meta';

const META_DRAFT = 'active_draft';
const META_PREFS = 'preferences';
const META_MIGRATED = 'migrated_from_ls_v1';
const META_LAST_BACKUP = 'last_backup_at';

export interface StorageHealth {
  engine: 'indexeddb' | 'localstorage';
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  persistenceSupported: boolean;
}

export interface HydratedStore {
  bills: Bill[];
  draft: Bill;
  prefs: AppPreferences;
  lastBackupAt: string | null;
  engine: 'indexeddb' | 'localstorage';
}

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDBAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_BILLS)) {
        const billsStore = db.createObjectStore(STORE_BILLS, { keyPath: 'id' });
        billsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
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
      reject(new Error('IndexedDB blocked by another tab'));
    };
  });

  return dbPromise;
}

function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function idbPut<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

function idbDelete(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function idbClear(db: IDBDatabase, storeName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function sortBillsNewestFirst(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => {
    const ta = new Date(b.updatedAt || b.createdAt).getTime();
    const tb = new Date(a.updatedAt || a.createdAt).getTime();
    return ta - tb;
  });
}

function normalizePrefs(raw?: Partial<AppPreferences> | null): AppPreferences {
  if (!raw) return DEFAULT_PREFERENCES;
  return {
    language: raw.language === 'en' ? 'en' : 'th',
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : 'system',
    currencySymbol:
      typeof raw.currencySymbol === 'string' && raw.currencySymbol.trim()
        ? raw.currencySymbol
        : '฿',
    defaultTax: {
      ...DEFAULT_TAX_SETTINGS,
      ...(raw.defaultTax ?? {}),
    },
  };
}

/**
 * Hydrate all app state from IndexedDB, automatically migrating any legacy
 * localStorage records on first run so existing bills are preserved.
 */
export async function hydrateDatabase(): Promise<HydratedStore> {
  try {
    const db = await openDatabase();
    const migratedRec = await idbGet<{ key: string; value: boolean }>(
      db,
      STORE_META,
      META_MIGRATED
    );

    if (!migratedRec?.value) {
      const lsBills = loadSavedBills();
      const lsPrefs = loadPreferences();
      const lsDraft = loadDraftBill(lsPrefs.defaultTax);

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_BILLS, STORE_META], 'readwrite');
        const billsStore = tx.objectStore(STORE_BILLS);
        const metaStore = tx.objectStore(STORE_META);

        for (const bill of lsBills) {
          if (bill && typeof bill.id === 'string') {
            billsStore.put(bill);
          }
        }
        metaStore.put({ key: META_PREFS, value: lsPrefs });
        metaStore.put({ key: META_DRAFT, value: lsDraft });
        metaStore.put({ key: META_MIGRATED, value: true });

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    const [billsRaw, prefsRec, draftRec, backupRec] = await Promise.all([
      idbGetAll<Bill>(db, STORE_BILLS),
      idbGet<{ key: string; value: AppPreferences }>(db, STORE_META, META_PREFS),
      idbGet<{ key: string; value: Bill }>(db, STORE_META, META_DRAFT),
      idbGet<{ key: string; value: string }>(db, STORE_META, META_LAST_BACKUP),
    ]);

    const prefs = normalizePrefs(prefsRec?.value);
    const bills = sortBillsNewestFirst(billsRaw);
    const draft =
      draftRec?.value && Array.isArray(draftRec.value.participants)
        ? draftRec.value
        : createEmptyBill(prefs.defaultTax);

    return {
      bills,
      draft,
      prefs,
      lastBackupAt: backupRec?.value ?? null,
      engine: 'indexeddb',
    };
  } catch {
    // Graceful fallback if private browsing mode blocks IndexedDB
    const prefs = loadPreferences();
    return {
      bills: sortBillsNewestFirst(loadSavedBills()),
      draft: loadDraftBill(prefs.defaultTax),
      prefs,
      lastBackupAt: null,
      engine: 'localstorage',
    };
  }
}

export async function dbPutBill(bill: Bill): Promise<void> {
  const db = await openDatabase();
  await idbPut(db, STORE_BILLS, bill);
}

export async function dbDeleteBill(billId: string): Promise<void> {
  const db = await openDatabase();
  await idbDelete(db, STORE_BILLS, billId);
}

export async function dbClearBills(): Promise<void> {
  const db = await openDatabase();
  await idbClear(db, STORE_BILLS);
}

export async function dbReplaceAllBills(bills: Bill[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BILLS, 'readwrite');
    const store = tx.objectStore(STORE_BILLS);
    store.clear();
    for (const bill of bills) {
      store.put(bill);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbMergeBills(bills: Bill[]): Promise<Bill[]> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BILLS, 'readwrite');
    const store = tx.objectStore(STORE_BILLS);
    for (const bill of bills) {
      store.put(bill);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const all = await idbGetAll<Bill>(db, STORE_BILLS);
  return sortBillsNewestFirst(all);
}

export async function dbSaveDraft(draft: Bill): Promise<void> {
  const db = await openDatabase();
  await idbPut(db, STORE_META, { key: META_DRAFT, value: draft });
}

export async function dbSavePrefs(prefs: AppPreferences): Promise<void> {
  const db = await openDatabase();
  await idbPut(db, STORE_META, { key: META_PREFS, value: prefs });
}

export async function dbSetLastBackupAt(iso: string): Promise<void> {
  const db = await openDatabase();
  await idbPut(db, STORE_META, { key: META_LAST_BACKUP, value: iso });
}

export function createNewBillWithDefaults(defaultTax: TaxSettings): Bill {
  return createEmptyBill(defaultTax);
}

/**
 * Inspect real browser storage usage and persistence status (Safari/iOS aware).
 */
export async function getStorageHealth(
  engine: 'indexeddb' | 'localstorage'
): Promise<StorageHealth> {
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;
  const persistenceSupported =
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.persist === 'function';

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore unsupported storage manager APIs
  }

  return {
    engine,
    usageBytes,
    quotaBytes,
    persisted,
    persistenceSupported,
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore
  }
  return false;
}
