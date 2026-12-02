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

const ArchitecturalBlueprint: React.FC = () => (
  <svg
    className="hero-film__blueprint absolute inset-0 size-full text-[#d6b28d]"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
  >
    <g
      className="hero-blueprint__main"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    >
      <path pathLength={1} d="M535 654V408H797V328H1065V408H1196V654H535Z" />
      <path pathLength={1} d="M523 400H808V316H1077V398H1209" />
      <path pathLength={1} d="M797 329L680 390H535" />
      <path pathLength={1} d="M545 655H1202" />
      <path pathLength={1} d="M810 412V653M1074 410V654" />
      <path pathLength={1} d="M569 445H635V552H569ZM652 445H726V552H652Z" />
      <path pathLength={1} d="M847 436H900V506H847ZM921 436H979V506H921Z" />
      <path pathLength={1} d="M844 536H1028V589H844Z" />
      <path pathLength={1} d="M1095 445H1167V549H1095Z" />
    </g>
    <g
      className="hero-blueprint__details"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      opacity="0.72"
    >
      <path pathLength={1} d="M498 373V668M486 373H510M486 668H510M477 373H498M477 668H498" />
      <path pathLength={1} d="M522 694H1209M522 684V704M1209 684V704" />
      <path pathLength={1} d="M531 357H796M531 351V363M796 351V363" />
      <path pathLength={1} d="M1092 315V655M1080 315H1104M1080 655H1104" />
      <path pathLength={1} d="M575 568H631M658 568H721M849 520H1026M1098 562H1163" />
      <path pathLength={1} d="M733 382V398M745 382V398M757 382V398M769 382V398M781 382V398" />
    </g>
  </svg>
);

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
    className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#25225a] text-white sm:min-h-[calc(100svh-5rem)]"
  >
    <div className="hero-film absolute inset-0 z-0 overflow-hidden bg-[#25225a]" aria-hidden="true">
      <div className="hero-film__grid absolute inset-0" />
      <ResponsivePicture
        src={HERO_POSTER}
        webpSrcSet={HERO_SRCSET}
        alt=""
        sizes="100vw"
        fetchPriority="high"
        loading="eager"
        decoding="async"
        className="contents"
        imgClassName="hero-film__photo absolute inset-0 size-full object-cover object-center"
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
      <ArchitecturalBlueprint />
      <span className="hero-film__scanner" />
    </div>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-[#25225a]/95 via-[#25225a]/80 to-[#25225a]/30 lg:via-[#25225a]/75 lg:to-[#25225a]/10"
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#25225a]/85 via-transparent to-[#25225a]/30"
    />

    <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-4 pb-6 pt-7 sm:px-6 sm:pb-8 sm:pt-9 lg:px-8 lg:pb-10 lg:pt-10">
      <div className="flex items-center justify-end gap-4">
        <p className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-white/75 sm:block">
          Caracas <span aria-hidden="true">·</span> Galipán · Venezuela
        </p>
      </div>

      <div className="max-w-3xl py-8 sm:py-12 lg:py-14 xl:py-20">
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d6b28d] sm:text-xs">
            <span aria-hidden="true" className="h-px w-9 bg-[#d6b28d]" />
            Promoción · Gerencia · Construcción
          </p>
        </div>

        <HeadingTag
          id="homepage-hero-title"
          className="font-editorial editorial-title-display text-5xl font-normal text-white text-balance sm:text-6xl lg:text-7xl xl:text-[5.25rem]"
        >
          De la visión{' '}
          <span className="block italic text-[#d6b28d]">a la obra.</span>
        </HeadingTag>

        <p className="mt-6 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base lg:text-lg">
          Construimos los espacios donde habita la excelencia, integrando promoción,
          gerencia y construcción de principio a fin.
        </p>

        <div className="mt-8 flex flex-col gap-3 min-[400px]:flex-row sm:mt-9">
          <a
            href="#obras"
            onClick={(event) => {
              event.preventDefault();
              onOpenPresentation();
            }}
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-md bg-[#d6b28d] px-6 py-3 text-sm font-semibold text-[#25225a] transition-colors hover:bg-white focus-visible:outline-white whitespace-nowrap"
          >
            <span>Explorar proyectos</span>
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
          <button
            type="button"
            onClick={onOpenInquiry}
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-md border border-white/45 bg-[#25225a]/20 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-white whitespace-nowrap cursor-pointer"
          >
            <span>Hablemos de tu proyecto</span>
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-white/25 pt-4 sm:gap-6 sm:pt-5 md:flex-row md:items-end md:justify-between">
        <dl className="grid max-w-3xl flex-1 grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4 sm:gap-0">
          {HERO_STATS.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col gap-1 sm:border-r sm:border-white/20 sm:px-5 sm:first:pl-0 sm:last:border-r-0"
            >
              <dt className="order-2 text-[10px] leading-snug text-white/70 sm:text-xs">
                {stat.label}
              </dt>
              <dd className="order-1 font-editorial text-2xl leading-none text-white tabular-nums sm:text-3xl lg:text-4xl">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center justify-between gap-6 md:flex-col md:items-end md:justify-end">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/65 sm:text-[11px] md:text-right">
            Obra en portada
            <span className="mt-0.5 block font-medium tracking-[0.1em] text-white/95">
              Casa 33 · Altamira, Caracas
            </span>
          </p>
          <a
            href="#obras"
            className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80 transition-colors hover:text-white whitespace-nowrap"
          >
            <span className="hidden sm:inline">Baja para explorar</span>
            <ArrowDown aria-hidden="true" className="size-4" />
          </a>
        </div>
      </div>
    </div>
  </section>
  );
};

export default HomepageHero;
