import React, { useEffect, useRef } from 'react';
import { clamp, damp, lerp, nearViewport, prefersReducedMotion, sectionProgress, segment, smooth, startLoop } from '../../utils/scroll';
import { HOUSE_CENTER, drawHouse } from './casaDibujada';
import { FRAMES, Frame, MOBILE_QUERY, nearestFrame, prefersSaveData } from './frames';

interface ClosingFlightProps {
  onOpenInquiry: () => void;
  /** Con una ficha o el formulario abiertos no se dibuja ni se descarga nada. */
  paused?: boolean;
}

const DESKTOP_FRAMES = 30;
const MOBILE_FRAMES = 15;
/** Fin del despegue y comienzo de la vista del terreno. */
const CUT = 0.4;
/** La foto del terreno: tamaño original, y desde qué columna está recortada en móvil. */
const LAND = { width: 3840, height: 2160, mobileLeft: 1500 };

/**
 * Cierre: el dron despega de la casa de Galipán, descubre las terrazas y sobre una de ellas se
 * dibuja la próxima obra mientras se hace la pregunta.
 */
export const ClosingFlight: React.FC<ClosingFlightProps> = ({ onOpenInquiry, paused = false }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!section || !canvas || !context) return;

    const reduced = prefersReducedMotion();
    const mobile = window.matchMedia(MOBILE_QUERY).matches;
    const dir = `${FRAMES}/${mobile ? 'm' : 'd'}`;
    const frames: Frame[] = Array.from({ length: mobile ? MOBILE_FRAMES : DESKTOP_FRAMES }, () => null);
    let land: ImageBitmap | null = null;
    let disposed = false;
    let started = false;
    let dirty = true;

    const fetchImage = (src: string) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      return { img, ready: img.decode().then(() => { dirty = true; }, () => {}) };
    };
    // La foto grande se prepara fuera del hilo principal para que no dé un tirón al aparecer.
    const loadLand = async () => {
      const { img, ready } = fetchImage(`${dir}/terreno.webp`);
      await ready;
      const bitmap = await createImageBitmap(img).catch(() => null);
      if (disposed) return bitmap?.close();
      land = bitmap;
      if (land) context.drawImage(land, 0, 0, 1, 1);
      dirty = true;
    };
    const load = async () => {
      void loadLand();
      for (const step of prefersSaveData() ? [8] : [8, 4, 2, 1]) {
        const batch: Promise<void>[] = [];
        for (let i = 0; i < frames.length; i += step) {
          if (frames[i]) continue;
          const { img, ready } = fetchImage(`${dir}/g_${String(i + 1).padStart(3, '0')}.webp`);
          frames[i] = img;
          batch.push(ready);
        }
        await Promise.all(batch);
        if (disposed) return;
      }
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      dirty = true;
    };
    resize();
    window.addEventListener('resize', resize);

    const show = (el: HTMLElement | null, enter: number, leave = 0) => {
      if (!el) return;
      const opacity = smooth(enter) * (1 - smooth(leave));
      el.style.opacity = String(opacity);
      el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
      el.style.transform = `translateY(${(1 - enter) * 60 - leave * 60}px)`;
    };

    const draw = (p: number) => {
      const { width, height } = canvas;
      const portrait = width < height;
      context.globalAlpha = 1;

      const reveal = smooth(segment(p, CUT - 0.04, CUT + 0.05));
      if (reveal < 1) {
        const img = nearestFrame(frames, Math.round(segment(p, 0, CUT + 0.02) * (frames.length - 1)));
        if (img) {
          const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight) * lerp(1.1, 1.02, segment(p, 0, CUT));
          const w = img.naturalWidth * scale;
          const h = img.naturalHeight * scale;
          context.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
        }
      }

      if (reveal > 0 && land) {
        // La cámara baja hacia la terraza sin enseñar nunca el borde de la foto.
        const left = mobile ? LAND.mobileLeft : 0;
        const cover = Math.max(width / (LAND.width - left), height / LAND.height);
        const close = Math.max(cover * 1.25, (portrait ? 0.78 * width : 0.4 * width) / 560);
        const zoom = smooth(segment(p, CUT - 0.04, 0.86));
        const scale = cover * Math.pow(close / cover, zoom);
        const targetX = lerp(width / 2, width * (portrait ? 0.5 : 0.7), zoom);
        const targetY = lerp(height / 2, height * (portrait ? 0.36 : 0.42), zoom);
        const focusX = lerp(portrait ? HOUSE_CENTER[0] - 500 : LAND.width / 2, HOUSE_CENTER[0], zoom);
        const focusY = lerp(LAND.height / 2, HOUSE_CENTER[1], zoom);
        const x = clamp(targetX - focusX * scale, width - LAND.width * scale, -left * scale);
        const y = clamp(targetY - focusY * scale, height - LAND.height * scale, 0);
        context.globalAlpha = reveal;
        context.drawImage(land, x + left * scale, y, (LAND.width - left) * scale, LAND.height * scale);
        context.globalAlpha = 1;
        drawHouse(context, segment(p, 0.5, 0.97), ([px, py]) => [x + px * scale, y + py * scale], Math.max(1.5, width / (portrait ? 420 : 900)));
      }

      show(introRef.current, 1, segment(p, 0.27, 0.37));
      show(questionRef.current, segment(p, 0.5, 0.62));
      if (noteRef.current) noteRef.current.style.opacity = String(segment(p, 0.6, 0.7));
    };

    let p = sectionProgress(section);
    const stop = startLoop((dt) => {
      if (pausedRef.current) return;
      if (!started) {
        if (!nearViewport(section, window.innerHeight * 2.5)) return;
        started = true;
        void load();
      }
      if (!nearViewport(section)) return;
      // Al pasar a los datos de contacto, el título se retira antes de llegar al logotipo.
      const title = titleRef.current;
      if (title) title.style.opacity = String(segment(title.getBoundingClientRect().top, 20, 76));
      const next = damp(p, sectionProgress(section), dt, 7, reduced);
      if (next === p && !dirty) return;
      p = clamp(next);
      dirty = false;
      draw(p);
    });

    return () => {
      disposed = true;
      land?.close();
      stop();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div ref={sectionRef} id="cierre" data-tone="dark" className="rec-landing">
      <div className="rec-stage rec-stage--veil">
        <picture>
          <source media={MOBILE_QUERY} srcSet={`${FRAMES}/m/g_001.webp`} />
          <img src={`${FRAMES}/d/g_001.webp`} alt="" loading="lazy" decoding="async" className="rec-cover" />
        </picture>
        <canvas ref={canvasRef} aria-hidden="true" className="rec-cover" />
        <div ref={introRef} className="rec-shot">
          <p className="rec-title">Y subimos a Galipán</p>
          <p className="rec-lead">Casa Blanca: terrazas para seis cabañas en la montaña.</p>
        </div>
        <div ref={questionRef} className="rec-shot rec-landing-question" style={{ opacity: 0, visibility: 'hidden' }}>
          <h2 ref={titleRef} id="contacto-titulo" className="rec-title rec-title--hero">¿Dónde construimos la suya?</h2>
          <button type="button" onClick={onOpenInquiry} className="rec-cta rec-cta--large mt-8">
            Solicitar estudio de factibilidad
          </button>
        </div>
        <p ref={noteRef} className="rec-landing-note" style={{ opacity: 0 }}>
          Dibujo ilustrativo sobre una terraza de Casa Blanca Galipán
        </p>
      </div>
    </div>
  );
};
