import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PROJECTS } from '../data/portfolioData';
import { Project } from '../types/portfolio';
import { BlurUpImage } from './BlurUpImage';
import { ProjectCardSkeleton, ProjectCardSkeletonVariant } from './ProjectCardSkeleton';
import {
  Search,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  X,
  LayoutGrid,
  List,
  MapPin,
  Play,
} from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { FadeIn } from './MotionReveal';

interface ProjectShowcaseMediaProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  sizes?: string;
  loading?: 'eager' | 'lazy';
  skeletonVariant?: ProjectCardSkeletonVariant;
  containerClassName?: string;
  children?: React.ReactNode;
}

const ProjectShowcaseMedia: React.FC<ProjectShowcaseMediaProps> = ({
  src,
  alt,
  fallbackSrc,
  sizes,
  loading = 'lazy',
  skeletonVariant = 'grid',
  containerClassName = '',
  children,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isImageLoaded, setIsImageLoaded] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-[#0d1527] ${containerClassName}`}
    >
      <div
        className={`w-full h-full ${
          shouldReduceMotion
            ? ''
            : 'transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105'
        }`}
      >
        <BlurUpImage
          src={src}
          alt={alt}
          fallbackSrc={fallbackSrc}
          sizes={sizes}
          loading={loading}
          fetchPriority={loading === 'eager' ? 'high' : 'auto'}
          showPlaceholder={false}
          onLoadStateChange={setIsImageLoaded}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover object-center"
        />
      </div>

      <ProjectCardSkeleton isLoaded={isImageLoaded} variant={skeletonVariant} />

      <div
        className={`transition-opacity ${
          shouldReduceMotion
            ? 'duration-150'
            : 'duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]'
        } ${isImageLoaded ? 'opacity-100' : 'opacity-0'}`}
      >
        {children}
      </div>
    </div>
  );
};

interface ProjectsCatalogProps {
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
  onCategoryChange?: (category: string) => void;
}

const getProjectVideoCount = (project: Project): number =>
  project.gallery.filter((m) => m.type === 'video').length;

const formatProjectIndex = (projectId: string): string => {
  const idx = PROJECTS.findIndex((p) => p.id === projectId);
  return String(idx >= 0 ? idx + 1 : 1).padStart(2, '0');
};

