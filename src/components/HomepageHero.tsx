import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import { resolveMediaUrl } from '../config';
import { ResponsivePicture } from './ResponsivePicture';

interface HomepageHeroProps {
  onOpenPresentation: () => void;
  onOpenInquiry: () => void;
  isPageHeading?: boolean;
}

const HERO_POSTER = '/obras/quinta-san-francisco/qsf-02-atardecer-terraza.webp';
const HERO_VIDEO_LOOP = '/obras/hero/garam-hero-loop.mp4';
const HERO_SRCSET =
  '/obras/quinta-san-francisco/qsf-02-atardecer-terraza-1280.webp 1280w, /obras/quinta-san-francisco/qsf-02-atardecer-terraza.webp 1920w, /obras/quinta-san-francisco/qsf-02-atardecer-terraza-8k.webp 3600w';

const HERO_STATS = [
  { value: String(PROJECTS.length), label: 'obras en portafolio' },
  { value: '+25k', label: 'm² construidos' },
  { value: '15+', label: 'años de trayectoria' },
  { value: '100%', label: 'rigor técnico' },
];

export const HomepageHero: React.FC<HomepageHeroProps> = ({
  onOpenPresentation,
  onOpenInquiry,
  isPageHeading = true,
}) => {
  const HeadingTag = isPageHeading ? 'h1' : 'p';
  const [enableDesktopVideo, setEnableDesktopVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const noReducedMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    if (isDesktop && noReducedMotion) {
      setEnableDesktopVideo(true);
    }
  }, []);

  return (
    <section
      id="inicio"
      aria-labelledby="homepage-hero-title"
      className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col justify-end overflow-hidden bg-[#0d1527] text-white sm:min-h-[calc(100svh-5rem)]"
    >
      {/* Full-Bleed 4K Architectural Photography & Desktop Video Loop */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#0d1527]" aria-hidden="true">
        <ResponsivePicture
          src={HERO_POSTER}
          webpSrcSet={HERO_SRCSET}
          alt=""
          sizes="100vw"
          fetchPriority="high"
          loading="eager"
          decoding="async"
          className="contents"
          imgClassName="absolute inset-0 size-full object-cover object-center"
        />
        {enableDesktopVideo && (
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={HERO_POSTER}
            onCanPlay={() => setVideoReady(true)}
            onError={() => setEnableDesktopVideo(false)}
            className={`absolute inset-0 size-full object-cover object-center transition-opacity duration-1000 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <source src={resolveMediaUrl(HERO_VIDEO_LOOP)} type="video/mp4" />
          </video>
        )}
      </div>

      {/* Cinematic Bottom-Weighted Vignette — keeps upper architecture unobstructed */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#0d1527]/92 via-[#0d1527]/42 to-[#0d1527]/22"
      />

      {/* Editorial Content Anchored to Lower Third */}
      <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 pb-6 pt-24 sm:gap-9 sm:px-6 sm:pb-8 sm:pt-32 lg:px-8 lg:pb-10 lg:pt-40">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="max-w-3xl">
            <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#d6b28d] sm:text-xs">
              <span aria-hidden="true" className="h-px w-8 bg-[#d6b28d]" />
              <span>Promoción · Gerencia · Construcción</span>
              <span aria-hidden="true" className="hidden text-white/40 sm:inline">
                /
              </span>
              <span className="text-white/75">Caracas &amp; Galipán</span>
            </p>

            <HeadingTag
              id="homepage-hero-title"
              className="font-editorial editorial-title-display text-5xl font-normal leading-[0.95] text-white text-balance sm:text-6xl lg:text-7xl xl:text-[5.25rem]"
            >
              De la visión{' '}
              <span className="block italic text-[#d6b28d]">a la obra.</span>
            </HeadingTag>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:mt-5 sm:text-base lg:text-lg">
              Construimos los espacios donde habita la excelencia, integrando promoción,
              gerencia y construcción de principio a fin.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-5 lg:shrink-0 lg:pb-1">
            <a
              href="#obras"
              onClick={(event) => {
                event.preventDefault();
                onOpenPresentation();
              }}
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-md bg-[#d6b28d] px-6 py-3 text-sm font-semibold text-[#0d1527] shadow-lg shadow-black/25 transition-colors hover:bg-white focus-visible:outline-white whitespace-nowrap"
            >
              <span>Explorar portafolio</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
            <button
              type="button"
              onClick={onOpenInquiry}
              className="inline-flex min-h-11 items-center justify-center gap-2 border-b border-white/45 px-1 py-2 text-sm font-medium text-white/90 transition-colors hover:border-[#d6b28d] hover:text-[#d6b28d] focus-visible:outline-white whitespace-nowrap cursor-pointer"
            >
              <span>Agendar reunión privada</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        {/* Frosted Architectural Metrics & Accurate Cover Credit Bar */}
        <div className="flex flex-col gap-5 rounded-lg border border-white/15 bg-[#0d1527]/65 px-4 py-4 backdrop-blur-md sm:px-6 sm:py-5 md:flex-row md:items-center md:justify-between">
          <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 sm:gap-0">
            {HERO_STATS.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col gap-1 sm:border-r sm:border-white/15 sm:px-5 sm:first:pl-0 sm:last:border-r-0"
              >
                <dt className="order-2 text-xs leading-snug text-white/75">
                  {stat.label}
                </dt>
                <dd className="order-1 font-editorial text-2xl leading-none text-white tabular-nums sm:text-3xl lg:text-[2rem]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex items-center justify-between gap-5 border-t border-white/15 pt-3.5 md:border-t-0 md:border-l md:pl-6 md:pt-0">
            <p className="text-xs text-white/70 md:text-right">
              <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#d6b28d]">
                {videoReady ? 'Reel de obras' : 'Obra en portada'}
              </span>
              <span className="mt-0.5 block font-medium text-white/95">
                {videoReady
                  ? 'Portafolio GARAM · Caracas & Galipán'
                  : 'Quinta San Francisco · Caracas'}
              </span>
            </p>
            <a
              href="#obras"
              aria-label="Bajar al portafolio de obras"
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/25 text-white/85 transition-colors hover:border-[#d6b28d] hover:text-[#d6b28d]"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HomepageHero;
