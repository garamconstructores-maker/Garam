import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionValue, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { Project, ProjectMedia } from '../types/portfolio';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { BeforeAfterSlider } from './BeforeAfterSlider';

/**
 * Recorrido "story scroll" de una obra: una presentación guiada a pantalla completa
 * que se arma sola con los datos de la obra (memoria, galería, desafío, claves y
 * materiales). El visitante solo desliza; las fotos y los textos avanzan juntos.
 */

interface ProjectStoryProps {
  project: Project;
  nextProject?: Project | null;
  onClose: () => void;
  onRequestSimilar?: (project: Project) => void;
  onOpenNext?: (project: Project) => void;
}

interface Chapter {
  id: string;
  label: string;
}

/** "Casa 33 · Patio interior con escalera…" → { title: "Patio interior…", detail } */
function splitCaption(caption: string, projectTitle: string) {
  const parts = caption.split(' · ').map((p) => p.trim()).filter(Boolean);
  if (parts[0] === projectTitle) parts.shift();
  const text = parts.join(' · ') || caption;
  const cut = text.search(/\scon\s|,\s/);
  if (cut > 18 && cut < text.length - 10) {
    return { title: text.slice(0, cut), detail: text.slice(cut).replace(/^,\s*/, '').replace(/^\s/, '') };
  }
  return { title: text, detail: '' };
}

const firstSentence = (text: string) => {
  const m = text.match(/^.+?[.!?](\s|$)/);
  return m ? m[0].trim() : text;
};

const statusLabel = (p: Project) => (p.statusYear ? `${p.status} · ${p.statusYear}` : p.status);

/* ---------- Piezas ---------- */

const StoryImage: React.FC<{ media: ProjectMedia; active: boolean; eager?: boolean }> = ({ media, active, eager }) => {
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
          className={`size-full object-cover transition-transform duration-[6000ms] ease-out ${active ? 'scale-[1.06]' : 'scale-100'}`}
        />
      )}
    </div>
  );
};

/** Texto que se "enciende" palabra por palabra al deslizar. */
const Word: React.FC<{ word: string; progress: MotionValue<number>; range: [number, number] }> = ({
  word,
  progress,
  range,
}) => {
  const opacity = useTransform(progress, range, [0.18, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block">
      {word}&nbsp;
    </motion.span>
  );
};

const WordReveal: React.FC<{
  text: string;
  container: React.RefObject<HTMLDivElement | null>;
  reduced: boolean;
  className?: string;
}> = ({ text, container, reduced, className }) => {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, container, offset: ['start 0.85', 'end 0.45'] });
  const words = text.split(/\s+/);
  if (reduced) return <p className={className}>{text}</p>;
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={`${w}-${i}`} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
      ))}
    </p>
  );
};

const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string; reduced: boolean }> = ({
  children,
  delay = 0,
  className,
  reduced,
}) => (
  <motion.div
    className={className}
    initial={reduced ? false : { opacity: 0, y: 28 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.4 }}
    transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

const Eyebrow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#d6b28d]">{children}</p>
);

/* ---------- Recorrido ---------- */

