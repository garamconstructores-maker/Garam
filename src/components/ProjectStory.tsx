import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll } from 'framer-motion';
import { X } from 'lucide-react';
import { Project, ProjectMedia } from '../types/portfolio';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Recorrido "story scroll" de una obra: solo imágenes. Cada deslizamiento lleva a la
 * siguiente foto (o video) a pantalla completa con un fundido; sin textos encima.
 */

interface ProjectStoryProps {
  project: Project;
  onClose: () => void;
}

const StoryImage: React.FC<{ media: ProjectMedia; active: boolean; eager?: boolean; reduced: boolean }> = ({
  media,
  active,
  eager,
  reduced,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const showVideo = Boolean(media.videoUrl) && !videoFailed;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) void v.play().catch(() => undefined);
    else v.pause();
  }, [active, showVideo]);

  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-[900ms] ease-out ${active ? 'opacity-100' : 'opacity-0'}`}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          src={media.videoUrl}
          poster={media.url}
          muted
          loop
          playsInline
          preload={active ? 'auto' : 'none'}
          onError={() => setVideoFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <img
          src={media.url}
          srcSet={responsiveSrcSet(media.url)}
          sizes="100vw"
          alt={active ? media.caption : ''}
          loading={eager ? 'eager' : 'lazy'}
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
  const { scrollYProgress } = useScroll({ container: scrollRef });

  // La foto activa es la del bloque que ocupa el centro de la pantalla.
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

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Presentación de imágenes de ${project.title}`}
      tabIndex={-1}
      className="fixed inset-0 z-[80] bg-black focus:outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.5 }}
    >
      {/* Fotos fijas a pantalla completa */}
      <div className="absolute inset-0 overflow-hidden">
        {media.map((m, i) => (
          <StoryImage key={`${m.url}-${i}`} media={m} active={i === active} eager={i === 0} reduced={reduced} />
        ))}
      </div>

      {/* Bloques invisibles que marcan el paso de una foto a otra al deslizar */}
      <div ref={scrollRef} className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain scrollbar-none [scrollbar-width:none]">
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
        aria-label="Cerrar la presentación"
        title="Cerrar (Esc)"
        className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm hover:bg-white hover:text-black transition-colors cursor-pointer sm:right-6 sm:top-6"
      >
        <X className="size-4" />
      </button>
      <div className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1.5" aria-hidden="true">
        {media.map((_, i) => (
          <span
            key={i}
            className={`h-1 rounded-full transition-all duration-500 ${i === active ? 'w-8 bg-white' : 'w-3 bg-white/40'}`}
          />
        ))}
      </div>
    </motion.div>
  );
};

export default ProjectStory;
