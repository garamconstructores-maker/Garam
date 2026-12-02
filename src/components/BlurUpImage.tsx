import React, { useState, useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { ResponsivePicture } from './ResponsivePicture';

interface BlurUpImageProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  avifSrc?: string;
  webpSrc?: string;
  sizes?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  className?: string;
  imgClassName?: string;
  style?: React.CSSProperties;
  rootMargin?: string;
  showPlaceholder?: boolean;
  onLoadStateChange?: (loaded: boolean) => void;
}

export const BlurUpImage: React.FC<BlurUpImageProps> = ({
  src,
  alt,
  fallbackSrc,
  avifSrc,
  webpSrc,
  sizes,
  loading = 'lazy',
  fetchPriority = 'auto',
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover object-center',
  style,
  rootMargin = '280px 0px',
  showPlaceholder = true,
  onLoadStateChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const [isInView, setIsInView] = useState<boolean>(loading === 'eager');
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Proximity-based lazy activation via IntersectionObserver
  useEffect(() => {
    if (loading === 'eager') {
      setIsInView(true);
      return;
    }

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setIsInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, rootMargin]);

  // Reset loaded state when src changes and handle already-cached images cleanly
  useEffect(() => {
    if (!isInView) return;

    let cancelled = false;
    const img = imgRef.current;

    if (img && img.complete && img.naturalWidth > 0) {
      if (shouldReduceMotion) {
        setIsLoaded(true);
      } else if (typeof img.decode === 'function') {
        img
          .decode()
          .catch(() => undefined)
          .finally(() => {
            if (!cancelled) setIsLoaded(true);
          });
      } else {
        setIsLoaded(true);
      }
      return () => {
        cancelled = true;
      };
    }

    setIsLoaded(false);
    return () => {
      cancelled = true;
    };
  }, [src, isInView, shouldReduceMotion]);

  useEffect(() => {
    onLoadStateChange?.(isLoaded);
  }, [isLoaded, onLoadStateChange]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const img = e.currentTarget;
    if (shouldReduceMotion) {
      setIsLoaded(true);
      return;
    }

    if (typeof img.decode === 'function') {
      img
        .decode()
        .catch(() => undefined)
        .finally(() => {
          setIsLoaded(true);
        });
    } else {
      setIsLoaded(true);
    }
  };

  const handleError = () => {
    setIsLoaded(true);
  };

  const transitionClasses = shouldReduceMotion
    ? 'transition-opacity duration-150 ease-out'
    : `transition-[opacity,filter,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isLoaded ? '' : 'will-change-[opacity,filter,transform]'
      }`;

  const visualStateClasses = isLoaded
    ? 'opacity-100 blur-0 scale-100'
    : shouldReduceMotion
      ? 'opacity-0'
      : 'opacity-0 blur-xl scale-[1.06]';

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      {showPlaceholder && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0d1527] via-[#132038] to-[#1a2b4a] transition-opacity ${
            shouldReduceMotion ? 'duration-150' : 'duration-700 ease-out'
          } ${isLoaded ? 'opacity-0' : 'opacity-100'}`}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 78% 22%, rgba(196, 138, 90, 0.14), transparent 56%)',
            }}
          />
          <div className="absolute inset-4 rounded-lg border border-white/[0.05]" />
        </div>
      )}

      {isInView && (
        <ResponsivePicture
          imgRef={imgRef}
          src={src}
          alt={alt}
          fallbackSrc={fallbackSrc}
          avifSrc={avifSrc}
          webpSrc={webpSrc}
          sizes={sizes}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          onLoad={handleLoad}
          onError={handleError}
          style={style}
          className="block w-full h-full"
          imgClassName={`${imgClassName} ${transitionClasses} ${visualStateClasses}`}
        />
      )}
    </div>
  );
};
