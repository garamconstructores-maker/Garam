import { Project } from '../types/portfolio';
import { PROJECTS } from '../data/portfolioData';
import { hasVariants, responsiveSrcSet, variantUrl } from './responsiveImage';

export interface PreloadImageOptions {
  fetchPriority?: 'high' | 'low' | 'auto';
  injectPreloadLink?: boolean;
  sizes?: string;
}

export interface PreloadBatchOptions extends PreloadImageOptions {
  respectSaveData?: boolean;
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

const preloadPromiseCache = new Map<string, Promise<boolean>>();
const preloadedSuccessSet = new Set<string>();

function isDataSaverActive(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;
  if (!conn) return false;
  return Boolean(conn.saveData) || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

function getResponsivePreloadSpec(
  canonicalUrl: string,
  _useAvif: boolean,
  sizes?: string
): { srcSet?: string; type?: string; sizes?: string } {
  const normalized = canonicalUrl.trim();
  const srcSet = responsiveSrcSet(normalized);
  if (!srcSet) return {};

  const resolvedSizes = sizes || '(max-width: 767px) 100vw, (max-width: 1440px) 50vw, 680px';
  return {
    srcSet,
    type: 'image/webp',
    sizes: resolvedSizes,
  };
}

function ensureHeadPreloadLink(
  url: string,
  fetchPriority: 'high' | 'low' | 'auto',
  responsive?: { srcSet?: string; type?: string; sizes?: string }
): void {
  if (typeof document === 'undefined' || !document.head) return;

  const existingLinks = document.head.querySelectorAll('link[rel="preload"][as="image"]');
  for (let i = 0; i < existingLinks.length; i += 1) {
    const link = existingLinks[i] as HTMLLinkElement;
    if (
      link.getAttribute('href') === url ||
      (responsive?.srcSet && link.getAttribute('imagesrcset') === responsive.srcSet)
    ) {
      return;
    }
  }

  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  if (responsive?.srcSet) {
    link.setAttribute('imagesrcset', responsive.srcSet);
  }
  if (responsive?.sizes) {
    link.setAttribute('imagesizes', responsive.sizes);
  }
  if (responsive?.type) {
    link.setAttribute('type', responsive.type);
  }
  link.setAttribute('fetchpriority', fetchPriority);
  link.setAttribute('referrerpolicy', 'no-referrer');
  document.head.appendChild(link);
}

/**
 * Extracts deduplicated primary featured image URLs for the first `count` projects.
 */
export function getFeaturedProjectImageUrls(
  projects: readonly Project[] = PROJECTS,
  count: number = 3
): string[] {
  if (count <= 0 || projects.length === 0) return [];

  const urls: string[] = [];
  const seen = new Set<string>();

  for (const project of projects.slice(0, count)) {
    const candidate = project.heroImage?.trim();
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    urls.push(candidate);
  }

  return urls;
}

let cachedAvifSupport: boolean | null = null;

function detectAvifSupport(): boolean {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas') as HTMLCanvasElement | undefined;
    if (!canvas || typeof canvas.toDataURL !== 'function') {
      return false;
    }
    cachedAvifSupport = canvas.toDataURL('image/avif').startsWith('data:image/avif');
    return cachedAvifSupport;
  } catch {
    return false;
  }
}

/**
 * Resolves the optimal format/width variant matching ResponsivePicture <source> selection.
 */
export function resolvePreferredCatalogUrl(url: string): string {
  const normalized = url.trim();
  if (!hasVariants(normalized)) {
    return normalized;
  }

  const hasViewportWidth =
    typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0;
  const dpr = typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number'
    ? window.devicePixelRatio
    : 1;
  const effectiveWidth = hasViewportWidth ? window.innerWidth * dpr : 1920;

  if (effectiveWidth <= 640) return variantUrl(normalized, 640);
  if (effectiveWidth <= 1280) return variantUrl(normalized, 1280);
  return normalized;
}

/**
 * Preloads and decodes a single image URL into the browser's cache once per session.
 */
export function preloadImage(
  url: string,
  options: PreloadImageOptions = {}
): Promise<boolean> {
  const normalizedUrl = url.trim();
  if (!normalizedUrl) return Promise.resolve(false);
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }

  const targetUrl = resolvePreferredCatalogUrl(normalizedUrl);
  const cached = preloadPromiseCache.get(targetUrl);
  if (cached) return cached;

  const { fetchPriority = 'high', injectPreloadLink = true, sizes } = options;
  const responsiveSpec = getResponsivePreloadSpec(normalizedUrl, detectAvifSupport(), sizes);

  if (injectPreloadLink) {
    ensureHeadPreloadLink(targetUrl, fetchPriority, responsiveSpec);
  }

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    if ('fetchPriority' in img) {
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = fetchPriority;
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) {
        preloadedSuccessSet.add(targetUrl);
        preloadedSuccessSet.add(normalizedUrl);
      }
      resolve(ok);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .catch(() => undefined)
          .finally(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onerror = () => {
      finish(false);
    };

    if (responsiveSpec.sizes) {
      img.sizes = responsiveSpec.sizes;
    }
    if (responsiveSpec.srcSet) {
      img.srcset = responsiveSpec.srcSet;
    }
    img.src = targetUrl;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .catch(() => undefined)
          .finally(() => finish(true));
      } else {
        finish(true);
      }
    }
  });

  preloadPromiseCache.set(targetUrl, promise);
  return promise;
}

/**
 * Preloads a list of image URLs concurrently while honoring Save-Data preferences.
 */
export async function preloadImages(
  urls: readonly string[],
  options: PreloadBatchOptions = {}
): Promise<boolean[]> {
  const { respectSaveData = true, ...imageOptions } = options;
  if (respectSaveData && isDataSaverActive()) {
    return urls.map(() => false);
  }

  const uniqueUrls = Array.from(new Set(urls.map((u) => u.trim()).filter(Boolean)));
  return Promise.all(uniqueUrls.map((url) => preloadImage(url, imageOptions)));
}

/**
 * Identifies and preloads the primary featured images of the first `count` catalog projects.
 */
export async function preloadFeaturedProjects(
  projects: readonly Project[] = PROJECTS,
  count: number = 3
): Promise<string[]> {
  const featuredUrls = getFeaturedProjectImageUrls(projects, count);
  if (featuredUrls.length === 0) return [];
  if (isDataSaverActive()) return featuredUrls;

  await Promise.all(
    featuredUrls.map((url, idx) =>
      preloadImage(url, {
        // Baja prioridad: se ejecuta en reposo y no debe adelantarse al hero.
        fetchPriority: 'low',
        injectPreloadLink: true,
        sizes:
          idx === 0
            ? '(max-width: 767px) 100vw, 1360px'
            : '(max-width: 767px) 100vw, (max-width: 1440px) 50vw, 680px',
      })
    )
  );

  return featuredUrls;
}

export function isImagePreloaded(url: string): boolean {
  const trimmed = url.trim();
  return (
    preloadedSuccessSet.has(trimmed) ||
    preloadedSuccessSet.has(resolvePreferredCatalogUrl(trimmed))
  );
}

export function resetPreloadCache(): void {
  preloadPromiseCache.clear();
  preloadedSuccessSet.clear();
}
