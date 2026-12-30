import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, FileText, Pause, Play, X } from 'lucide-react';
import { Project, ProjectMedia } from '../types/portfolio';
import { responsiveSrcSet, variantUrl } from '../utils/responsiveImage';
import { isRenderMedia } from '../utils/mediaKind';
import { resolveMediaUrl } from '../config';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Recorrido "story scroll" de una obra: imágenes y video a pantalla completa, con el nombre de la obra al pie.
 * Cada deslizamiento lleva al siguiente paso a pantalla completa con un fundido.
 * Los pasos se agrupan por capítulos (etapa de la obra o tipo de medio).
 * Los clips se reproducen al entrar (silenciados, en línea), se precarga el siguiente
 * y, al terminar un clip, el recorrido avanza solo al paso siguiente.
 * Este componente solo se monta en el cliente (no forma parte del prerender).
 */

interface ProjectStoryProps {
  project: Project;
  onClose: () => void;
  /** Cierra solo el recorrido y deja a la vista la ficha de la obra. */
  onViewDetails: () => void;
  onRequestSimilar?: () => void;
}

/** idle: el clip no ha arrancado (movimiento reducido o autoplay bloqueado). */
type PlayState = 'idle' | 'playing' | 'paused';

interface Step {
  media: ProjectMedia;
  chapter: string;
}

interface Chapter {
  label: string;
  start: number;
  count: number;
}

const TYPE_LABEL: Record<ProjectMedia['type'], string> = {
  render: 'Render',
  obra: 'Obra',
  interior: 'Interiores',
  video: 'Video',
  planta: 'Planta',
  antes_despues: 'Antes y después',
};

const pad = (n: number) => String(n).padStart(2, '0');

const FOCUS_RING =
  // '!' gana a la regla global de :focus-visible (fuera de capa) y evita el contorno cobre doble.
  'focus-visible:outline-none! focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black';

const ACTION_CLASS = `pointer-events-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-black/55 px-3 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-black ${FOCUS_RING}`;

interface StoryLayerProps {
  media: ProjectMedia;
  active: boolean;
  /** Paso siguiente al activo: se precarga para que entre sin espera. */
  upcoming: boolean;
  /** Activo, siguiente o ya visto: solo entonces se monta la imagen o el video. */
  near: boolean;
  eager?: boolean;
  playing: boolean;
  onProgress: (fraction: number) => void;
  onEnded: () => void;
  onAutoplayBlocked: () => void;
}

const StoryLayer: React.FC<StoryLayerProps> = ({
  media,
  active,
  upcoming,
  near,
  eager,
  playing,
  onProgress,
  onEnded,
  onAutoplayBlocked,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const showVideo = Boolean(media.videoUrl) && !videoFailed;

  // Cada vez que se entra al paso, el clip empieza desde el principio.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (active) v.currentTime = 0;
    else v.pause();
  }, [active, showVideo]);

  // Reproducir o pausar según el estado global (botón Pausar/Reanudar).
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !active) return;
    if (playing) {
      void v.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'NotAllowedError') onAutoplayBlocked();
      });
    } else {
      v.pause();
    }
  }, [active, showVideo, playing, onAutoplayBlocked]);

  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-[900ms] ease-out motion-reduce:transition-none ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {!near ? null : showVideo ? (
        <video
          ref={videoRef}
          src={resolveMediaUrl(media.videoUrl!)}
          poster={variantUrl(media.url, 1280)}
          muted
          playsInline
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
          // Zoom lento al entrar; sin zoom con movimiento reducido.
          className={`size-full object-cover transition-transform duration-[6000ms] ease-out motion-reduce:transition-none motion-reduce:scale-100 ${
            active ? 'scale-[1.06]' : 'scale-100'
          }`}
        />
      )}
    </div>
  );
};

