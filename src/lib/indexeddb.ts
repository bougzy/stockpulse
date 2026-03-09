'use client';

import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'stockpulse-offline';
const DB_VERSION = 1;

interface OfflineDB {
  pendingActions: {
    key: string;
    value: {
      id: string;
      url: string;
      method: string;
      body: string;
      timestamp: number;
    };
  };
  cachedData: {
    key: string;
    value: {
      key: string;
      data: unknown;
      timestamp: number;
    };
  };
  companyBranding: {
    key: string;
    value: {
      key: string;
      name: string;
      logo?: string;
      zones: string[];
    };
  };
}

let dbPromise: Promise<IDBPDatabase<OfflineDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<OfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pendingActions')) {
          db.createObjectStore('pendingActions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('cachedData')) {
          db.createObjectStore('cachedData', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('companyBranding')) {
          db.createObjectStore('companyBranding', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function addPendingAction(action: {
  url: string;
  method: string;
  body: string;
}) {
  const db = await getDB();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await db.put('pendingActions', {
    id,
    ...action,
    timestamp: Date.now(),
  });
  return id;
}

export async function getPendingActions() {
  const db = await getDB();
  return db.getAll('pendingActions');
}

export async function removePendingAction(id: string) {
  const db = await getDB();
  await db.delete('pendingActions', id);
}

export async function syncPendingActions() {
  const actions = await getPendingActions();
  const results: { id: string; success: boolean }[] = [];

  for (const action of actions) {
    try {
      const res = await fetch(action.url, {
        method: action.method,
        headers: { 'Content-Type': 'application/json' },
        body: action.body,
      });
      if (res.ok) {
        await removePendingAction(action.id);
        results.push({ id: action.id, success: true });
      } else {
        results.push({ id: action.id, success: false });
      }
    } catch {
      results.push({ id: action.id, success: false });
    }
  }

  return results;
}

export async function cacheData(key: string, data: unknown) {
  const db = await getDB();
  await db.put('cachedData', { key, data, timestamp: Date.now() });
}

export async function getCachedData<T>(key: string, maxAge?: number): Promise<T | null> {
  const db = await getDB();
  const entry = await db.get('cachedData', key);
  if (!entry) return null;
  if (maxAge && Date.now() - entry.timestamp > maxAge) {
    await db.delete('cachedData', key);
    return null;
  }
  return entry.data as T;
}

export async function saveCompanyBranding(branding: {
  name: string;
  logo?: string;
  zones: string[];
}) {
  const db = await getDB();
  await db.put('companyBranding', { key: 'company', ...branding });
}

export async function getCompanyBranding() {
  const db = await getDB();
  return db.get('companyBranding', 'company');
}
