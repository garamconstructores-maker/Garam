import React, { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '../../data/portfolioData';
import { projectPath } from '../../data/routes';
import { Project } from '../../types/portfolio';
import { clamp, damp, isPlainClick, lerp, nearViewport, prefersReducedMotion, scrollToProgress, sectionProgress, segment, smooth, startLoop } from '../../utils/scroll';
import { FRAMES, Frame, MOBILE_QUERY, nearestFrame, prefersSaveData } from './frames';

interface FlightHeroProps {
  onOpenInquiry: () => void;
  onSelectProject: (project: Project) => void;
  isPageHeading?: boolean;
  /** Con una ficha o el formulario abiertos no se dibuja ni se descarga nada. */
  paused?: boolean;
}

const FENDI = PROJECTS.find((p) => p.id === 'fendi');

/** Tomas del vuelo: fotogramas (escritorio y móvil), tramo del recorrido y ancho del fundido de entrada. */
const TAKES = [
  { name: 'a', desktop: 46, mobile: 23, from: 0, to: 0.29, fade: 0.018 },
  { name: 'antes', desktop: 1, mobile: 1, from: 0.29, to: 0.52, fade: 0.018 },
  { name: 'b', desktop: 42, mobile: 21, from: 0.52, to: 0.79, fade: 0.045 },
  { name: 'd', desktop: 46, mobile: 23, from: 0.79, to: 1, fade: 0.018 },
];

/** Señales de que alguien va a recorrer la portada: hasta entonces solo se baja un avance de la primera toma. */
const INTENT_EVENTS = ['pointermove', 'wheel', 'touchstart', 'keydown'] as const;
/** Una toma baja completa cuando el recorrido está a esta distancia de su comienzo. */
const DETAIL_AHEAD = 0.34;

const CHAPTERS = ['Caracas', 'Antes', 'FENDI', 'Penthouse'];

const frameUrls = (mobile: boolean) =>
  TAKES.map((take) => {
    const count = mobile ? take.mobile : take.desktop;
    const dir = `${FRAMES}/${mobile ? 'm' : 'd'}`;
    if (count === 1) return [`${dir}/${take.name}.webp`];
    return Array.from({ length: count }, (_, i) => `${dir}/${take.name}_${String(i + 1).padStart(3, '0')}.webp`);
  });

/**
 * Portada: un vuelo de dron que avanza con el desplazamiento. Llega a FENDI cuando era estructura,
 * la ve terminada desde el mismo punto y sale por la terraza del penthouse hacia el Ávila.
 */
export const FlightHero: React.FC<FlightHeroProps> = ({ onOpenInquiry, onSelectProject, isPageHeading = true, paused = false }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRefs = useRef<(HTMLDivElement | null)[]>([]);
  const chapterRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  // En la página de una obra la ficha tapa la portada: su foto se pide al cerrar la ficha.
  const [showCover, setShowCover] = useState(!paused);
  useEffect(() => {
    if (!paused) setShowCover(true);
  }, [paused]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!section || !canvas || !context) return;

    const reduced = prefersReducedMotion();
    const saveData = prefersSaveData();
    const mobile = window.matchMedia(MOBILE_QUERY).matches;
    const urls = frameUrls(mobile);
    const images: Frame[][] = urls.map((list) => list.map(() => null));
    let disposed = false;
    let dirty = true;

    /** Descarga una toma de menos a más detalle: primero un fotograma de cada ocho. */
    const loadTake = async (take: number, steps: number[]) => {
      for (const step of steps) {
        const batch: Promise<void>[] = [];
        for (let i = 0; i < urls[take].length; i += step) {
          if (images[take][i] || disposed) continue;
          const img = new Image();
          img.decoding = 'async';
          img.src = urls[take][i];
          images[take][i] = img;
          batch.push(img.decode().then(() => { dirty = true; }, () => {}));
        }
        await Promise.all(batch);
        if (disposed) return;
      }
    };
    // Al entrar, un avance de la primera toma (en móvil pesan un tercio: uno de cada dos). Con el
    // primer gesto se afina esa toma, luego llega un avance de las demás, y cada una se completa
    // cuando el recorrido se acerca a ella.
    let started = false;
    let intent = false;
    let previews: 'pending' | 'loading' | 'ready' = 'pending';
    const detailed = new Set<number>();
    const loadPreviews = async () => {
      previews = 'loading';
      await loadTake(0, saveData ? [8] : [4, 2]);
      for (const take of [1, 2, 3]) await loadTake(take, [8]);
      previews = 'ready';
    };
    const loadAhead = (progress: number) => {
      if (previews === 'pending') void loadPreviews();
      if (previews !== 'ready' || saveData) return;
      TAKES.forEach(({ from, to }, take) => {
        if (detailed.has(take) || progress < from - DETAIL_AHEAD || progress > to) return;
        detailed.add(take);
        void loadTake(take, [4, 2, 1]);
      });
    };
    const onIntent = () => {
      intent = true;
    };
    INTENT_EVENTS.forEach((name) => window.addEventListener(name, onIntent, { passive: true, once: true }));

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      dirty = true;
    };
    resize();
    window.addEventListener('resize', resize);

    const paint = (img: Frame, alpha: number, zoom: number) => {
      if (!img) return;
      const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * zoom;
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      context.globalAlpha = alpha;
      context.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };

    const draw = (p: number) => {
      TAKES.forEach(({ from, to, fade }, k) => {
        const frames = images[k];
        const local = segment(p, from - (k ? fade : 0), to);
        const alpha = k ? smooth(segment(p, from - fade, from + fade)) : 1;
        // "antes" y el primer fotograma de FENDI comparten encuadre: el edificio se termina sin mover la cámara.
        const zoom = k === 1 ? 1.08 : k === 2 ? lerp(1.08, 1.02, segment(local, 0.2, 0.8)) : 1.02;
        const advance = k === 2 ? segment(local, 0.3, 1) : local;
        if (alpha > 0 && p < to + (TAKES[k + 1]?.fade ?? 0.01)) {
          paint(nearestFrame(frames, Math.round(advance * (frames.length - 1))), alpha, zoom);
        }

        const progress = segment(p, from, to);
        const chapter = chapterRefs.current[k];
        chapter?.style.setProperty('--p', String(progress));
        if (p >= from && (p < to || k === TAKES.length - 1)) chapter?.setAttribute('aria-current', 'step');
        else chapter?.removeAttribute('aria-current');

        const text = textRefs.current[k];
        if (!text) return;
        const enter = k ? segment(progress, 0.1, 0.22) : 1;
        const leave = k === TAKES.length - 1 ? 1 : 1 - segment(progress, 0.8, 0.94);
        const opacity = smooth(enter) * smooth(leave);
        text.style.opacity = String(opacity);
        text.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
        text.style.transform = `translateY(${(1 - enter) * 60 - (1 - leave) * 60}px)`;
      });
    };

    let p = sectionProgress(section);
    const stop = startLoop((dt) => {
      if (pausedRef.current) return;
      if (!started) {
        started = true;
        void loadTake(0, saveData ? [8] : mobile ? [8, 4, 2] : [8, 4]);
      }
      if (!nearViewport(section)) return;
      if (intent || window.scrollY > 0) loadAhead(sectionProgress(section));
      const next = damp(p, sectionProgress(section), dt, 7, reduced);
      if (next === p && !dirty) return;
      p = clamp(next);
      dirty = false;
      draw(p);
    });

    return () => {
      disposed = true;
      stop();
      window.removeEventListener('resize', resize);
      INTENT_EVENTS.forEach((name) => window.removeEventListener(name, onIntent));
    };
  }, []);

  const goTo = (index: number) => {
    if (sectionRef.current) scrollToProgress(sectionRef.current, index ? TAKES[index].from + 0.075 : 0);
  };

  const HeadingTag = isPageHeading ? 'h1' : 'p';
  const textProps = (index: number) => ({
    ref: (el: HTMLDivElement | null) => { textRefs.current[index] = el; },
    className: 'rec-shot',
    style: index ? ({ opacity: 0, visibility: 'hidden' } as const) : undefined,
  });

  return (
    <section ref={sectionRef} id="inicio" data-tone="dark" aria-label="Vuelo sobre Caracas hasta FENDI" className="rec-flight">
      <div className="rec-stage rec-stage--veil">
        {showCover && (
          <picture>
            <source media={MOBILE_QUERY} srcSet={`${FRAMES}/m/a_001.webp`} />
            <img src={`${FRAMES}/d/a_001.webp`} alt="" fetchPriority="high" decoding="async" className="rec-cover" />
          </picture>
        )}
        <canvas ref={canvasRef} aria-hidden="true" className="rec-cover" />

        <div {...textProps(0)}>
          <HeadingTag className="rec-title rec-title--hero">De la visión a la obra</HeadingTag>
          <p className="rec-lead">Construimos en Caracas y Galipán. Baje y volamos hasta una de nuestras obras.</p>
          <button type="button" onClick={onOpenInquiry} className="rec-cta rec-cta--large mt-7">
            Solicitar estudio de factibilidad
          </button>
        </div>
        <div {...textProps(1)}>
          <h2 className="rec-title">Aquí empezamos</h2>
          <p className="rec-lead">FENDI, en La Castellana: estructura expuesta y demolición.</p>
        </div>
        <div {...textProps(2)}>
          <h2 className="rec-title">Y así quedó</h2>
          <p className="rec-lead">Una intervención integral que redefine el edificio, vista desde el mismo punto.</p>
        </div>
        <div {...textProps(3)}>
          <h2 className="rec-title">Adentro, el Ávila</h2>
          <p className="rec-lead">Penthouse con terraza de 180° hacia la montaña.</p>
          {FENDI && (
            <a
              href={projectPath(FENDI.id)}
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                onSelectProject(FENDI);
              }}
              className="rec-link mt-3"
            >
              Ver FENDI completo
            </a>
          )}
        </div>

        <div role="group" aria-label="Momentos del vuelo" className="rec-chapters">
          {CHAPTERS.map((label, index) => (
            <button key={label} type="button" ref={(el) => { chapterRefs.current[index] = el; }} onClick={() => goTo(index)}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