export const ProjectStory: React.FC<ProjectStoryProps> = ({ project, onClose, onViewDetails, onRequestSimilar }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const clipFillRef = useRef<HTMLSpanElement | null>(null);
  const pendingRef = useRef<number | null>(null);
  const pendingTimerRef = useRef<number | undefined>(undefined);
  const hintId = useId();
  const reduced = useReducedMotion();
  useAccessibleDialog(true, rootRef, onClose);

  // Pasos agrupados en capítulos consecutivos.
  const { steps, chapters } = useMemo(() => {
    const items = project.gallery.filter((m) => m.type !== 'antes_despues');
    const source = items.length
      ? items
      : [{ type: 'obra', url: project.heroImage, caption: project.title } as ProjectMedia];
    // Se respeta el orden de la galería: un capítulo nuevo empieza cuando cambia la etapa.
    const stepList: Step[] = [];
    const chapterList: Chapter[] = [];
    for (const m of source) {
      const label = m.stage?.trim() || TYPE_LABEL[m.type];
      const last = chapterList[chapterList.length - 1];
      if (last && last.label === label) last.count += 1;
      else chapterList.push({ label, start: stepList.length, count: 1 });
      stepList.push({ media: m, chapter: label });
    }
    return { steps: stepList, chapters: chapterList };
  }, [project]);

  const total = steps.length;
  const hasVideo = steps.some((s) => Boolean(s.media.videoUrl));
  const [active, setActive] = useState(0);
  const [playState, setPlayState] = useState<PlayState>(() => (reduced ? 'idle' : 'playing'));
  const [announcement, setAnnouncement] = useState('');
  const playing = playState === 'playing';
  // Pasos ya vistos: siguen montados para que el fundido de salida no se corte.
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    setVisited((prev) => (prev.has(active) ? prev : new Set(prev).add(active)));
  }, [active]);

  // Si la preferencia cambia a movimiento reducido, los clips dejan de arrancar solos.
  useEffect(() => {
    if (reduced) setPlayState((s) => (s === 'playing' ? 'idle' : s));
  }, [reduced]);

  // Barra de progreso superior: scroll pasivo + rAF, sin re-render por frame.
  useLayoutEffect(() => {
    const root = scrollRef.current;
    const bar = progressRef.current;
    if (!root || !bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = root.scrollHeight - root.clientHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, root.scrollTop / max)) : 1;
      bar.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [total]);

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
  }, [steps]);

  // Anuncio para lectores de pantalla cuando el paso se asienta (no en cada frame).
  useEffect(() => {
    if (pendingRef.current === active) pendingRef.current = null;
    const step = steps[active];
    if (!step) return;
    const id = window.setTimeout(() => {
      const caption = step.media.caption?.trim();
      setAnnouncement(`Paso ${active + 1} de ${total}, ${isRenderMedia(project, step.media) ? 'render, ' : ''}${step.chapter}${caption ? `: ${caption}` : ''}`);
    }, 450);
    return () => window.clearTimeout(id);
  }, [active, project, steps, total]);

  useEffect(() => () => window.clearTimeout(pendingTimerRef.current), []);

  const goTo = useCallback(
    (index: number) => {
      const root = scrollRef.current;
      const clamped = Math.min(total - 1, Math.max(0, index));
      const target = root?.querySelector<HTMLElement>(`[data-step="${clamped}"]`);
      if (!root || !target) return;
      // Recuerda el destino para que pulsaciones rápidas sigan avanzando durante el desplazamiento.
      pendingRef.current = clamped;
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(() => {
        pendingRef.current = null;
      }, 1000);
      root.scrollTo({ top: target.offsetTop, behavior: reduced ? 'auto' : 'smooth' });
    },
    [reduced, total]
  );

  // Progreso del clip activo en su punto de navegación, por ref.
  const handleProgress = useCallback((fraction: number) => {
    const fill = clipFillRef.current;
    if (fill) fill.style.transform = `scaleX(${Math.max(fraction, 0.04)})`;
  }, []);

  const handleAutoplayBlocked = useCallback(() => setPlayState('idle'), []);

  // Al terminar un clip se pasa al siguiente paso; el último vuelve a empezar.
  const handleEnded = useCallback(() => {
    if (!playing) return;
    if (active < total - 1) goTo(active + 1);
    else {
      const v = rootRef.current?.querySelector<HTMLVideoElement>(`[data-layer="${active}"] video`);
      if (v) {
        v.currentTime = 0;
        void v.play().catch(() => undefined);
      }
    }
  }, [active, total, goTo, playing]);

  const togglePlay = useCallback(() => {
    setPlayState((s) => (s === 'playing' ? 'paused' : 'playing'));
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const onButton = (e.target as HTMLElement).closest('button') !== null;
    const base = pendingRef.current ?? active;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowRight':
      case 'PageDown':
        next = base + 1;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
      case 'PageUp':
        next = base - 1;
        break;
      case ' ':
        // Espacio en un botón lo activa; no se intercepta.
        if (onButton) return;
        next = e.shiftKey ? base - 1 : base + 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = total - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    goTo(next);
  };

  const current = steps[active] ?? steps[0];
  const playLabel = playState === 'playing' ? 'Pausar' : playState === 'paused' ? 'Reanudar' : 'Reproducir';

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Recorrido visual de ${project.title}`}
      aria-describedby={hintId}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-[80] bg-black focus:outline-none"
    >
      <p id={hintId} className="sr-only">
        Use las flechas para avanzar o retroceder. Escape para cerrar.
      </p>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Capas fijas a pantalla completa */}
      <div className="absolute inset-0 overflow-hidden">
        {steps.map((s, i) => (
          <div key={`${s.media.url}-${i}`} data-layer={i} className="contents">
            <StoryLayer
              media={s.media}
              active={i === active}
              upcoming={i === active + 1}
              near={i === active || i === active + 1 || visited.has(i)}
              eager={i === 0}
              playing={playing}
              onProgress={handleProgress}
              onEnded={handleEnded}
              onAutoplayBlocked={handleAutoplayBlocked}
            />
          </div>
        ))}
      </div>

      {/* Bloques invisibles que marcan el paso de una capa a otra al deslizar */}
      <div
        ref={scrollRef}
        className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain scrollbar-none [scrollbar-width:none]"
      >
        {steps.map((s, i) => (
          <div key={`${s.media.url}-step-${i}`} data-step={i} className="h-[100svh] snap-start" />
        ))}
      </div>

      {/* Progreso del recorrido */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-white/80"
        style={{ transform: 'scaleX(0)' }}
      />

      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar el recorrido"
        title="Cerrar (Esc)"
        className={`absolute right-3 top-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-white hover:text-black sm:right-5 sm:top-5 ${FOCUS_RING}`}
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      {/* Degradado inferior para el contraste de los controles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/85 via-black/55 to-transparent"
      />

      {/* Barra de controles inferior */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
        <div className="mb-2 text-white sm:mb-0">
          <h2 className="font-editorial text-3xl font-medium leading-none text-balance sm:text-5xl">{project.title}</h2>
          <p className="mt-2 text-sm text-white/90">
            {project.location} · {project.status}
          </p>
        </div>
        <nav
          aria-label="Pasos del recorrido"
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1"
        >
          {chapters.map((chapter) => (
            <div key={`${chapter.label}-${chapter.start}`} role="group" aria-label={chapter.label} className="flex items-center">
              {steps.slice(chapter.start, chapter.start + chapter.count).map((s, offset) => {
                const i = chapter.start + offset;
                const isActive = i === active;
                const isVideo = Boolean(s.media.videoUrl);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Ir al paso ${i + 1} de ${total}${isVideo ? ' (video)' : ''}`}
                    aria-current={isActive ? 'step' : undefined}
                    className={`group pointer-events-auto flex h-6 cursor-pointer items-center justify-center rounded-[2px] transition-[width] duration-300 motion-reduce:transition-none ${
                      isActive ? 'w-10' : 'w-6'
                    } ${FOCUS_RING}`}
                  >
                    <span
                      className={`relative block h-0.5 overflow-hidden transition-[width] duration-300 motion-reduce:transition-none ${
                        // Halo oscuro: el trazo mantiene 3:1 sobre fotos claras en cualquier fila.
                        isActive
                          ? 'w-8 bg-white/45 shadow-[0_0_0_1px_rgba(0,0,0,0.7)]'
                          : 'w-3 bg-white/85 shadow-[0_0_0_1px_rgba(0,0,0,0.7)] group-hover:bg-white'
                      }`}
                    >
                      {isActive && (
                        <span
                          ref={clipFillRef}
                          className="absolute inset-0 origin-left bg-white"
                          style={{ transform: isVideo ? 'scaleX(0.04)' : 'scaleX(1)' }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-xs leading-none tracking-[0.06em] text-white">
            {isRenderMedia(project, current.media) && 'Render · '}
            {current.chapter} · {pad(active + 1)} / {pad(total)}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onViewDetails} className={ACTION_CLASS}>
              <FileText className="size-4 shrink-0" aria-hidden="true" />
              Ver ficha
            </button>
            {onRequestSimilar && (
              <button type="button" onClick={onRequestSimilar} className={ACTION_CLASS}>
                Solicitar estudio
                <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
              </button>
            )}
            {hasVideo && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playLabel}
                title={playLabel}
                className={`pointer-events-auto inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-white hover:text-black ${FOCUS_RING}`}
              >
                {playing ? (
                  <Pause className="size-4" aria-hidden="true" />
                ) : (
                  <Play className="size-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectStory;
