import React, { useState, useEffect } from 'react';
import { ARCHITECTURAL_FALLBACK_SVG, handleImageError } from '../utils/imageFallback';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  cacheImageInIndexedDB,
  getCachedImageObjectUrl,
  peekCachedImageObjectUrl,
} from '../utils/offlineImageCache';

export interface ResponsivePictureProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  avifSrc?: string;
  webpSrc?: string;
  avifSrcSet?: string;
  webpSrcSet?: string;
  sizes?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  className?: string;
  imgClassName?: string;
  style?: React.CSSProperties;
  imgRef?: React.Ref<HTMLImageElement>;
  onLoad?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  onError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
}

interface DerivedSources {
  avifSrcSet?: string;
  webpSrcSet?: string;
}

/**
 * Derives responsive AVIF & WebP source sets for local catalog assets under /obras/.
 * Leaves external URLs, data URIs, and 8K master assets untouched to avoid invalid requests.
 */
export function deriveCatalogPictureSources(
  src: string,
  explicitAvifSrc?: string,
  explicitWebpSrc?: string,
  explicitAvifSrcSet?: string,
  explicitWebpSrcSet?: string
): DerivedSources {
  if (explicitAvifSrcSet || explicitWebpSrcSet || explicitAvifSrc || explicitWebpSrc) {
    return {
      avifSrcSet: explicitAvifSrcSet || explicitAvifSrc,
      webpSrcSet: explicitWebpSrcSet || explicitWebpSrc,
    };
  }

  const trimmed = src.trim();
  const webpSrcSet = responsiveSrcSet(trimmed);
  if (!webpSrcSet) {
    return {};
  }

  return { webpSrcSet };
}

export const ResponsivePicture: React.FC<ResponsivePictureProps> = ({
  src,
  alt,
  fallbackSrc,
  avifSrc,
  webpSrc,
  avifSrcSet,
  webpSrcSet,
  sizes = '(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 960px',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
  className = 'block w-full h-full',
  imgClassName = 'w-full h-full object-cover object-center',
  style,
  imgRef,
  onLoad,
  onError,
}) => {
  const isOnline = useOnlineStatus();
  const [sourceFailed, setSourceFailed] = useState(false);
  const [offlineBlobUrl, setOfflineBlobUrl] = useState<string | null>(() =>
    !isOnline ? peekCachedImageObjectUrl(src) : null
  );

  // When src changes or device goes offline, proactively resolve cached IndexedDB Blob URL
  useEffect(() => {
    let cancelled = false;
    setSourceFailed(false);

    if (isOnline) {
      setOfflineBlobUrl(null);
      return () => {
        cancelled = true;
      };
    }

    const immediate = peekCachedImageObjectUrl(src);
    if (immediate) {
      setOfflineBlobUrl(immediate);
      return () => {
        cancelled = true;
      };
    }

    setOfflineBlobUrl(null);
    void getCachedImageObjectUrl(src).then((resolved) => {
      if (!cancelled && resolved) {
        setOfflineBlobUrl(resolved);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src, isOnline]);

  const useOfflineBlob = Boolean(offlineBlobUrl);
  const derived =
    sourceFailed || useOfflineBlob
      ? {}
      : deriveCatalogPictureSources(
          src,
          avifSrc,
          webpSrc,
          avifSrcSet,
          webpSrcSet
        );

  const handleImgLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const activeSrc = e.currentTarget.currentSrc || src;
    if (
      activeSrc &&
      !activeSrc.startsWith('blob:') &&
      !activeSrc.startsWith('data:') &&
      isOnline
    ) {
      const schedule =
        typeof window !== 'undefined' && 'requestIdleCallback' in window
          ? (cb: () => void) =>
              (window as Window & { requestIdleCallback: (fn: () => void) => number }).requestIdleCallback(cb)
          : (cb: () => void) => window.setTimeout(cb, 120);

      schedule(() => {
        void cacheImageInIndexedDB(src, activeSrc);
      });
    }
    onLoad?.(e);
  };

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const currentImg = e.currentTarget;

    if (!offlineBlobUrl && !sourceFailed) {
      void getCachedImageObjectUrl(src).then((cachedUrl) => {
        if (cachedUrl) {
          setOfflineBlobUrl(cachedUrl);
          return;
        }
        setSourceFailed(true);
        if (fallbackSrc && currentImg.src !== fallbackSrc) {
          currentImg.src = fallbackSrc;
        } else {
          currentImg.src = ARCHITECTURAL_FALLBACK_SVG;
        }
        onError?.(e);
      });
      return;
    }

    if (!sourceFailed) {
      setSourceFailed(true);
      if (fallbackSrc && currentImg.src !== fallbackSrc) {
        currentImg.src = fallbackSrc;
      } else {
        handleImageError(e, fallbackSrc || ARCHITECTURAL_FALLBACK_SVG);
      }
    } else {
      handleImageError(e, fallbackSrc || ARCHITECTURAL_FALLBACK_SVG);
    }
    onError?.(e);
  };

  const resolvedImgSrc = offlineBlobUrl
    ? offlineBlobUrl
    : sourceFailed
      ? fallbackSrc || ARCHITECTURAL_FALLBACK_SVG
      : src;

  return (
    <picture className={className}>
      {derived.avifSrcSet && (
        <source
          type="image/avif"
          srcSet={derived.avifSrcSet}
          sizes={sizes}
        />
      )}
      {derived.webpSrcSet && (
        <source
          type="image/webp"
          srcSet={derived.webpSrcSet}
          sizes={sizes}
        />
      )}
      <img
        ref={imgRef}
        src={resolvedImgSrc}
        sizes={derived.webpSrcSet || derived.avifSrcSet ? sizes : undefined}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        referrerPolicy="no-referrer"
        onLoad={handleImgLoad}
        onError={handleImgError}
        style={{
          imageRendering: '-webkit-optimize-contrast',
          ...style,
        }}
        className={imgClassName}
      />
    </picture>
  );
};
