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
// Sin la variante -8k (1,8 MB): en pantallas 2x el navegador la elegía para el hero.
// Debe coincidir con imagesrcset del <link rel="preload"> de index.html.
const HERO_SRCSET =
  '/obras/quinta-san-francisco/qsf-02-atardecer-terraza-640.webp 640w, /obras/quinta-san-francisco/qsf-02-atardecer-terraza-1280.webp 1280w, /obras/quinta-san-francisco/qsf-02-atardecer-terraza.webp 1920w';

const HERO_STATS = [
  { value: String(PROJECTS.length), label: 'obras en portafolio' },
  { value: '+25k', label: 'm² construidos' },
  { value: '15+', label: 'años de trayectoria' },
  // Cifra calculada desde el portafolio (antes "100% rigor técnico", que no es una métrica).
  { value: String(PROJECTS.filter((p) => p.status === 'Ejecutado').length), label: 'obras ejecutadas' },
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
      className="relative isolate -mt-16 flex min-h-[100svh] flex-col justify-end overflow-hidden bg-[#0d1527] text-white sm:-mt-20"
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
              className="liquid-glass liquid-glass--copper inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-6 py-3 text-sm font-semibold text-white transition-all active:scale-[0.98] focus-visible:outline-white whitespace-nowrap"
            >
              <span>Explorar portafolio</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
            <button
              type="button"
              onClick={onOpenInquiry}
              className="inline-flex min-h-11 items-center justify-center gap-2 border-b border-white/45 px-1 py-2 text-sm font-medium text-white/90 transition-colors hover:border-[#d6b28d] hover:text-[#d6b28d] focus-visible:outline-white whitespace-nowrap cursor-pointer"
            >
              <span>Solicitar estudio de factibilidad</span>
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        {/* Colofón del hero: cifras y crédito de portada como franja tipográfica (sin vidrio) */}
        <div className="flex flex-col gap-5 border-t border-white/25 pt-4 sm:pt-5 md:flex-row md:items-center md:justify-between">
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

          <div className="flex items-center justify-end md:pl-6">

            <a
              href="#obras"
              aria-label="Bajar al portafolio de obras"
              className="liquid-glass flex size-10 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:text-[#d6b28d]"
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
