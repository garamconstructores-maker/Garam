import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll } from 'framer-motion';
import { X } from 'lucide-react';
import { Project, ProjectMedia } from '../types/portfolio';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { resolveMediaUrl } from '../config';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Recorrido "story scroll" de una obra: solo imágenes y video, sin textos encima.
 * Cada deslizamiento lleva al siguiente paso a pantalla completa con un fundido.
 * Los clips se reproducen al entrar (silenciados, en línea), se precarga el siguiente
 * y, al terminar un clip, el recorrido avanza solo al paso siguiente.
 */

interface ProjectStoryProps {
  project: Project;
  onClose: () => void;
}

interface StoryLayerProps {
  media: ProjectMedia;
  active: boolean;
  /** Paso siguiente al activo: se precarga para que entre sin espera. */
  upcoming: boolean;
  eager?: boolean;
  reduced: boolean;
  onProgress: (fraction: number) => void;
  onEnded: () => void;
}

const StoryLayer: React.FC<StoryLayerProps> = ({ media, active, upcoming, eager, reduced, onProgress, onEnded }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const showVideo = Boolean(media.videoUrl) && !videoFailed;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) {
      // Cada vez que se entra al paso, el clip empieza desde el principio.
      v.currentTime = 0;
      if (!reduced) void v.play().catch(() => undefined);
    } else {
      v.pause();
    }
  }, [active, showVideo, reduced]);

  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-[900ms] ease-out ${active ? 'opacity-100' : 'opacity-0'}`}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          src={resolveMediaUrl(media.videoUrl!)}
          poster={media.url}
          muted
          playsInline
          // Con movimiento reducido el clip no arranca solo: queda la portada fija.
          preload={active || upcoming ? 'auto' : 'none'}
          onTimeUpdate={(e) => {
            if (!active) return;
            const v = e.currentTarget;
            if (v.duration) onProgress(v.currentTime / v.duration);
          }}
          onEnded={() => active && onEnded()}
          onError={() => setVideoFailed(true)}
          aria-label={active ? media.caption : undefined}
          className="size-full object-cover"
        />
      ) : (
        <img
          src={media.url}
          srcSet={responsiveSrcSet(media.url)}
          sizes="100vw"
          alt={active ? media.caption : ''}
          loading={eager || upcoming ? 'eager' : 'lazy'}
          decoding="async"
          className={`size-full object-cover ${
            reduced ? '' : `transition-transform duration-[6000ms] ease-out ${active ? 'scale-[1.06]' : 'scale-100'}`
          }`}
        />
      )}
    </div>
  );
};

export const ProjectStory: React.FC<ProjectStoryProps> = ({ project, onClose }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  useAccessibleDialog(true, rootRef, onClose);

  const media = useMemo(() => {
    const items = project.gallery.filter((m) => m.type !== 'antes_despues');
    return items.length ? items : [{ type: 'obra', url: project.heroImage, caption: project.title } as ProjectMedia];
  }, [project]);

  const [active, setActive] = useState(0);
  const [clipProgress, setClipProgress] = useState(0);
  const { scrollYProgress } = useScroll({ container: scrollRef });

  useEffect(() => setClipProgress(0), [active]);

  // El paso activo es el bloque que ocupa el centro de la pantalla.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        }
      },
      { root, rootMargin: '-50% 0px -50% 0px' }
    );
    root.querySelectorAll('[data-step]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [media]);

  const goTo = useCallback(
    (index: number) => {
      const root = scrollRef.current;
      const target = root?.querySelector<HTMLElement>(`[data-step="${index}"]`);
      if (root && target) root.scrollTo({ top: target.offsetTop, behavior: reduced ? 'auto' : 'smooth' });
    },
    [reduced]
  );

  // Al terminar un clip se pasa al siguiente paso; el último vuelve a empezar.
  const handleEnded = useCallback(() => {
    if (active < media.length - 1) goTo(active + 1);
    else {
      const v = rootRef.current?.querySelector<HTMLVideoElement>(`[data-layer="${active}"] video`);
      if (v) {
        v.currentTime = 0;
        void v.play().catch(() => undefined);
      }
    }
  }, [active, media.length, goTo]);

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Recorrido visual de ${project.title}`}
      tabIndex={-1}
      className="fixed inset-0 z-[80] bg-black focus:outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.5 }}
    >
      {/* Capas fijas a pantalla completa */}
      <div className="absolute inset-0 overflow-hidden">
        {media.map((m, i) => (
          <div key={`${m.url}-${i}`} data-layer={i} className="contents">
            <StoryLayer
              media={m}
              active={i === active}
              upcoming={i === active + 1}
              eager={i === 0}
              reduced={reduced}
              onProgress={setClipProgress}
              onEnded={handleEnded}
            />
          </div>
        ))}
      </div>

      {/* Bloques invisibles que marcan el paso de una capa a otra al deslizar */}
      <div
        ref={scrollRef}
        className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain scrollbar-none [scrollbar-width:none]"
      >
        {media.map((m, i) => (
          <div key={`${m.url}-step-${i}`} data-step={i} className="h-[100svh] snap-start" />
        ))}
      </div>

      {/* Controles mínimos */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-white/80"
        style={{ scaleX: scrollYProgress }}
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar el recorrido"
        title="Cerrar (Esc)"
        className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm hover:bg-white hover:text-black transition-colors cursor-pointer sm:right-6 sm:top-6"
      >
        <X className="size-4" />
      </button>
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5">
        {media.map((m, i) => {
          const isActive = i === active;
          const isVideo = Boolean(m.videoUrl);
          return (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Ir al paso ${i + 1} de ${media.length}${isVideo ? ' (video)' : ''}`}
              aria-current={isActive ? 'step' : undefined}
              className="group flex h-4 items-center cursor-pointer"
            >
              <span
                className={`relative block h-1 overflow-hidden rounded-full transition-all duration-500 ${
                  isActive ? 'w-8 bg-white/40' : 'w-3 bg-white/40 group-hover:bg-white/70'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute inset-y-0 left-0 bg-white"
                    style={{ width: isVideo && !reduced ? `${Math.max(clipProgress, 0.04) * 100}%` : '100%' }}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};

export default ProjectStory;