export const ProjectStory: React.FC<ProjectStoryProps> = ({
  project,
  nextProject,
  onClose,
  onRequestSimilar,
  onOpenNext,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  useAccessibleDialog(true, rootRef, onClose);

  const media = useMemo(() => project.gallery.filter((m) => m.type !== 'antes_despues'), [project]);
  const beforeAfter = useMemo(
    () => project.gallery.find((m) => m.type === 'antes_despues' && m.beforeUrl && m.afterUrl),
    [project]
  );
  const heroMedia: ProjectMedia = media[0] ?? { type: 'obra', url: project.heroImage, caption: project.title };

  const chapters: Chapter[] = useMemo(
    () =>
      [
        { id: 'portada', label: 'Portada' },
        { id: 'proyecto', label: 'El proyecto' },
        { id: 'recorrido', label: 'Recorrido' },
        project.engineeringChallenge ? { id: 'desafio', label: 'Ingeniería' } : null,
        beforeAfter ? { id: 'antes-despues', label: 'Antes y después' } : null,
        project.detailedMaterials?.length || project.materials.length ? { id: 'materiales', label: 'Materiales' } : null,
        { id: 'cierre', label: 'Tu proyecto' },
      ].filter(Boolean) as Chapter[],
    [project, beforeAfter]
  );

  const [activeChapter, setActiveChapter] = useState('portada');
  const [activeStep, setActiveStep] = useState(0);

  // Progreso general (barra superior) y efecto de la portada.
  const { scrollYProgress } = useScroll({ container: scrollRef });
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, container: scrollRef, offset: ['start start', 'end start'] });
  const heroScale = useTransform(heroProgress, [0, 1], [1, reduced ? 1 : 1.18]);
  const heroShade = useTransform(heroProgress, [0, 1], [0.35, 0.85]);
  const heroTextY = useTransform(heroProgress, [0, 1], [0, reduced ? 0 : -120]);

  // Capítulo y paso activos según lo que está en el centro de la pantalla.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          if (el.dataset.chapter) setActiveChapter(el.dataset.chapter);
          if (el.dataset.step) setActiveStep(Number(el.dataset.step));
        }
      },
      { root, rootMargin: '-48% 0px -48% 0px' }
    );
    root.querySelectorAll('[data-chapter],[data-step]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [project]);

  // Al cambiar de obra, volver al inicio del recorrido.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    setActiveStep(0);
    setActiveChapter('portada');
  }, [project.id]);

  const goTo = useCallback(
    (id: string) => {
      const el = scrollRef.current?.querySelector<HTMLElement>(`[data-chapter="${id}"]`);
      el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    },
    [reduced]
  );

  const facts = [
    { label: 'Ubicación', value: project.location },
    { label: 'Superficie', value: project.area },
    project.parcelArea ? { label: 'Parcela', value: project.parcelArea } : null,
    project.levels ? { label: 'Niveles', value: project.levels } : null,
    { label: 'Estado', value: statusLabel(project) },
  ].filter(Boolean) as { label: string; value: string }[];

  const chapterIndex = Math.max(0, chapters.findIndex((c) => c.id === activeChapter));

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Recorrido por ${project.title}`}
      tabIndex={-1}
      className="fixed inset-0 z-[80] bg-[#0b1220] text-[#f4efe6] focus:outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.5 }}
    >
      <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain scroll-smooth">
        {/* Barra superior: progreso, capítulos y cierre */}
        <div className="sticky top-0 z-30 border-b border-white/10 bg-[#0b1220]/75 pb-3 backdrop-blur-md">
          <motion.div className="h-[2px] origin-left bg-[#d6b28d]" style={{ scaleX: scrollYProgress }} />
          <div className="flex items-center justify-between gap-4 px-4 pt-3 sm:px-8">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/60">
                Recorrido · {String(chapterIndex + 1).padStart(2, '0')} / {String(chapters.length).padStart(2, '0')}
              </p>
              <p className="truncate font-editorial text-lg leading-tight">{project.title}</p>
            </div>
            <nav aria-label="Capítulos del recorrido" className="hidden md:flex items-center gap-1">
              {chapters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goTo(c.id)}
                  aria-current={c.id === activeChapter ? 'step' : undefined}
                  className={`rounded-full px-3 py-1 text-[11px] transition-colors cursor-pointer ${
                    c.id === activeChapter ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar el recorrido"
              title="Cerrar (Esc)"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-white/25 text-white hover:bg-white hover:text-[#0b1220] transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* 1 · Portada */}
        <section ref={heroRef} data-chapter="portada" className="relative -mt-[69px] h-[100svh] overflow-hidden">
          <motion.div className="absolute inset-0" style={{ scale: heroScale }}>
            <StoryImage media={heroMedia} active eager />
          </motion.div>
          <motion.div className="absolute inset-0 bg-[#0b1220]" style={{ opacity: heroShade }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220] via-transparent to-transparent" />
          <motion.div
            style={{ y: heroTextY }}
            className="absolute inset-x-0 bottom-0 px-4 pb-14 sm:px-8 sm:pb-20 lg:px-16"
          >
            <Reveal reduced={reduced}>
              <Eyebrow>
                Obra {project.number} · {project.category}
              </Eyebrow>
            </Reveal>
            <Reveal reduced={reduced} delay={0.1}>
              <h2 className="mt-4 max-w-5xl font-editorial text-6xl leading-[0.92] sm:text-8xl lg:text-[9rem]">
                {project.title}
              </h2>
            </Reveal>
            <Reveal reduced={reduced} delay={0.2}>
              <p className="mt-5 max-w-2xl text-lg text-white/80 sm:text-xl">{project.slogan}</p>
            </Reveal>
            <Reveal reduced={reduced} delay={0.35}>
              <button
                type="button"
                onClick={() => goTo('proyecto')}
                className="mt-10 inline-flex items-center gap-3 text-xs uppercase tracking-[0.25em] text-white/70 hover:text-white cursor-pointer"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-full border border-white/30">
                  <ArrowDown className="size-4 motion-safe:animate-bounce" />
                </span>
                Desliza para comenzar
              </button>
            </Reveal>
          </motion.div>
        </section>

        {/* 2 · El proyecto */}
        <section data-chapter="proyecto" className="mx-auto max-w-6xl px-4 py-28 sm:px-8 sm:py-40">
          <Reveal reduced={reduced}>
            <Eyebrow>El proyecto</Eyebrow>
          </Reveal>
          <WordReveal
            text={firstSentence(project.memoria)}
            container={scrollRef}
            reduced={reduced}
            className="mt-8 font-editorial text-3xl leading-[1.18] sm:text-5xl"
          />
          <dl className="mt-16 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-white/15 pt-10 sm:grid-cols-3 lg:grid-cols-5">
            {facts.map((f, i) => (
              <Reveal key={f.label} reduced={reduced} delay={i * 0.08}>
                <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/50">{f.label}</dt>
                <dd className="mt-2 text-lg leading-snug sm:text-xl">{f.value}</dd>
              </Reveal>
            ))}
          </dl>
          {project.memoria.length > firstSentence(project.memoria).length + 10 && (
            <Reveal reduced={reduced} className="mt-14 max-w-3xl">
              <p className="text-base leading-relaxed text-white/70 sm:text-lg">
                {project.memoria.slice(firstSentence(project.memoria).length).trim()}
              </p>
            </Reveal>
          )}
        </section>

        {/* 3 · Recorrido guiado: la foto queda fija y los textos avanzan */}
        <section data-chapter="recorrido" className="relative">
          <div className="sticky top-0 h-[100svh] overflow-hidden">
            {media.map((m, i) => (
              <StoryImage key={`${m.url}-${i}`} media={m} active={i === activeStep} />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/90 via-[#0b1220]/10 to-[#0b1220]/40 lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#0b1220]/80" />
            <div className="absolute bottom-6 left-4 flex gap-1.5 sm:left-8" aria-hidden="true">
              {media.map((_, i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-all duration-500 ${i === activeStep ? 'w-8 bg-[#d6b28d]' : 'w-3 bg-white/35'}`}
                />
              ))}
            </div>
          </div>
          <div className="relative -mt-[100svh]">
            {media.map((m, i) => {
              const { title, detail } = splitCaption(m.caption, project.title);
              return (
                <div
                  key={`${m.url}-step-${i}`}
                  data-step={i}
                  className="flex min-h-[100svh] items-center px-4 sm:px-8 lg:justify-end lg:px-16"
                >
                  <motion.article
                    initial={reduced ? false : { opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ amount: 0.6 }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full max-w-md rounded-2xl border border-white/12 bg-[#0b1220]/70 p-6 backdrop-blur-md sm:p-8"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#d6b28d]">
                      {String(i + 1).padStart(2, '0')} / {String(media.length).padStart(2, '0')}
                      {m.stage ? ` · ${m.stage}` : ''}
                      {m.videoUrl ? ' · Video' : ''}
                    </p>
                    <h3 className="mt-3 font-editorial text-3xl leading-tight sm:text-4xl">{title}</h3>
                    {detail && <p className="mt-3 text-sm leading-relaxed text-white/70 sm:text-base">{detail}</p>}
                  </motion.article>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4 · Desafío de ingeniería */}
        {project.engineeringChallenge && (
          <section data-chapter="desafio" className="bg-[#f4efe6] text-[#25225a]">
            <div className="mx-auto max-w-5xl px-4 py-28 sm:px-8 sm:py-40">
              <Reveal reduced={reduced}>
                <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#8b5e3c]">Desafío de ingeniería</p>
              </Reveal>
              <WordReveal
                text={project.engineeringChallenge}
                container={scrollRef}
                reduced={reduced}
                className="mt-8 font-editorial text-3xl leading-[1.2] sm:text-5xl"
              />
              {project.keyFeatures.length > 0 && (
                <ol className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-[#25225a]/12 bg-[#25225a]/12 sm:grid-cols-2">
                  {project.keyFeatures.map((f, i) => (
                    <Reveal key={f} reduced={reduced} delay={i * 0.06} className="bg-[#f4efe6] p-6">
                      <li className="flex gap-4">
                        <span className="font-mono text-xs text-[#8b5e3c]">{String(i + 1).padStart(2, '0')}</span>
                        <span className="text-base leading-snug">{f}</span>
                      </li>
                    </Reveal>
                  ))}
                </ol>
              )}
            </div>
          </section>
        )}

        {/* 5 · Antes y después */}
        {beforeAfter?.beforeUrl && beforeAfter.afterUrl && (
          <section data-chapter="antes-despues" className="mx-auto max-w-6xl px-4 py-28 sm:px-8 sm:py-36">
            <Reveal reduced={reduced}>
              <Eyebrow>Antes y después</Eyebrow>
              <h3 className="mt-4 font-editorial text-4xl sm:text-5xl">La transformación</h3>
            </Reveal>
            <Reveal reduced={reduced} delay={0.1} className="mt-10 overflow-hidden rounded-2xl">
              <BeforeAfterSlider
                beforeImage={beforeAfter.beforeUrl}
                afterImage={beforeAfter.afterUrl}
                caption={splitCaption(beforeAfter.caption, project.title).title}
              />
            </Reveal>
          </section>
        )}

        {/* 6 · Materiales */}
        {(project.detailedMaterials?.length || project.materials.length) > 0 && (
          <section data-chapter="materiales" className="mx-auto max-w-6xl px-4 py-28 sm:px-8 sm:py-36">
            <Reveal reduced={reduced}>
              <Eyebrow>Materialidad</Eyebrow>
              <h3 className="mt-4 max-w-3xl font-editorial text-4xl leading-tight sm:text-5xl">
                Cada material, elegido para durar.
              </h3>
            </Reveal>
            {project.detailedMaterials?.length ? (
              <div className="mt-14 divide-y divide-white/12 border-y border-white/12">
                {project.detailedMaterials.map((m, i) => (
                  <Reveal key={m.name} reduced={reduced} delay={i * 0.05}>
                    <div className="grid gap-2 py-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-10">
                      <p className="font-editorial text-2xl sm:text-3xl">{m.name}</p>
                      <div>
                        <p className="text-sm text-white/80 sm:text-base">{m.application}</p>
                        <p className="mt-1 font-mono text-[11px] leading-relaxed text-white/45">{m.spec}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            ) : (
              <div className="mt-12 flex flex-wrap gap-2">
                {project.materials.map((m) => (
                  <span key={m} className="rounded-full border border-white/20 px-4 py-2 text-sm">
                    {m}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 7 · Cierre */}
        <section data-chapter="cierre" className="relative overflow-hidden">
          <div className="absolute inset-0 opacity-30">
            <StoryImage media={media[media.length - 1] ?? heroMedia} active />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b1220] via-[#0b1220]/70 to-[#0b1220]" />
          <div className="relative mx-auto flex min-h-[90svh] max-w-5xl flex-col justify-center px-4 py-28 sm:px-8">
            <Reveal reduced={reduced}>
              <Eyebrow>GARAM Constructores</Eyebrow>
              <h3 className="mt-5 font-editorial text-5xl leading-[0.98] sm:text-7xl">
                ¿Imaginas tu proyecto
                <br />
                con este nivel?
              </h3>
              <p className="mt-6 max-w-xl text-lg text-white/75">
                Promoción, gerencia y construcción de principio a fin. Cuéntanos qué quieres construir.
              </p>
            </Reveal>
            <Reveal reduced={reduced} delay={0.15} className="mt-10 flex flex-wrap gap-3">
              {onRequestSimilar && (
                <button
                  type="button"
                  onClick={() => onRequestSimilar(project)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#d6b28d] px-6 py-3.5 text-sm font-semibold text-[#0b1220] hover:bg-white transition-colors cursor-pointer"
                >
                  Quiero un proyecto como este
                  <ArrowUpRight className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3.5 text-sm hover:bg-white/10 transition-colors cursor-pointer"
              >
                Volver a la ficha
              </button>
            </Reveal>
            {nextProject && onOpenNext && (
              <Reveal reduced={reduced} delay={0.25} className="mt-20">
                <button
                  type="button"
                  onClick={() => onOpenNext(nextProject)}
                  className="group flex w-full items-center justify-between gap-6 border-t border-white/15 pt-8 text-left cursor-pointer"
                >
                  <span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/50">Siguiente recorrido</span>
                    <span className="mt-2 block font-editorial text-3xl sm:text-5xl group-hover:text-[#d6b28d] transition-colors">
                      {nextProject.title}
                    </span>
                  </span>
                  <ArrowRight className="size-6 shrink-0 transition-transform group-hover:translate-x-1" />
                </button>
              </Reveal>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
};

/** Envoltura con animación de salida, para montarla desde la ficha. */
export const ProjectStoryOverlay: React.FC<ProjectStoryProps & { isOpen: boolean }> = ({ isOpen, ...props }) => (
  <AnimatePresence>{isOpen && <ProjectStory key="story" {...props} />}</AnimatePresence>
);

export default ProjectStory;