export const ProjectsCatalog: React.FC<ProjectsCatalogProps> = ({
  onSelectProject,
  onPrefetchProject,
  onCategoryChange,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [onlyWithVideo, setOnlyWithVideo] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'accordion' | 'index'>('accordion');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageDirection, setPageDirection] = useState<number>(1);
  const [activeAccordionId, setActiveAccordionId] = useState<string | null>(null);
  const [hoveredProjectId, setHoveredProjectId] = useState<string | null>(null);

  const PAGE_SIZE = 5;

  const goToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    if (clamped === safePage) return;
    setPageDirection(clamped > safePage ? 1 : -1);
    setCurrentPage(clamped);
    setActiveAccordionId(null);
  };

  const shouldReduceMotion = useReducedMotion();

  const cardInteractiveClasses = shouldReduceMotion
    ? 'transition-colors duration-200'
    : 'transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:scale-[1.008] active:scale-[0.996] shadow-[0_4px_18px_-6px_rgba(13,21,39,0.08),0_2px_6px_-2px_rgba(139,94,60,0.05)] hover:shadow-[0_22px_45px_-12px_rgba(13,21,39,0.24),0_8px_22px_-6px_rgba(139,94,60,0.16)]';

  const categories: string[] = [
    'Todos',
    'Residencial',
    'Comercial',
    'Corporativo',
    'Salud / Especializada',
    'Urbanismo',
  ];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: PROJECTS.length };
    for (const p of PROJECTS) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const totalVideoProjects = useMemo(
    () => PROJECTS.filter((p) => getProjectVideoCount(p) > 0).length,
    []
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PROJECTS.filter((p) => {
      const matchesCategory =
        selectedCategory === 'Todos' || p.category === selectedCategory;
      const matchesVideo = !onlyWithVideo || getProjectVideoCount(p) > 0;
      const matchesSearch =
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.slogan.toLowerCase().includes(q);

      return matchesCategory && matchesVideo && matchesSearch;
    });
  }, [selectedCategory, onlyWithVideo, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const visibleAccordionProjects = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProjects.slice(start, start + PAGE_SIZE);
  }, [filteredProjects, safePage]);

  const resolvedActiveAccordionId = useMemo(() => {
    if (visibleAccordionProjects.length === 0) return null;
    if (
      activeAccordionId &&
      visibleAccordionProjects.some((p) => p.id === activeAccordionId)
    ) {
      return activeAccordionId;
    }
    return visibleAccordionProjects[0].id;
  }, [visibleAccordionProjects, activeAccordionId]);

  const activeAccordionProject = useMemo(
    () =>
      visibleAccordionProjects.find((p) => p.id === resolvedActiveAccordionId) ??
      visibleAccordionProjects[0] ??
      null,
    [visibleAccordionProjects, resolvedActiveAccordionId]
  );

  const activeAccordionPosition = useMemo(() => {
    if (!activeAccordionProject) return 0;
    const idx = filteredProjects.findIndex((p) => p.id === activeAccordionProject.id);
    return idx >= 0 ? idx + 1 : 0;
  }, [filteredProjects, activeAccordionProject]);

  const activePreviewProject = useMemo(() => {
    if (filteredProjects.length === 0) return null;
    if (hoveredProjectId) {
      const found = filteredProjects.find((p) => p.id === hoveredProjectId);
      if (found) return found;
    }
    return filteredProjects[0];
  }, [filteredProjects, hoveredProjectId]);

  const isFiltered =
    selectedCategory !== 'Todos' || onlyWithVideo || searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedCategory('Todos');
    setOnlyWithVideo(false);
    setSearchQuery('');
    setCurrentPage(1);
    setActiveAccordionId(null);
    onCategoryChange?.('Todos');
  };

  return (
    <section id="obras" className="py-12 sm:py-16 bg-brand-paper border-b border-brand-stone font-sans">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-6 sm:space-y-7">

        {/* Editorial Section Header + Filter & View Controls */}
        <FadeIn direction="up" distance={20}>
          <div className="space-y-4 border-b border-brand-stone pb-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.2em] text-brand-copper">
                  <span>01–{String(PROJECTS.length).padStart(2, '0')} · Portafolio GARAM</span>
                  {isFiltered && (
                    <>
                      <span aria-hidden="true" className="text-brand-muted/50">/</span>
                      <span className="text-brand-muted">
                        Mostrando {filteredProjects.length} de {PROJECTS.length}
                      </span>
                    </>
                  )}
                </p>
                <h2 className="font-editorial text-3xl font-normal leading-tight tracking-tight text-brand-ink text-balance sm:text-4xl lg:text-[2.75rem]">
                  Arquitectura construida.
                </h2>
              </div>

              {/* Search Input + View Mode Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-brand-muted/80" />
                  <input
                    type="search"
                    aria-label="Buscar obras por nombre o ubicación"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Buscar obra o ubicación..."
                    className="w-full min-h-10 pl-9 pr-8 py-2 bg-white rounded-md border border-brand-stone text-xs text-brand-ink placeholder:text-brand-muted/80 focus:outline-none focus:border-brand-ink transition-all"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-ink p-1 cursor-pointer"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Dual View Toggle: Galería (Acordeón) vs Índice */}
                <div
                  role="group"
                  aria-label="Cambiar modo de visualización del catálogo"
                  className="flex items-center p-1 bg-white rounded-md border border-brand-stone shrink-0 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('accordion')}
                    aria-pressed={viewMode === 'accordion'}
                    className={`flex min-h-8 items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'accordion'
                        ? 'bg-brand-ink text-white'
                        : 'text-brand-muted hover:text-brand-ink'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Galería</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('index')}
                    aria-pressed={viewMode === 'index'}
                    className={`flex min-h-8 items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'index'
                        ? 'bg-brand-ink text-white'
                        : 'text-brand-muted hover:text-brand-ink'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Índice</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Category Tabs with Live Counts + Video Filter Pill */}
            <div
              role="group"
              aria-label="Filtrar por categoría"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none"
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCurrentPage(1);
                      setActiveAccordionId(null);
                      onCategoryChange?.(cat);
                    }}
                    aria-pressed={isActive}
                    className={`inline-flex min-h-9 items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-brand-ink text-white dark:bg-brand-copper dark:text-[#0d1527]'
                        : 'text-brand-muted hover:text-brand-ink hover:bg-brand-stone/35'
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        isActive ? 'opacity-80' : 'opacity-65'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}

              <span aria-hidden="true" className="mx-1 h-5 w-px bg-brand-stone shrink-0" />

              <button
                type="button"
                onClick={() => {
                  setOnlyWithVideo((prev) => !prev);
                  setCurrentPage(1);
                }}
                aria-pressed={onlyWithVideo}
                className={`inline-flex min-h-9 items-center gap-1.5 px-3.5 py-1.5 rounded-md border text-xs font-semibold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                  onlyWithVideo
                    ? 'border-brand-copper bg-brand-copper text-white dark:text-[#0d1527]'
                    : 'border-brand-copper/35 bg-brand-copper/8 text-brand-copper hover:border-brand-copper hover:bg-brand-copper/15'
                }`}
              >
                <Play
                  className={`w-3 h-3 ${
                    onlyWithVideo
                      ? 'fill-current'
                      : 'fill-brand-copper text-brand-copper'
                  }`}
                />
                <span>Con video</span>
                <span className="font-mono text-[10px] tabular-nums opacity-85">
                  {totalVideoProjects}
                </span>
              </button>
            </div>
          </div>
        </FadeIn>

        {/* Dynamic Portfolio Content */}
        {filteredProjects.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-brand-stone space-y-4 animate-fade-in">
            <p className="text-sm text-brand-muted">
              No se encontraron obras con ese criterio.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2.5 rounded-md bg-brand-ink text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Ver todas las obras
            </button>
          </div>
        ) : viewMode === 'accordion' ? (
          <div className="space-y-5">
            {/* Horizontal Expanding Architectural Accordion with Fluid Directional Slide */}
            <div className="relative overflow-hidden">
              <AnimatePresence mode="wait" initial={false} custom={pageDirection}>
                <motion.div
                  key={`accordion-${selectedCategory}-${onlyWithVideo}-${safePage}`}
                  custom={pageDirection}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: pageDirection > 0 ? 48 : -48 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: pageDirection > 0 ? -48 : 48 }
                  }
                  transition={{
                    duration: shouldReduceMotion ? 0.12 : 0.44,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex flex-col lg:flex-row gap-2.5 lg:h-[520px] xl:h-[560px]"
                >
                  {visibleAccordionProjects.map((project) => {
                    const isActive = project.id === resolvedActiveAccordionId;
                    const videoCount = getProjectVideoCount(project);
                    const projectNum = formatProjectIndex(project.id);

                    return (
                      <article
                        key={project.id}
                        role="button"
                        tabIndex={0}
                        aria-expanded={isActive}
                        aria-label={
                          isActive
                            ? `Abrir ficha de ${project.title}`
                            : `Expandir vista previa de ${project.title}`
                        }
                        onMouseEnter={() => {
                          setActiveAccordionId(project.id);
                          onPrefetchProject?.();
                        }}
                        onFocus={() => {
                          setActiveAccordionId(project.id);
                          onPrefetchProject?.();
                        }}
                        onClick={() => {
                          if (isActive) {
                            onSelectProject(project);
                          } else {
                            setActiveAccordionId(project.id);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (isActive) {
                              onSelectProject(project);
                            } else {
                              setActiveAccordionId(project.id);
                            }
                          }
                        }}
                        className={`group relative overflow-hidden rounded-xl border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper bg-[#0d1527] will-change-[flex-grow,height] ${
                          shouldReduceMotion
                            ? 'transition-colors duration-200'
                            : 'transition-[flex-grow,height,border-color,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]'
                        } ${
                          isActive
                            ? 'h-[380px] sm:h-[430px] lg:h-full lg:flex-[5.2] border-brand-copper/75 shadow-xl shadow-black/20'
                            : 'h-[72px] sm:h-[78px] lg:h-full lg:flex-[1] border-brand-stone/60 dark:border-brand-stone hover:border-brand-copper/50'
                        }`}
                      >
                        {/* Full-bleed architectural photography with fluid parallax scale */}
                        <div className="absolute inset-0 overflow-hidden">
                          <BlurUpImage
                            src={project.heroImage}
                            alt={project.title}
                            fallbackSrc={project.heroImage}
                            sizes={
                              isActive
                                ? '(max-width: 1023px) 100vw, 900px'
                                : '(max-width: 1023px) 100vw, 240px'
                            }
                            loading="eager"
                            fetchPriority={isActive ? 'high' : 'auto'}
                            showPlaceholder={false}
                            className="w-full h-full"
                            imgClassName={`w-full h-full object-cover object-center ${
                              shouldReduceMotion
                                ? ''
                                : 'transition-[transform,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]'
                            } ${
                              isActive
                                ? 'scale-100 brightness-100'
                                : 'scale-110 brightness-[0.52] group-hover:scale-105 group-hover:brightness-[0.72]'
                            }`}
                          />
                        </div>

                        {/* Smooth scrim crossfade */}
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] bg-gradient-to-t from-[#0d1527]/92 via-[#0d1527]/28 to-transparent ${
                            isActive ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 bg-[#0d1527]/45 group-hover:bg-[#0d1527]/30 ${
                            isActive ? 'opacity-0' : 'opacity-100'
                          }`}
                        />

                        {/* ACTIVE EXPANDED LAYER — smoothly crossfades & rises without DOM snap */}
                        <div
                          aria-hidden={!isActive}
                          className={`absolute inset-0 z-10 flex h-full flex-col justify-between p-5 sm:p-7 ${
                            shouldReduceMotion
                              ? 'transition-opacity duration-150'
                              : 'transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                          } ${
                            isActive
                              ? 'opacity-100 translate-y-0 delay-150 pointer-events-auto'
                              : 'opacity-0 translate-y-3 pointer-events-none'
                          }`}
                        >
                          {/* Top row: Video badge + Status & Index */}
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              {videoCount > 0 && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0d1527]/72 backdrop-blur-md px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-white">
                                  <Play className="w-3 h-3 fill-[#d6b28d] text-[#d6b28d]" />
                                  {videoCount > 1 ? `${videoCount} Videos` : 'Video'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-[#0d1527]/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/85 backdrop-blur-md">
                                {project.status}
                              </span>
                              <span className="rounded bg-[#0d1527]/78 px-2.5 py-1 font-mono text-xs text-[#d6b28d] backdrop-blur-md">
                                {projectNum}
                              </span>
                            </div>
                          </div>

                          {/* Bottom editorial info + direct CTA */}
                          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                            <div className="space-y-1.5 max-w-xl min-w-0">
                              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#d6b28d]">
                                <span>{project.category}</span>
                                <span aria-hidden="true" className="text-white/40">·</span>
                                <span className="inline-flex items-center gap-1 text-white/85 normal-case tracking-normal font-sans">
                                  <MapPin className="w-3 h-3 text-[#d6b28d]" />
                                  {project.location}
                                </span>
                                <span aria-hidden="true" className="text-white/40">·</span>
                                <span className="text-white/90 tabular-nums">{project.area}</span>
                              </div>

                              <h3 className="font-editorial editorial-title-display text-3xl sm:text-4xl lg:text-5xl font-normal leading-[1.02] text-white text-balance">
                                {project.title}
                              </h3>

                              <p className="hidden sm:block text-sm leading-relaxed text-white/80 line-clamp-2">
                                {project.slogan}
                              </p>
                            </div>

                            <button
                              type="button"
                              tabIndex={isActive ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectProject(project);
                              }}
                              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#d6b28d] px-5 py-2.5 text-xs font-semibold text-[#0d1527] shadow-lg shadow-black/25 transition-colors hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Explorar obra</span>
                              <ArrowUpRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* COLLAPSED SPINE LAYER — fades out cleanly as panel opens */}
                        <div
                          aria-hidden={isActive}
                          className={`absolute inset-0 z-10 flex h-full w-full flex-row lg:flex-col items-center justify-between px-4 py-3 lg:px-3 lg:py-6 text-white transition-opacity duration-300 ${
                            isActive
                              ? 'opacity-0 pointer-events-none'
                              : 'opacity-100 delay-100 pointer-events-auto'
                          }`}
                        >
                          <div className="flex lg:flex-col items-center gap-2.5">
                            <span className="font-mono text-xs text-[#d6b28d] tabular-nums">
                              {projectNum}
                            </span>
                            {videoCount > 0 && (
                              <Play
                                aria-label="Incluye video"
                                className="w-3 h-3 fill-[#d6b28d] text-[#d6b28d]"
                              />
                            )}
                          </div>

                          <div className="flex-1 px-3 lg:px-0 lg:py-4 flex items-center lg:items-end justify-start lg:justify-center min-w-0 overflow-hidden">
                            <span className="font-editorial text-xl lg:text-2xl font-normal tracking-wide text-white/95 group-hover:text-[#d6b28d] transition-colors truncate lg:[writing-mode:vertical-rl] lg:rotate-180 lg:max-h-[340px]">
                              {project.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/70 lg:hidden">
                              {project.category}
                            </span>
                            <ArrowUpRight className="w-4 h-4 text-white/60 group-hover:text-[#d6b28d] transition-colors" />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Architectural Gallery Progress Rail with Gliding Spring Indicator */}
            {filteredProjects.length > PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-brand-stone/80 pt-5">
                {/* Left: Animated Active Project Counter + Title */}
                <div className="flex items-center gap-3 min-w-0 h-5 overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeAccordionProject?.id ?? 'none'}
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: shouldReduceMotion ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <span className="font-mono text-xs tracking-[0.14em] tabular-nums text-brand-ink shrink-0">
                        <span className="font-semibold text-brand-copper">
                          {String(activeAccordionPosition).padStart(2, '0')}
                        </span>
                        <span className="mx-1.5 text-brand-muted/50">/</span>
                        <span className="text-brand-muted">
                          {String(filteredProjects.length).padStart(2, '0')}
                        </span>
                      </span>
                      {activeAccordionProject && (
                        <>
                          <span aria-hidden="true" className="h-3.5 w-px bg-brand-stone shrink-0" />
                          <span className="text-xs font-medium text-brand-muted truncate max-w-[220px] sm:max-w-[260px]">
                            {activeAccordionProject.title}
                          </span>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Center: Gliding Segmented Architectural Rail */}
                <div
                  role="tablist"
                  aria-label="Capítulos del portafolio"
                  className="flex items-center gap-3"
                >
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                    const isCurrent = page === safePage;
                    const pStart = (page - 1) * PAGE_SIZE + 1;
                    const pEnd = Math.min(page * PAGE_SIZE, filteredProjects.length);
                    return (
                      <button
                        key={page}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        aria-label={`Ver obras ${pStart} a ${pEnd}`}
                        onClick={() => goToPage(page)}
                        className="group relative flex flex-col items-center gap-1.5 py-1 px-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper rounded"
                      >
                        <span className="relative block h-[3px] w-12 sm:w-16 rounded-full bg-brand-stone/80 overflow-hidden">
                          {isCurrent && (
                            <motion.span
                              layoutId="garam-portfolio-rail-active"
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0.1 }
                                  : { type: 'spring', stiffness: 320, damping: 30 }
                              }
                              className="absolute inset-0 rounded-full bg-brand-copper"
                            />
                          )}
                        </span>
                        <span
                          className={`font-mono text-[10px] tracking-[0.12em] tabular-nums transition-colors ${
                            isCurrent
                              ? 'text-brand-ink font-semibold'
                              : 'text-brand-muted/65 group-hover:text-brand-ink'
                          }`}
                        >
                          {String(pStart).padStart(2, '0')}–{String(pEnd).padStart(2, '0')}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Minimal Circular Gallery Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToPage(safePage - 1)}
                    disabled={safePage <= 1}
                    aria-label="Grupo anterior de obras"
                    className="inline-flex size-10 items-center justify-center rounded-full border border-brand-stone bg-transparent text-brand-ink transition-all duration-200 hover:border-brand-copper hover:bg-brand-ink hover:text-white dark:hover:bg-brand-copper dark:hover:text-[#0d1527] active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToPage(safePage + 1)}
                    disabled={safePage >= totalPages}
                    aria-label="Siguiente grupo de obras"
                    className="inline-flex size-10 items-center justify-center rounded-full border border-brand-stone bg-transparent text-brand-ink transition-all duration-200 hover:border-brand-copper hover:bg-brand-ink hover:text-white dark:hover:bg-brand-copper dark:hover:text-[#0d1527] active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Mode B: Monographic Architectural Index List + Live Hover Photography Preview */
          <div
            key={`index-${selectedCategory}-${onlyWithVideo}`}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in"
          >
            {/* Left: Architectural Index Table */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-brand-stone overflow-hidden divide-y divide-brand-stone">
              <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-6 py-3 bg-brand-paper/60 font-mono text-[11px] uppercase tracking-wider text-brand-muted">
                <div className="col-span-5">Obra</div>
                <div className="col-span-3">Tipología</div>
                <div className="col-span-2">Ubicación</div>
                <div className="col-span-2 text-right">Superficie</div>
              </div>

              {filteredProjects.map((project) => {
                const isHovered = activePreviewProject?.id === project.id;
                const videoCount = getProjectVideoCount(project);
                const projectNum = formatProjectIndex(project.id);

                return (
                  <button
                    key={project.id}
                    type="button"
                    onMouseEnter={() => {
                      setHoveredProjectId(project.id);
                      onPrefetchProject?.();
                    }}
                    onFocus={() => {
                      setHoveredProjectId(project.id);
                      onPrefetchProject?.();
                    }}
                    onClick={() => onSelectProject(project)}
                    className={`w-full text-left px-6 py-4 sm:py-5 transition-colors flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center cursor-pointer group ${
                      isHovered ? 'bg-brand-paper/75' : 'bg-white hover:bg-brand-paper/50'
                    }`}
                  >
                    <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-brand-copper/80 tabular-nums shrink-0">
                        {projectNum}
                      </span>
                      <span
                        className={`font-editorial editorial-title-list text-2xl font-normal truncate transition-colors ${
                          isHovered ? 'text-brand-copper' : 'text-brand-ink group-hover:text-brand-copper'
                        }`}
                      >
                        {project.title}
                      </span>
                      {videoCount > 0 && (
                        <Play
                          aria-label="Incluye video"
                          className="w-3 h-3 fill-brand-copper text-brand-copper shrink-0"
                        />
                      )}
                    </div>

                    <div className="sm:col-span-3 text-xs text-brand-muted">
                      {project.category}
                    </div>

                    <div className="sm:col-span-2 text-xs text-brand-muted truncate">
                      {project.location}
                    </div>

                    <div className="sm:col-span-2 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 text-xs font-mono tabular-nums text-brand-ink">
                      <span>{project.area}</span>
                      <ArrowUpRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isHovered
                            ? 'text-brand-copper translate-x-0.5 -translate-y-0.5'
                            : 'text-brand-muted'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Sticky Live Architectural Preview Panel */}
            {activePreviewProject && (
              <div className="lg:col-span-5 lg:sticky lg:top-28">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${activePreviewProject.title}`}
                  onMouseEnter={() => onPrefetchProject?.()}
                  onClick={() => onSelectProject(activePreviewProject)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(activePreviewProject);
                    }
                  }}
                  className={`bg-white rounded-xl border border-brand-stone overflow-hidden hover:border-brand-ink/30 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper ${cardInteractiveClasses}`}
                >
                  <ProjectShowcaseMedia
                    key={activePreviewProject.id}
                    src={activePreviewProject.heroImage}
                    alt={activePreviewProject.title}
                    fallbackSrc={activePreviewProject.heroImage}
                    sizes="(max-width: 1023px) 100vw, 560px"
                    loading="eager"
                    skeletonVariant="preview"
                    containerClassName="aspect-[16/10]"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-brand-copper-light" />
                        <span>{activePreviewProject.location}</span>
                      </span>
                      <span className="font-mono tabular-nums text-white/90">
                        {activePreviewProject.area}
                      </span>
                    </div>
                  </ProjectShowcaseMedia>

                  <div className="p-6 space-y-3">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-brand-copper">
                      {formatProjectIndex(activePreviewProject.id)} · {activePreviewProject.category} · {activePreviewProject.status}
                    </div>
                    <h3 className="font-editorial editorial-title-card text-3xl font-normal text-brand-ink text-balance">
                      {activePreviewProject.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-brand-muted leading-relaxed line-clamp-3">
                      {activePreviewProject.slogan}
                    </p>
                    <div className="pt-3 border-t border-brand-stone flex items-center justify-between text-xs font-semibold text-brand-ink group-hover:text-brand-copper transition-colors">
                      <span>Explorar obra</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </section>
  );
};
