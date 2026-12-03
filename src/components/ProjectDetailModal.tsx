import React, { Suspense, lazy, useState, useEffect, useRef, useCallback } from 'react';
import { Project } from '../types/portfolio';
import { PROJECTS } from '../data/portfolioData';
import { projectPath } from '../data/routes';
import { resolveMediaUrl } from '../config';
import { handleImageError } from '../utils/imageFallback';
import { BlurUpImage } from './BlurUpImage';
import { ResponsivePicture } from './ResponsivePicture';

const LazyBeforeAfterSlider = lazy(() =>
  import('./BeforeAfterSlider').then((module) => ({ default: module.BeforeAfterSlider }))
);
const LazyProjectStory = lazy(() =>
  import('./ProjectStory').then((module) => ({ default: module.ProjectStory }))
);
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Maximize2,
  Layers,
  CheckCircle2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  HardHat,
  MapPin,
  Share2,
  Check,
  Play,
  ArrowUpRight,
  Film,
} from 'lucide-react';
import { track } from '../utils/track';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface ProjectDetailModalProps {
  project: Project | null;
  onSelectProject?: (project: Project) => void;
  onRequestSimilar?: (project: Project) => void;
  onClose: () => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onSelectProject,
  onRequestSimilar,
  onClose,
}) => {
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [linkCopied, setLinkCopied] = useState(false);
  // Recorrido story scroll; /proyectos/<id>/#recorrido lo abre directamente.
  // Empieza cerrado igual que el HTML prerenderizado; el hash se lee al montar.
  const [isStoryOpen, setIsStoryOpen] = useState(false);
  useEffect(() => {
    if (window.location.hash === '#recorrido') setIsStoryOpen(true);
  }, []);
  const shouldReduceMotion = useReducedMotion();

  const modalRef = useRef<HTMLDivElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);

  // Touch swipe tracking refs
  const touchStartRef = useRef<{ x: number; y: number; time: number; ignore: boolean } | null>(
    null
  );

  useEffect(() => {
    setActiveMediaIdx(0);
    setActiveStage(null);
    setIsLightboxOpen(false);
    setZoomLevel(1);
    setLinkCopied(false);
  }, [project?.id]);

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
    setZoomLevel(1);
  }, []);

  const openStory = useCallback(() => {
    setIsLightboxOpen(false);
    setIsStoryOpen(true);
    if (project) track('recorrido_abierto', `ficha:${project.id}`);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#recorrido`);
  }, [project]);

  const closeStory = useCallback(() => {
    setIsStoryOpen(false);
    if (window.location.hash === '#recorrido') {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  useAccessibleDialog(Boolean(project) && !isLightboxOpen && !isStoryOpen, modalRef, onClose);
  useAccessibleDialog(Boolean(project) && isLightboxOpen, lightboxRef, closeLightbox);

  const currentProjectIndex = project
    ? PROJECTS.findIndex((p) => p.id === project.id)
    : -1;

  const prevProject =
    currentProjectIndex >= 0
      ? PROJECTS[(currentProjectIndex - 1 + PROJECTS.length) % PROJECTS.length]
      : null;

  const nextProject =
    currentProjectIndex >= 0
      ? PROJECTS[(currentProjectIndex + 1) % PROJECTS.length]
      : null;

  const goToPrevProject = useCallback(() => {
    if (!prevProject || !onSelectProject) return;
    setSlideDirection(-1);
    onSelectProject(prevProject);
  }, [prevProject, onSelectProject]);

  const goToNextProject = useCallback(() => {
    if (!nextProject || !onSelectProject) return;
    setSlideDirection(1);
    onSelectProject(nextProject);
  }, [nextProject, onSelectProject]);

  const handleCopyShareLink = useCallback(async () => {
    if (!project || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}${projectPath(project.id)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    }
  }, [project]);

  const stages = Array.from(
    new Set((project?.gallery ?? []).map((media) => media.stage).filter(Boolean))
  ) as string[];
  const visibleGallery = project
    ? activeStage
      ? project.gallery.filter((media) => media.stage === activeStage)
      : project.gallery
    : [];

  // Keyboard arrows navigation within gallery / lightbox
  useEffect(() => {
    if (!project || visibleGallery.length === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isStoryOpen) return;
      if (e.key === 'ArrowRight') {
        setActiveMediaIdx((prev) => (prev + 1) % visibleGallery.length);
        setZoomLevel(1);
      } else if (e.key === 'ArrowLeft') {
        setActiveMediaIdx((prev) => (prev - 1 + visibleGallery.length) % visibleGallery.length);
        setZoomLevel(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, isStoryOpen, project, visibleGallery.length]);

  if (!project) return null;

  const activeMedia = visibleGallery[activeMediaIdx] || visibleGallery[0] || project.gallery[0];
  const displayUrl =
    isLightboxOpen && activeMedia?.master8kUrl
      ? activeMedia.master8kUrl
      : activeMedia?.url || project.heroImage;

  // Touch Gesture Handlers for Mobile & Tablet Project Switching
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isLightboxOpen || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    // Ignore touch gestures that originate inside BeforeAfterSlider or horizontal scrollers
    const isInteractiveChild = Boolean(
      target?.closest('[data-no-project-swipe="true"]') ||
        target?.closest('[role="tablist"]')
    );
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      ignore: isInteractiveChild,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || touchStartRef.current.ignore || isLightboxOpen) {
      touchStartRef.current = null;
      return;
    }

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const elapsed = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    // Require clear horizontal swipe (min 60px, horizontal > 1.4x vertical, under 650ms)
    const isHorizontalSwipe =
      Math.abs(deltaX) >= 60 &&
      Math.abs(deltaX) > Math.abs(deltaY) * 1.4 &&
      elapsed <= 650;

    if (!isHorizontalSwipe) return;

    if (deltaX < 0) {
      goToNextProject();
    } else {
      goToPrevProject();
    }
  };

  const projectNum = String(currentProjectIndex >= 0 ? currentProjectIndex + 1 : 1).padStart(2, '0');
  const totalProjectsStr = String(PROJECTS.length).padStart(2, '0');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-5 bg-[#0d1527]/42 backdrop-blur-xl overflow-y-auto animate-fade-in font-sans cursor-pointer print:hidden"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full max-w-[1340px] my-auto ios-liquid-glass rounded-3xl overflow-hidden flex flex-col max-h-[95vh] lg:h-[min(90vh,860px)] cursor-default touch-pan-y focus:outline-none"
      >
        {/* Translucent iOS Liquid Glass Top Bar */}
        <div className="shrink-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-black/[0.07] dark:border-white/12 bg-white/35 dark:bg-white/[0.04]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-[11px] tracking-[0.14em] text-brand-copper font-semibold tabular-nums shrink-0">
              {projectNum} / {totalProjectsStr}
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-brand-stone shrink-0" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand-ink truncate">
              {project.category}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-brand-muted/50">·</span>
            <span className="hidden sm:inline text-xs text-brand-muted truncate">
              {project.location}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onSelectProject && prevProject && nextProject && (
              <div className="hidden sm:flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={goToPrevProject}
                  aria-label={`Obra anterior: ${prevProject.title}`}
                  title={`Anterior: ${prevProject.title}`}
                  className="inline-flex size-8 items-center justify-center rounded-full border border-brand-stone text-brand-ink hover:border-brand-copper hover:text-brand-copper transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goToNextProject}
                  aria-label={`Siguiente obra: ${nextProject.title}`}
                  title={`Siguiente: ${nextProject.title}`}
                  className="inline-flex size-8 items-center justify-center rounded-full border border-brand-stone text-brand-ink hover:border-brand-copper hover:text-brand-copper transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={openStory}
              aria-label={`Ver el recorrido de ${project.title}`}
              title="Recorrido guiado de la obra"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-ink px-3 text-[11px] font-semibold text-white hover:bg-brand-copper dark:bg-brand-copper dark:text-[#0d1527] dark:hover:bg-brand-copper-light transition-colors cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Recorrido</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-live="polite"
              aria-label="Copiar enlace de esta obra"
              title={linkCopied ? 'Enlace copiado' : 'Compartir enlace'}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-stone px-3 text-[11px] font-medium text-brand-ink hover:border-brand-copper hover:text-brand-copper transition-colors cursor-pointer"
            >
              {linkCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-brand-copper" />
                  <span className="hidden sm:inline">Compartir</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ficha del proyecto"
              title="Cerrar (Esc)"
              className="inline-flex size-8 items-center justify-center rounded-full border border-brand-stone text-brand-muted hover:border-brand-ink hover:bg-brand-ink hover:text-white dark:hover:border-brand-copper dark:hover:bg-brand-copper dark:hover:text-[#0d1527] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Photo-Dominant 70/30 Gallery Layout (8.5 cols Media Stage / 3.5 cols Compact Plaque) */}
        <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
          <motion.div
            key={project.id}
            custom={slideDirection}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDirection * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: slideDirection * -28 }}
            transition={{ duration: shouldReduceMotion ? 0.12 : 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_370px]"
          >
            {/* LEFT (~72% width): Translucent Glass Gallery Stage + Compact Filmstrip */}
            <div className="flex flex-col justify-between bg-white/20 dark:bg-black/15 p-3 sm:p-4 gap-2.5 lg:min-h-0">
              {/* Stage Filter Chips */}
              {stages.length > 0 && (
                <div
                  className="flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0"
                  role="group"
                  aria-label="Etapas de la obra"
                >
                  {[null, ...stages].map((stage) => {
                    const selected = activeStage === stage;
                    const count = stage
                      ? project.gallery.filter((m) => m.stage === stage).length
                      : project.gallery.length;
                    return (
                      <button
                        key={stage ?? 'todas'}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setActiveStage(stage);
                          setActiveMediaIdx(0);
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer border whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-brand-ink text-white border-brand-ink dark:bg-brand-copper dark:text-[#0d1527] dark:border-brand-copper font-semibold'
                            : 'bg-brand-surface text-brand-muted border-brand-stone hover:text-brand-ink hover:border-brand-ink/40'
                        }`}
                      >
                        {stage ?? 'Todas'} <span className="opacity-70 font-mono">({count})</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Maximized Crisp Media Viewport */}
              {activeMedia && (
                <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
                  {activeMedia.type === 'antes_despues' ? (
                    <div data-no-project-swipe="true" className="w-full">
                      <Suspense
                        fallback={
                          <div className="aspect-[16/10] w-full rounded-xl bg-brand-stone/30 border border-brand-stone" />
                        }
                      >
                        <LazyBeforeAfterSlider
                          beforeImage={activeMedia.beforeUrl || activeMedia.url}
                          afterImage={activeMedia.afterUrl || activeMedia.url}
                          caption={activeMedia.caption}
                        />
                      </Suspense>
                    </div>
                  ) : activeMedia.type === 'video' && activeMedia.videoUrl ? (
                    <>
                      <div
                        data-no-project-swipe="true"
                        className="relative aspect-[16/9] lg:aspect-auto lg:flex-1 lg:min-h-[380px] w-full rounded-xl bg-black overflow-hidden border border-brand-stone"
                      >
                        <video
                          key={activeMedia.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          poster={activeMedia.url}
                          className="w-full h-full object-contain"
                        >
                          <source src={resolveMediaUrl(activeMedia.videoUrl)} type="video/mp4" />
                          Tu navegador no soporta la reproducción de video HTML5.
                        </video>
                      </div>
                      {(() => {
                        const videoEntries = visibleGallery
                          .map((m, idx) => ({ media: m, idx }))
                          .filter((item) => item.media.type === 'video');
                        if (videoEntries.length <= 1) return null;
                        return (
                          <div
                            className="flex flex-wrap items-center gap-1.5 pt-0.5"
                            role="group"
                            aria-label="Capítulos de video"
                          >
                            {videoEntries.map(({ media, idx }, vIdx) => {
                              const shortLabel =
                                media.caption.split('·')[1]?.trim().slice(0, 32) || `Recorrido ${vIdx + 1}`;
                              return (
                                <button
                                  key={media.videoUrl || idx}
                                  type="button"
                                  onClick={() => setActiveMediaIdx(idx)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer border ${
                                    activeMediaIdx === idx
                                      ? 'bg-brand-ink text-white border-brand-ink dark:bg-brand-copper dark:text-[#0d1527] dark:border-brand-copper font-semibold'
                                      : 'bg-brand-surface text-brand-muted border-brand-stone hover:text-brand-ink'
                                  }`}
                                >
                                  <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                                  <span className="truncate max-w-[160px]">{shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </>
                  ) : (
                    <div
                      onClick={() => setIsLightboxOpen(true)}
                      className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:flex-1 lg:min-h-[420px] w-full rounded-xl bg-brand-surface overflow-hidden border border-brand-stone group cursor-zoom-in"
                      title="Ampliar fotografía en 8K"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={activeMedia.url}
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.015 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
                          transition={{ duration: shouldReduceMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full h-full"
                        >
                          <BlurUpImage
                            src={activeMedia.url}
                            alt={activeMedia.caption}
                            fallbackSrc={project.heroImage}
                            sizes="(max-width: 1023px) 100vw, 960px"
                            loading="eager"
                            fetchPriority="high"
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.015]"
                          />
                        </motion.div>
                      </AnimatePresence>

                      {/* Minimal Top-Corner Controls */}
                      <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                        <span className="px-2.5 py-1 bg-black/55 backdrop-blur-md rounded-md text-white text-[11px] font-mono tabular-nums pointer-events-auto">
                          {String(activeMediaIdx + 1).padStart(2, '0')} / {String(visibleGallery.length).padStart(2, '0')}
                        </span>

                        <button
                          type="button"
                          aria-label="Ampliar en pantalla completa"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsLightboxOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/55 hover:bg-black/80 backdrop-blur-md rounded-md text-white text-[11px] font-mono transition-colors cursor-pointer pointer-events-auto"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span className="hidden sm:inline">8K</span>
                        </button>
                      </div>

                      {/* Subtle Hover Photo Navigation */}
                      {visibleGallery.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Fotografía anterior"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMediaIdx((prev) => (prev - 1 + visibleGallery.length) % visibleGallery.length);
                            }}
                            className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex size-9 items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Fotografía siguiente"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMediaIdx((prev) => (prev + 1) % visibleGallery.length);
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex size-9 items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Subtle Caption */}
                  <p className="text-[11px] text-brand-muted truncate px-0.5">
                    {activeMedia.caption}
                  </p>
                </div>
              )}

              {/* Compact Filmstrip Thumbnail Rail */}
              {visibleGallery.length > 1 && (
                <div
                  data-no-project-swipe="true"
                  className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none shrink-0"
                >
                  {visibleGallery.map((media, idx) => {
                    const isSelected = activeMediaIdx === idx;
                    return (
                      <button
                        key={`${media.url}-${idx}`}
                        type="button"
                        aria-label={`Seleccionar vista ${idx + 1}: ${media.caption}`}
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => setActiveMediaIdx(idx)}
                        className={`relative w-18 h-12 sm:w-20 sm:h-13 rounded-md overflow-hidden shrink-0 transition-all border cursor-pointer group ${
                          isSelected
                            ? 'border-brand-copper ring-1 ring-brand-copper opacity-100'
                            : 'border-brand-stone opacity-60 hover:opacity-100 hover:border-brand-ink/40'
                        }`}
                      >
                        <BlurUpImage
                          src={media.url}
                          alt={media.caption}
                          fallbackSrc={project.heroImage}
                          sizes="96px"
                          loading="lazy"
                          rootMargin="120px"
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {media.type === 'video' && (
                          <span className="absolute bottom-1 right-1 inline-flex items-center rounded bg-black/75 px-1 py-0.5 text-[9px] text-white">
                            <Play className="w-2.5 h-2.5 fill-current" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT (~28% width): Translucent Frosted Glass Plaque Sidebar */}
            <div className="flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-black/[0.07] dark:border-white/12 bg-white/40 dark:bg-white/[0.03]">
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Compact Title, Location & Inline Specs */}
                <div className="space-y-1.5">
                  <h1
                    id="project-modal-title"
                    className="font-editorial text-2xl sm:text-[1.85rem] font-normal leading-tight text-brand-ink text-balance"
                  >
                    {project.title}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-brand-muted">
                    <span className="inline-flex items-center gap-1 text-brand-ink font-medium">
                      <MapPin className="w-3 h-3 text-brand-copper shrink-0" />
                      {project.location}
                    </span>
                    <span aria-hidden="true" className="text-brand-stone">|</span>
                    <span className="tabular-nums">{project.area}</span>
                    <span aria-hidden="true" className="text-brand-stone">|</span>
                    <span className="text-brand-copper font-medium">{project.status}</span>
                  </div>
                  <p className="text-xs text-brand-muted leading-relaxed pt-1">
                    {project.slogan}
                  </p>
                </div>

                {/* Direct Executive Summary (Zero unnecessary tabs) */}
                <div className="space-y-3.5 border-t border-black/[0.08] dark:border-white/12 pt-4">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-copper">
                    Resumen de la obra
                  </p>
                  <ul className="space-y-2 text-xs text-brand-ink/85">
                    {project.keyFeatures.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-copper shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {project.engineeringChallenge && (
                    <div className="rounded-xl border border-white/60 dark:border-white/12 bg-white/50 dark:bg-white/[0.06] backdrop-blur-md p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-copper">
                        <HardHat className="w-3 h-3" />
                        <span>Solución Estructural</span>
                      </div>
                      <p className="text-[11px] text-brand-muted leading-relaxed">
                        {project.engineeringChallenge}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Frosted Glass Conversion Footer */}
              <div className="shrink-0 p-3.5 sm:p-4 border-t border-black/[0.07] dark:border-white/12 bg-white/35 dark:bg-white/[0.04] space-y-2">
                <button
                  type="button"
                  onClick={openStory}
                  className="w-full min-h-10 justify-center px-4 py-2 text-xs font-semibold rounded-lg border border-brand-ink/25 text-brand-ink hover:border-brand-copper hover:text-brand-copper dark:border-white/25 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span>Ver recorrido de la obra</span>
                </button>
                {onRequestSimilar && (
                  <button
                    type="button"
                    onClick={() => onRequestSimilar(project)}
                    className="w-full min-h-10 justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-brand-ink text-white hover:bg-brand-copper hover:text-white dark:bg-brand-copper dark:text-[#0d1527] dark:hover:bg-brand-copper-light transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Solicitar visita / proyecto similar</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}

                {onSelectProject && nextProject && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={goToPrevProject}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-muted hover:text-brand-ink transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>
                    <button
                      type="button"
                      onClick={goToNextProject}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink hover:text-brand-copper transition-colors cursor-pointer min-w-0"
                    >
                      <span className="truncate max-w-[175px]">Siguiente: {nextProject.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-brand-copper shrink-0" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

      </div>

      {/* Full-Screen 8K Ultra-HD Master Lightbox Overlay */}
      {isLightboxOpen && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-modal-title"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            closeLightbox();
          }}
          className="fixed inset-0 z-60 bg-black/95 backdrop-blur-2xl flex flex-col justify-between p-3 sm:p-6 select-none animate-fade-in cursor-default focus:outline-none"
        >
          {/* Lightbox Top Control Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-2 sm:gap-4 p-2.5 sm:p-3 bg-white/10 backdrop-blur-md rounded-xl border border-white/15 text-white z-20 shrink-0"
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <span id="lightbox-modal-title" className="text-[11px] sm:text-xs font-semibold tracking-wider text-brand-copper-light flex items-center gap-1.5 uppercase whitespace-nowrap">
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Visor 8K</span>
                <span className="hidden sm:inline">Visor de Alta Resolución</span>
              </span>
              <span aria-hidden="true" className="text-white/30 hidden sm:inline">·</span>
              <span className="text-xs font-medium text-white/90 hidden sm:inline font-mono tabular-nums truncate">
                {project.title} · Vista {activeMediaIdx + 1}/{visibleGallery.length}
              </span>
              {activeMedia?.resolution && (
                <span className="text-brand-copper-light text-[11px] font-mono tabular-nums hidden md:inline whitespace-nowrap">
                  ({activeMedia.resolution})
                </span>
              )}
            </div>

            {/* Zoom & Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center bg-black/40 rounded-full p-0.5 sm:p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                  aria-label="Reducir zoom"
                  className="p-1.5 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white cursor-pointer"
                  title="Reducir zoom"
                >
                  <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <span aria-live="polite" className="text-[11px] font-mono px-1.5 sm:px-2 text-white/90 min-w-10 sm:min-w-12 text-center tabular-nums">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                  aria-label="Aumentar zoom"
                  className="p-1.5 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white cursor-pointer"
                  title="Aumentar zoom 8K"
                >
                  <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  aria-label="Restablecer zoom al 100%"
                  className="p-1.5 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white cursor-pointer ml-0.5 sm:ml-1"
                  title="Restablecer tamaño (100%)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsLightboxOpen(false);
                  setZoomLevel(1);
                }}
                className="p-1.5 sm:p-2 bg-white/15 hover:bg-white/30 rounded-full text-white transition-colors cursor-pointer"
                aria-label="Cerrar visor"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Central Image Viewport with Pan/Zoom and Navigation */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center overflow-hidden my-3"
          >
            {visibleGallery.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setActiveMediaIdx((prev) => (prev - 1 + visibleGallery.length) % visibleGallery.length);
                  setZoomLevel(1);
                }}
                className="absolute left-2 sm:left-4 z-30 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 transition-all hover:scale-110 cursor-pointer shadow-xl"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <div className="w-full h-full flex items-center justify-center overflow-auto p-2">
              <ResponsivePicture
                src={displayUrl}
                alt={activeMedia?.caption || project.title}
                fallbackSrc={project.heroImage}
                sizes="100vw"
                loading="eager"
                fetchPriority="high"
                className="contents"
                style={{
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: 'center center',
                  transition: 'transform 0.18s ease-out',
                  maxHeight: '82vh',
                }}
                imgClassName="max-w-full object-contain rounded-xl shadow-2xl pointer-events-auto transition-transform"
                onError={(e) => handleImageError(e, project.heroImage)}
              />
            </div>

            {visibleGallery.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setActiveMediaIdx((prev) => (prev + 1) % visibleGallery.length);
                  setZoomLevel(1);
                }}
                className="absolute right-2 sm:right-4 z-30 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 transition-all hover:scale-110 cursor-pointer shadow-xl"
                aria-label="Siguiente foto"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Lightbox Bottom Info & Thumbnails Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/15 text-white z-20 shrink-0 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-medium text-white/95">
                {activeMedia?.caption}
              </p>
              <div className="text-[11px] font-mono text-white/60 flex items-center gap-2">
                <span>{project.location}</span>
                <span>·</span>
                <span className="text-brand-copper-light font-bold">GARAM 8K MASTER ARCHIVE</span>
              </div>
            </div>

            {visibleGallery.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
                {visibleGallery.map((media, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Ver fotografía ${idx + 1}: ${media.caption}`}
                    aria-current={activeMediaIdx === idx ? 'true' : undefined}
                    onClick={() => {
                      setActiveMediaIdx(idx);
                      setZoomLevel(1);
                    }}
                    className={`relative w-16 h-11 sm:w-20 sm:h-13 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                      activeMediaIdx === idx
                        ? 'border-amber-400 ring-2 ring-amber-400 scale-105 opacity-100'
                        : 'border-white/20 opacity-50 hover:opacity-90'
                    }`}
                  >
                    <BlurUpImage
                      src={media.url}
                      alt={media.caption}
                      fallbackSrc={project.heroImage}
                      sizes="96px"
                      loading="lazy"
                      rootMargin="120px"
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {isStoryOpen && (
        <Suspense fallback={null}>
          <LazyProjectStory
            project={project}
            nextProject={nextProject}
            onClose={closeStory}
            onRequestSimilar={
              onRequestSimilar
                ? (p) => {
                    closeStory();
                    onRequestSimilar(p);
                  }
                : undefined
            }
            onOpenNext={onSelectProject}
          />
        </Suspense>
      )}
    </div>
  );
};
