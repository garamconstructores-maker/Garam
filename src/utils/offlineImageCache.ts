import { Project } from '../types/portfolio';
import { PROJECTS } from '../data/portfolioData';
import { resolvePreferredCatalogUrl } from './imagePreload';

const DB_NAME = 'garam-offline-reading';
const DB_VERSION = 1;
const IMAGE_STORE = 'imageBlobs';
const PROJECT_STORE = 'visitedProjects';
const MAX_CACHED_IMAGES = 120;

export interface CachedImageRecord {
  url: string;
  resolvedUrl: string;
  mimeType: string;
  size: number;
  blob: Blob;
  cachedAt: number;
}

export interface VisitedProjectRecord {
  id: string;
  title: string;
  category: string;
  location: string;
  heroImage: string;
  imageUrls: string[];
  visitedAt: number;
}

export interface OfflineProjectSummary {
  project: Project;
  visited: boolean;
  visitedAt: number;
  cachedImagesCount: number;
  totalImagesCount: number;
}

export interface OfflineLibrarySnapshot {
  visitedProjects: OfflineProjectSummary[];
  cachedOnlyProjects: OfflineProjectSummary[];
  totalCachedImages: number;
  totalBytes: number;
}

const objectUrlCache = new Map<string, string>();
const sessionCachedUrls = new Set<string>();
const inFlightCachePromises = new Map<string, Promise<boolean>>();
const subscribers = new Set<() => void>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function notifySubscribers(): void {
  for (const listener of subscribers) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeOfflineCache(listener: () => void): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

/**
 * Normalizes a local or same-origin URL into a stable IndexedDB cache key.
 */
export function normalizeCatalogCacheKey(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (trimmed.startsWith(window.location.origin)) {
      return trimmed.slice(window.location.origin.length) || '/';
    }
  }

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/obras/')) {
        return parsed.pathname;
      }
    }
  } catch {
    // Fall back to trimmed string
  }

  return trimmed;
}

/**
 * Extracts all unique image URLs associated with a project (hero + gallery + comparisons).
 */
