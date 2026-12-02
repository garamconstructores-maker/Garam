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
  Compass,
  Camera,
  FileText,
  Boxes,
  Share2,
  Check,
  Play,
  ArrowUpRight,
} from 'lucide-react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

interface ProjectDetailModalProps {
  project: Project | null;
  onSelectProject?: (project: Project) => void;
  onRequestSimilar?: (project: Project) => void;
  onClose: () => void;
}

type ModalTab = 'gallery' | 'memoria' | 'materials';

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onSelectProject,
  onRequestSimilar,
  onClose,
}) => {
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>('gallery');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [linkCopied, setLinkCopied] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);

  // Touch swipe tracking refs
  const touchStartRef = useRef<{ x: number; y: number; time: number; ignore: boolean } | null>(
    null
  );

  useEffect(() => {
    setActiveMediaIdx(0);
    setActiveStage(null);
    setActiveTab('gallery');
    setIsLightboxOpen(false);
    setZoomLevel(1);
    setLinkCopied(false);
  }, [project?.id]);

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
    setZoomLevel(1);
  }, []);

  useAccessibleDialog(Boolean(project) && !isLightboxOpen, modalRef, onClose);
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
      if (e.key === 'ArrowRight' && (activeTab === 'gallery' || isLightboxOpen)) {
        setActiveMediaIdx((prev) => (prev + 1) % visibleGallery.length);
        setZoomLevel(1);
      } else if (e.key === 'ArrowLeft' && (activeTab === 'gallery' || isLightboxOpen)) {
        setActiveMediaIdx((prev) => (prev - 1 + visibleGallery.length) % visibleGallery.length);
        setZoomLevel(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, project, activeTab, visibleGallery.length]);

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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-md overflow-y-auto animate-fade-in font-sans cursor-pointer print:hidden"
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
        className="relative w-full max-w-5xl my-auto ios-glass-modal rounded-xl overflow-hidden flex flex-col max-h-[92vh] cursor-default touch-pan-y focus:outline-none"
      >
        
        {/* Top Sticky Header */}
        <div className="sticky top-0 z-20 ios-glass px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b border-brand-stone/80">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="font-semibold text-brand-ink tracking-wider uppercase truncate">
              {project.category}
            </span>
            <span aria-hidden="true" className="text-brand-muted">·</span>
            <span className="font-medium text-brand-muted truncate">
              {project.location}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha del proyecto"
            title="Cerrar (Esc)"
            className="flex size-9 items-center justify-center rounded-md text-brand-muted hover:text-brand-ink hover:bg-brand-paper transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Animated Project Body (Image-First Editorial Layout) */}
        <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
          <motion.div
            key={project.id}
            custom={slideDirection}
            initial={{ opacity: 0, x: slideDirection * 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDirection * -36 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="p-4 sm:p-7 overflow-y-auto space-y-4 sm:space-y-5"
          >
            {/* Minimalist Editorial Title & Underline Tabs Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-brand-stone/80 pb-3.5">
              <h1
                id="project-modal-title"
                className="font-editorial editorial-title-display text-3xl font-normal text-brand-ink sm:text-5xl text-balance"
              >
                {project.title}
              </h1>

              {/* Minimalist Tab Navigation */}
              <div
                role="tablist"
                aria-label="Secciones de la obra"
                className="flex items-center gap-5 overflow-x-auto scrollbar-none shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'gallery'}
                  onClick={() => setActiveTab('gallery')}
                  className={`relative flex items-center gap-1.5 pb-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'gallery'
                      ? 'text-brand-ink'
                      : 'text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  {project.gallery.some((m) => m.type === 'video') ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-brand-copper fill-brand-copper" />
                      <span>Video y Fotos</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5 text-brand-copper" />
                      <span>Fotos</span>
                    </>
                  )}
                  {activeTab === 'gallery' && (
                    <motion.span
                      layoutId="projectModalTabIndicator"
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-copper rounded-full"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'memoria'}
                  onClick={() => setActiveTab('memoria')}
                  className={`relative flex items-center gap-1.5 pb-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'memoria'
                      ? 'text-brand-ink'
                      : 'text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-brand-copper" />
                  <span>Memoria</span>
                  {activeTab === 'memoria' && (
                    <motion.span
                      layoutId="projectModalTabIndicator"
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-copper rounded-full"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  )}
                </button>

                {project.detailedMaterials && project.detailedMaterials.length > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'materials'}
                    onClick={() => setActiveTab('materials')}
                    className={`relative flex items-center gap-1.5 pb-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'materials'
                        ? 'text-brand-ink'
                        : 'text-brand-muted hover:text-brand-ink'
                    }`}
                  >
                    <Boxes className="w-3.5 h-3.5 text-brand-copper" />
                    <span>Materiales</span>
                    {activeTab === 'materials' && (
                      <motion.span
                        layoutId="projectModalTabIndicator"
                        className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-copper rounded-full"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* TAB 1: Unobstructed Photography Showcase */}
            {activeTab === 'gallery' && (
              <div className="space-y-3">
                {stages.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Etapas de la obra">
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
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide transition-colors cursor-pointer border ${
                            selected
                              ? 'bg-brand-navy text-white border-brand-navy dark:bg-brand-copper dark:border-brand-copper'
                              : 'bg-brand-surface text-brand-muted border-brand-stone hover:text-brand-ink hover:border-brand-ink/40'
                          }`}
                        >
                          {stage ?? 'Todas'} <span className="opacity-70 font-mono">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeMedia && (
                  <div className="space-y-2">
                    {activeMedia.type === 'antes_despues' ? (
                      <div data-no-project-swipe="true">
                        <Suspense
                          fallback={
                            <div className="aspect-[16/10] sm:aspect-[16/9] max-h-[58vh] w-full rounded-xl bg-slate-950/60 border border-brand-stone" />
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
                          className="relative aspect-[16/10] sm:aspect-[16/9] max-h-[58vh] w-full rounded-xl bg-black overflow-hidden border border-brand-stone"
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
                            <div className="flex flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Capítulos de video">
                              {videoEntries.map(({ media, idx }, vIdx) => {
                                const shortLabel =
                                  media.caption.split('·')[1]?.trim().slice(0, 34) || `Recorrido ${vIdx + 1}`;
                                return (
                                  <button
                                    key={media.videoUrl || idx}
                                    type="button"
                                    onClick={() => setActiveMediaIdx(idx)}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer border ${
                                      activeMediaIdx === idx
                                        ? 'bg-brand-copper text-[#0d1527] border-brand-copper font-semibold'
                                        : 'bg-brand-surface text-brand-muted border-brand-stone hover:text-brand-ink'
                                    }`}
                                  >
                                    <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                                    <span className="truncate max-w-[180px]">{shortLabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                        <p className="text-[11px] text-brand-muted truncate px-0.5">
                          {activeMedia.caption}
                        </p>
                      </>
                    ) : (
                      <>
                        <div
                          onClick={() => setIsLightboxOpen(true)}
                          className="relative aspect-[16/10] sm:aspect-[16/9] max-h-[58vh] w-full rounded-xl bg-slate-950 overflow-hidden border border-brand-stone group cursor-zoom-in"
                          title="Ampliar fotografía"
                        >
                          <div className="w-full h-full transition-transform duration-500 group-hover:scale-[1.02]">
                            <BlurUpImage
                              src={activeMedia.url}
                              alt={activeMedia.caption}
                              fallbackSrc={project.heroImage}
                              sizes="(max-width: 767px) 100vw, 960px"
                              loading="eager"
                              fetchPriority="high"
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover object-center"
                            />
                          </div>

                          {/* Subtle Top-Corner Controls Only (No Bottom Text Overlay) */}
                          <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
                            <span className="px-2.5 py-1 bg-black/55 backdrop-blur-md rounded-md text-white text-[11px] font-mono tabular-nums font-medium pointer-events-auto">
                              {activeMediaIdx + 1} / {visibleGallery.length}
                            </span>

                            <button
                              type="button"
                              aria-label="Ampliar en pantalla completa"
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsLightboxOpen(true);
                              }}
                              className="p-2 bg-black/55 hover:bg-black/80 backdrop-blur-md rounded-md text-white transition-all cursor-pointer pointer-events-auto border border-white/15"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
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
                                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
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
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-md opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>

                        <p className="text-[11px] text-brand-muted truncate px-0.5">
                          {activeMedia.caption}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Gallery Thumbnails Strip */}
                {visibleGallery.length > 1 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-2.5 pt-1">
                    {visibleGallery.map((media, idx) => (
                      <button
                        key={`${media.url}-${idx}`}
                        type="button"
                        aria-label={`Seleccionar vista ${idx + 1}: ${media.caption}`}
                        aria-current={activeMediaIdx === idx ? 'true' : undefined}
                        onClick={() => setActiveMediaIdx(idx)}
                        className={`relative aspect-[16/10] rounded-lg overflow-hidden transition-all border cursor-pointer group ${
                          activeMediaIdx === idx
                            ? 'border-brand-ink ring-2 ring-brand-ink opacity-100'
                            : 'border-brand-stone opacity-65 hover:opacity-100 hover:border-brand-ink/50'
                        }`}
                      >
                        <div className="w-full h-full transition-transform duration-300 group-hover:scale-105">
                          <BlurUpImage
                            src={media.url}
                            alt={media.caption}
                            fallbackSrc={project.heroImage}
                            sizes="(max-width: 640px) 25vw, 180px"
                            loading="lazy"
                            rootMargin="120px"
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover"
                          />
                        </div>
                        {media.type === 'video' && (
                          <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                            <Play className="w-2.5 h-2.5 fill-current" />
                            Video
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Concise Memoria & Engineering */}
            {activeTab === 'memoria' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-1">
                <div className="md:col-span-7 space-y-4">
                  <div className="text-[11px] font-semibold text-brand-muted tracking-wider uppercase flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-brand-copper" />
                    <span>{project.location} · {project.subtitle}</span>
                  </div>
                  <p className="text-sm text-brand-ink/90 leading-relaxed font-normal">
                    {project.memoria}
                  </p>

                  {project.engineeringChallenge && (
                    <div className="pt-4 border-t border-brand-stone space-y-1.5">
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-brand-ink tracking-wider uppercase">
                        <HardHat className="w-3.5 h-3.5 text-brand-copper" />
                        <span>Solución Estructural</span>
                      </div>
                      <p className="text-xs text-brand-muted leading-relaxed font-normal">
                        {project.engineeringChallenge}
                      </p>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 bg-white p-5 rounded-xl border border-brand-stone self-start">
                  <ul className="space-y-2.5 text-xs text-brand-muted">
                    {project.keyFeatures.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-copper shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* TAB 3: Compact Materiality Grid */}
            {activeTab === 'materials' && project.detailedMaterials && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-1">
                {project.detailedMaterials.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-white rounded-xl border border-brand-stone space-y-2 hover:border-brand-ink/30 transition-all"
                  >
                    <h4 className="font-editorial text-lg font-normal text-brand-ink border-b border-brand-stone/70 pb-1.5">
                      {item.name}
                    </h4>
                    <div className="text-brand-ink font-mono text-[11px] leading-relaxed">
                      {item.spec}
                    </div>
                    <div className="text-brand-muted text-[11px] leading-relaxed pt-1 border-t border-brand-stone/50">
                      {item.application}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Modal Footer Actions + Touch Swipe Hint */}
        <div className="p-4 sm:p-6 bg-brand-paper border-t border-brand-stone flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-brand-muted">
            <span className="hidden sm:inline">GARAM CONSTRUCTORES · PORTAFOLIO 2026</span>
            {onSelectProject && prevProject && nextProject && (
              <span className="sm:hidden text-[11px] text-brand-muted">
                Desliza horizontalmente para cambiar de obra
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full sm:w-auto sm:ml-auto">
            {onRequestSimilar && (
              <button
                type="button"
                onClick={() => onRequestSimilar(project)}
                className="w-full sm:w-auto justify-center px-4 py-2.5 text-xs font-semibold rounded-md bg-brand-copper text-[#0d1527] hover:bg-brand-copper-light transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <span>Solicitar visita / proyecto similar</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-live="polite"
              className="px-4 py-2.5 text-xs font-semibold rounded-md border border-brand-stone bg-white text-brand-ink hover:bg-brand-paper transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {linkCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-brand-copper" />
                  <span>Compartir enlace</span>
                </>
              )}
            </button>

            {onSelectProject && nextProject && (
              <button
                type="button"
                onClick={goToNextProject}
                className="max-w-full sm:max-w-[260px] px-4 py-2.5 text-xs font-semibold rounded-md border border-brand-stone bg-white text-brand-ink hover:bg-brand-paper transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span className="truncate">Siguiente: {nextProject.title}</span>
                <ChevronRight className="w-3.5 h-3.5 text-brand-copper shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 text-xs font-semibold rounded-md bg-brand-ink text-white hover:bg-brand-ink/90 transition-all cursor-pointer whitespace-nowrap"
            >
              Cerrar Ficha
            </button>
          </div>
        </div>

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
                {project.title} · Vista {activeMediaIdx + 1}/{project.gallery.length}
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
    </div>
  );
};
