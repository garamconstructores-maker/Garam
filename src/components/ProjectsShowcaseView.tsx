import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Play } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import { Project } from '../types/portfolio';
import { isRenderUrl } from '../utils/mediaKind';
import { BlurUpImage } from './BlurUpImage';

export interface ProjectsShowcaseViewProps {
  /** Obras ya filtradas. El catálogo remonta la vista (key) al cambiar los filtros. */
  projects: Project[];
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
}

const PAGE_SIZE = 5;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const getVideoCount = (p: Project) => p.gallery.filter((m) => m.type === 'video').length;
const pad = (n: number) => String(n).padStart(2, '0');
const formatProjectIndex = (id: string) => {
  const idx = PROJECTS.findIndex((p) => p.id === id);
  return pad(idx >= 0 ? idx + 1 : 1);
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const NAV_BUTTON =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-brand-stone bg-transparent text-brand-ink transition-all duration-200 hover:border-brand-copper hover:bg-brand-ink hover:text-white active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:bg-brand-copper dark:hover:text-[#0d1527]';

/**
 * Vista Galería (principal): acordeón horizontal de paneles fotográficos a sangre, con títulos
 * verticales en los lomos, expansión al pasar el cursor o enfocar, paginación de cinco obras con
 * deslizamiento direccional y raíl de capítulos. Sin framer-motion: transiciones CSS y Web
 * Animations API (solo en cliente, tras la hidratación).
 */
export const ProjectsShowcaseView: React.FC<ProjectsShowcaseViewProps> = ({
  projects,
  onSelectProject,
  onPrefetchProject,
}) => {
  const [page, setPage] = useState(1);
  const [direction, setDirection] = useState(1);
  const [activeId, setActiveId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const totalPages = Math.max(1, Math.ceil(projects.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = projects.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const active = visible.find((p) => p.id === activeId) ?? visible[0] ?? null;
  const activePosition = active ? projects.findIndex((p) => p.id === active.id) + 1 : 0;

  // Deslizamiento direccional al cambiar de página (equivalente al AnimatePresence original).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const el = trackRef.current;
    if (!el?.animate) return;
    const reduce = prefersReducedMotion();
    el.animate(
      reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: `translateX(${direction > 0 ? 48 : -48}px)` },
            { opacity: 1, transform: 'translateX(0)' },
          ],
      { duration: reduce ? 120 : 440, easing: EASE }
    );
  }, [safePage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Contador de la obra activa: sube suavemente al cambiar.
  const activeKey = active?.id;
  const counterMounted = useRef(false);
  useEffect(() => {
    if (!counterMounted.current) {
      counterMounted.current = true;
      return;
    }
    const el = counterRef.current;
    if (!el?.animate) return;
    const reduce = prefersReducedMotion();
    el.animate(
      reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
      { duration: reduce ? 100 : 220, easing: EASE }
    );
  }, [activeKey]);

  if (!active) return null;

  const goToPage = (target: number) => {
    const clamped = Math.max(1, Math.min(totalPages, target));
    if (clamped === safePage) return;
    setDirection(clamped > safePage ? 1 : -1);
    setPage(clamped);
    setActiveId(null);
  };

  const activate = (project: Project) => {
    setActiveId(project.id);
    onPrefetchProject?.();
  };

  return (
    <div className="space-y-5">
      <div data-curtain className="relative overflow-hidden">
        <div
          ref={trackRef}
          className="flex flex-col gap-2.5 lg:h-[min(72vh,680px)] lg:flex-row xl:h-[min(76vh,760px)]"
        >
          {visible.map((project, i) => {
            const isActive = project.id === active.id;
            const videoCount = getVideoCount(project);
            const projectNum = formatProjectIndex(project.id);
            // Solo la primera página es visible al cargar: el resto entra perezoso.
            const eager = safePage === 1;

            return (
              <article
                key={project.id}
                onMouseEnter={() => activate(project)}
                className={`group relative overflow-hidden rounded-xl border bg-[#0d1527] will-change-[flex-grow,height] transition-[flex-grow,height,border-color,box-shadow] duration-700 ease-garam motion-reduce:transition-colors motion-reduce:duration-200 ${
                  isActive
                    ? 'h-[440px] border-brand-copper/75 shadow-xl shadow-black/20 sm:h-[520px] lg:h-full lg:flex-[5.2]'
                    : 'h-[72px] border-brand-stone/60 hover:border-brand-copper/50 sm:h-[78px] lg:h-full lg:flex-[1] dark:border-brand-stone'
                }`}
              >
                {/* Fotografía a sangre con escala fluida */}
                <div className="absolute inset-0 overflow-hidden">
                  <BlurUpImage
                    src={project.heroImage}
                    alt=""
                    fallbackSrc={project.heroImage}
                    sizes={isActive ? '(max-width: 1023px) 100vw, 900px' : '(max-width: 1023px) 100vw, 240px'}
                    loading={eager ? 'eager' : 'lazy'}
                    fetchPriority={eager && i === 0 ? 'high' : 'auto'}
                    showPlaceholder={false}
                    className="h-full w-full"
                    imgClassName={`h-full w-full object-cover object-center transition-[transform,filter] duration-700 ease-garam motion-reduce:transition-none ${
                      isActive
                        ? 'scale-100 brightness-100'
                        : 'scale-110 brightness-[0.52] group-hover:scale-105 group-hover:brightness-[0.72] motion-reduce:scale-100 motion-reduce:group-hover:scale-100'
                    }`}
                  />
                </div>

                {/* Velos con fundido cruzado */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1527]/92 via-[#0d1527]/28 to-transparent transition-opacity duration-700 ease-garam motion-reduce:transition-none ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-[#0d1527]/45 transition-opacity duration-500 group-hover:bg-[#0d1527]/30 motion-reduce:transition-none ${
                    isActive ? 'opacity-0' : 'opacity-100'
                  }`}
                />

                {/* Capa expandida */}
                <div
                  aria-hidden={!isActive}
                  className={`pointer-events-none absolute inset-0 z-10 flex h-full flex-col justify-between p-5 transition-[opacity,transform] duration-500 ease-garam motion-reduce:translate-y-0 motion-reduce:transition-opacity motion-reduce:duration-150 sm:p-7 ${
                    isActive ? 'translate-y-0 opacity-100 delay-150' : 'translate-y-3 opacity-0'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      {videoCount > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0d1527]/72 px-3 py-1 font-mono text-xs font-medium uppercase tracking-[0.08em] text-white backdrop-blur-md">
                          <Play aria-hidden="true" className="h-3 w-3 fill-[#d6b28d] text-[#d6b28d]" />
                          {videoCount > 1 ? `${videoCount} Videos` : 'Video'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isRenderUrl(project.heroImage) && (
                        <span className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-[#0d1527]">Render</span>
                      )}
                      <span className="rounded bg-[#0d1527]/70 px-2.5 py-1 font-mono text-xs uppercase tracking-[0.1em] text-white/85 backdrop-blur-md">
                        {project.status}
                      </span>
                      <span className="rounded bg-[#0d1527]/78 px-2.5 py-1 font-mono text-xs text-[#d6b28d] backdrop-blur-md">
                        {projectNum}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div className="min-w-0 max-w-xl space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[13px] uppercase tracking-[0.1em] text-[#d6b28d]">
                        <span>{project.category}</span>
                        <span aria-hidden="true" className="text-white/40">·</span>
                        <span className="inline-flex items-center gap-1 font-sans normal-case tracking-normal text-white/85">
                          <MapPin aria-hidden="true" className="h-3 w-3 text-[#d6b28d]" />
                          {project.location}
                        </span>
                        <span aria-hidden="true" className="text-white/40">·</span>
                        <span className="tabular-nums text-white/90">{project.area}</span>
                      </div>
                      <h3 className="font-editorial editorial-title-display text-3xl font-normal leading-[1.02] text-white text-balance sm:text-4xl lg:text-5xl">
                        {project.title}
                      </h3>
                      <p className="hidden text-sm leading-relaxed text-white/80 line-clamp-2 sm:block">
                        {project.slogan}
                      </p>
                    </div>

                    {/* CTA visual: la acción la lleva el botón de superficie (sin botón dentro de botón) */}
                    <span className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#d6b28d] px-5 py-2.5 text-xs font-semibold text-[#0d1527] shadow-lg shadow-black/25 transition-colors group-hover:bg-white motion-reduce:transition-none">
                      <span>Explorar obra</span>
                      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </span>
                  </div>
                </div>

                {/* Lomo plegado con título vertical */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-10 flex h-full w-full flex-row items-center justify-between px-4 py-3 text-white transition-opacity duration-300 motion-reduce:transition-none lg:flex-col lg:px-3 lg:py-6 ${
                    isActive ? 'opacity-0' : 'opacity-100 delay-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 lg:flex-col">
                    <span className="font-mono text-xs tabular-nums text-[#d6b28d]">{projectNum}</span>
                    {videoCount > 0 && <Play className="h-3 w-3 fill-[#d6b28d] text-[#d6b28d]" />}
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-start overflow-hidden px-3 lg:items-end lg:justify-center lg:px-0 lg:py-4">
                    <span className="truncate font-editorial text-xl font-normal tracking-wide text-white/95 transition-colors group-hover:text-[#d6b28d] lg:max-h-[460px] lg:rotate-180 lg:text-2xl lg:[writing-mode:vertical-rl]">
                      {project.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.06em] text-white/80 lg:hidden">
                      {project.category}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-white/60 transition-colors group-hover:text-[#d6b28d]" />
                  </div>
                </div>

                {/* Superficie interactiva única: enfocar expande, pulsar abre (o expande si está plegado) */}
                <button
                  type="button"
                  aria-expanded={isActive}
                  aria-label={
                    isActive
                      ? `Abrir ficha de ${project.title}`
                      : `Expandir vista previa de ${project.title}`
                  }
                  onFocus={() => activate(project)}
                  onClick={() => (isActive ? onSelectProject(project) : activate(project))}
                  className="absolute inset-0 z-20 h-full w-full cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-copper"
                />
              </article>
            );
          })}
        </div>
      </div>

      {/* Raíl de capítulos con contador y controles */}
      {projects.length > PAGE_SIZE && (
        <div className="flex flex-col items-center justify-between gap-4 border-t border-brand-stone/80 pt-5 sm:flex-row">
          <div className="flex h-5 min-w-0 items-center gap-3 overflow-hidden">
            <div ref={counterRef} className="flex min-w-0 items-center gap-3">
              <span className="shrink-0 font-mono text-xs tabular-nums tracking-[0.14em] text-brand-ink">
                <span className="font-semibold text-brand-copper">{pad(activePosition)}</span>
                <span className="mx-1.5 text-brand-muted/50">/</span>
                <span className="text-brand-muted">{pad(projects.length)}</span>
              </span>
              <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-brand-stone" />
              <span className="max-w-[220px] truncate text-xs font-medium text-brand-muted sm:max-w-[260px]">
                {active.title}
              </span>
            </div>
          </div>

          <div role="group" aria-label="Capítulos del portafolio" className="flex items-center gap-3">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
              const isCurrent = p === safePage;
              const pStart = (p - 1) * PAGE_SIZE + 1;
              const pEnd = Math.min(p * PAGE_SIZE, projects.length);
              return (
                <button
                  key={p}
                  type="button"
                  aria-current={isCurrent ? 'true' : undefined}
                  aria-label={`Ver obras ${pStart} a ${pEnd}`}
                  onClick={() => goToPage(p)}
                  className="group relative flex cursor-pointer min-h-11 flex-col items-center justify-center gap-1.5 rounded px-1 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper"
                >
                  <span className="relative block h-[3px] w-12 overflow-hidden rounded-full bg-brand-stone/80 sm:w-16">
                    <span
                      className={`absolute inset-0 origin-left rounded-full bg-brand-copper transition-transform duration-300 ease-garam motion-reduce:transition-none ${
                        isCurrent ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums tracking-[0.1em] transition-colors ${
                      isCurrent ? 'font-semibold text-brand-ink' : 'text-brand-muted group-hover:text-brand-ink'
                    }`}
                  >
                    {pad(pStart)}–{pad(pEnd)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Grupo anterior de obras"
              className={NAV_BUTTON}
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="Siguiente grupo de obras"
              className={NAV_BUTTON}
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