export function extractProjectImageUrls(project: Project): string[] {
  const urls = new Set<string>();
  const add = (candidate?: string) => {
    const normalized = candidate ? normalizeCatalogCacheKey(candidate) : '';
    if (normalized && !normalized.startsWith('data:') && !normalized.startsWith('blob:')) {
      urls.add(normalized);
    }
  };

  add(project.heroImage);
  for (const media of project.gallery) {
    add(media.url);
    add(media.beforeUrl);
    add(media.afterUrl);
  }

  return Array.from(urls);
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IMAGE_STORE)) {
          const imageStore = db.createObjectStore(IMAGE_STORE, { keyPath: 'url' });
          imageStore.createIndex('cachedAt', 'cachedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(PROJECT_STORE)) {
          const projectStore = db.createObjectStore(PROJECT_STORE, { keyPath: 'id' });
          projectStore.createIndex('visitedAt', 'visitedAt', { unique: false });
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
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function runIdbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function trimImageStoreIfNeeded(db: IDBDatabase): Promise<void> {
  try {
    const tx = db.transaction(IMAGE_STORE, 'readwrite');
    const store = tx.objectStore(IMAGE_STORE);
    const records = (await runIdbRequest(store.getAll())) as CachedImageRecord[];
    if (records.length <= MAX_CACHED_IMAGES) return;

    records.sort((a, b) => a.cachedAt - b.cachedAt);
    const excess = records.length - MAX_CACHED_IMAGES;
    for (let i = 0; i < excess; i += 1) {
      const evictedUrl = records[i].url;
      store.delete(evictedUrl);
      sessionCachedUrls.delete(evictedUrl);
      const existingObjUrl = objectUrlCache.get(evictedUrl);
      if (existingObjUrl) {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          try {
            URL.revokeObjectURL(existingObjUrl);
          } catch {
            // Ignore revoke error
          }
        }
        objectUrlCache.delete(evictedUrl);
      }
    }
  } catch {
    // Non-fatal eviction error
  }
}

export function peekCachedImageObjectUrl(url: string): string | null {
  const key = normalizeCatalogCacheKey(url);
  if (!key) return null;
  return objectUrlCache.get(key) ?? null;
}

/**
 * Fetches an image binary (preferring the browser HTTP cache) and stores its Blob in IndexedDB.
 */
export async function cacheImageInIndexedDB(
  canonicalUrl: string,
  fetchedVariantUrl?: string
): Promise<boolean> {
  const key = normalizeCatalogCacheKey(canonicalUrl);
  if (!key || key.startsWith('data:') || key.startsWith('blob:')) return false;
  if (typeof fetch === 'undefined' || typeof indexedDB === 'undefined') return false;
  if (sessionCachedUrls.has(key)) return true;

  const existingPromise = inFlightCachePromises.get(key);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const db = await openOfflineDb();
      if (!db) return false;

      // Skip re-fetching if IndexedDB already holds this key cleanly
      const readTx = db.transaction(IMAGE_STORE, 'readonly');
      const existingRecord = (await runIdbRequest(
        readTx.objectStore(IMAGE_STORE).get(key)
      )) as CachedImageRecord | undefined;

      if (existingRecord?.blob && existingRecord.blob.size > 0) {
        sessionCachedUrls.add(key);
        if (!objectUrlCache.has(key) && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          objectUrlCache.set(key, URL.createObjectURL(existingRecord.blob));
        }
        return true;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return false;
      }

      const targetFetchUrl = (fetchedVariantUrl || resolvePreferredCatalogUrl(key)).trim();
      const response = await fetch(targetFetchUrl, {
        cache: 'force-cache',
        credentials: 'same-origin',
      });

      if (!response.ok) return false;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) return false;

      const blob = await response.blob();
      if (!blob || blob.size === 0) return false;

      const record: CachedImageRecord = {
        url: key,
        resolvedUrl: normalizeCatalogCacheKey(targetFetchUrl),
        mimeType: blob.type || contentType,
        size: blob.size,
        blob,
        cachedAt: Date.now(),
      };

      const writeTx = db.transaction(IMAGE_STORE, 'readwrite');
      await runIdbRequest(writeTx.objectStore(IMAGE_STORE).put(record));
      await trimImageStoreIfNeeded(db);

      sessionCachedUrls.add(key);
      if (!objectUrlCache.has(key) && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        objectUrlCache.set(key, URL.createObjectURL(blob));
      }
      notifySubscribers();
      return true;
    } catch {
      return false;
    } finally {
      inFlightCachePromises.delete(key);
    }
  })();

  inFlightCachePromises.set(key, task);
  return task;
}

/**
 * Resolves a cached IndexedDB Blob into an object URL for offline image rendering.
 */
export async function getCachedImageObjectUrl(url: string): Promise<string | null> {
  const key = normalizeCatalogCacheKey(url);
  if (!key) return null;

  const memoized = objectUrlCache.get(key);
  if (memoized) return memoized;

  const db = await openOfflineDb();
  if (!db) return null;

  try {
    const tx = db.transaction(IMAGE_STORE, 'readonly');
    const record = (await runIdbRequest(
      tx.objectStore(IMAGE_STORE).get(key)
    )) as CachedImageRecord | undefined;

    if (!record?.blob || record.blob.size === 0) return null;
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }

    const objectUrl = URL.createObjectURL(record.blob);
    objectUrlCache.set(key, objectUrl);
    sessionCachedUrls.add(key);
    return objectUrl;
  } catch {
    return null;
  }
}

/**
 * Records a visited project and persists its full image set into IndexedDB for offline reading.
 */
export async function cacheVisitedProject(project: Project): Promise<void> {
  const imageUrls = extractProjectImageUrls(project);
  const db = await openOfflineDb();
  if (!db) return;

  try {
    const record: VisitedProjectRecord = {
      id: project.id,
      title: project.title,
      category: project.category,
      location: project.location,
      heroImage: normalizeCatalogCacheKey(project.heroImage),
      imageUrls,
      visitedAt: Date.now(),
    };

    const tx = db.transaction(PROJECT_STORE, 'readwrite');
    await runIdbRequest(tx.objectStore(PROJECT_STORE).put(record));
    notifySubscribers();

    // Pre-cache all gallery & comparison assets in small batches while online
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      for (const imageUrl of imageUrls) {
        await cacheImageInIndexedDB(imageUrl);
      }
    }
  } catch {
    // Non-fatal persistence failure
  }
}

/**
 * Summarizes visited projects and cached images currently available in IndexedDB.
 */
export async function getOfflineLibrarySnapshot(
  allProjects: readonly Project[] = PROJECTS
): Promise<OfflineLibrarySnapshot> {
  const empty: OfflineLibrarySnapshot = {
    visitedProjects: [],
    cachedOnlyProjects: [],
    totalCachedImages: 0,
    totalBytes: 0,
  };

  const db = await openOfflineDb();
  if (!db) return empty;

  try {
    const tx = db.transaction([IMAGE_STORE, PROJECT_STORE], 'readonly');
    const [imageRecords, visitedRecords] = await Promise.all([
      runIdbRequest(tx.objectStore(IMAGE_STORE).getAll()) as Promise<CachedImageRecord[]>,
      runIdbRequest(tx.objectStore(PROJECT_STORE).getAll()) as Promise<VisitedProjectRecord[]>,
    ]);

    const cachedImageMap = new Map<string, CachedImageRecord>();
    let totalBytes = 0;
    for (const img of imageRecords) {
      cachedImageMap.set(img.url, img);
      totalBytes += img.size || img.blob?.size || 0;
    }

    const visitedById = new Map<string, VisitedProjectRecord>();
    for (const v of visitedRecords) {
      visitedById.set(v.id, v);
    }

    const visitedProjects: OfflineProjectSummary[] = [];
    const cachedOnlyProjects: OfflineProjectSummary[] = [];

    for (const project of allProjects) {
      const urls = extractProjectImageUrls(project);
      let cachedCount = 0;
      for (const u of urls) {
        if (cachedImageMap.has(u)) cachedCount += 1;
      }

      const visitedRecord = visitedById.get(project.id);
      if (visitedRecord) {
        visitedProjects.push({
          project,
          visited: true,
          visitedAt: visitedRecord.visitedAt,
          cachedImagesCount: cachedCount,
          totalImagesCount: urls.length,
        });
      } else if (cachedCount > 0) {
        cachedOnlyProjects.push({
          project,
          visited: false,
          visitedAt: 0,
          cachedImagesCount: cachedCount,
          totalImagesCount: urls.length,
        });
      }
    }

    visitedProjects.sort((a, b) => b.visitedAt - a.visitedAt);

    return {
      visitedProjects,
      cachedOnlyProjects,
      totalCachedImages: imageRecords.length,
      totalBytes,
    };
  } catch {
    return empty;
  }
}

export async function clearOfflineCache(): Promise<void> {
  sessionCachedUrls.clear();
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    for (const objectUrl of objectUrlCache.values()) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore revoke error
      }
    }
  }
  objectUrlCache.clear();

  const db = await openOfflineDb();
  if (!db) {
    notifySubscribers();
    return;
  }

  try {
    const tx = db.transaction([IMAGE_STORE, PROJECT_STORE], 'readwrite');
    await Promise.all([
      runIdbRequest(tx.objectStore(IMAGE_STORE).clear()),
      runIdbRequest(tx.objectStore(PROJECT_STORE).clear()),
    ]);
  } catch {
    // Ignore clear error
  } finally {
    notifySubscribers();
  }
}
