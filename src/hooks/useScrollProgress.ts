import { RefObject, useEffect, useRef } from 'react';

export interface ScrollProgressOptions {
  /**
   * Línea del viewport (0 = borde superior, 1 = borde inferior) que debe tocar el borde
   * superior del objetivo para que el progreso valga 0. Equivale a 'start 60%' => 0.6.
   */
  start?: number;
  /**
   * Línea del viewport que debe tocar el borde inferior del objetivo para que el progreso
   * valga 1. Equivale a 'end 60%' => 0.6.
   */
  end?: number;
  /**
   * Elemento donde se escribe la custom property. Si se omite, se escribe en el objetivo.
   */
  outputRef?: RefObject<HTMLElement | null>;
  /** Nombre de la custom property CSS (por defecto '--progress'). */
  property?: string;
  /** Callback opcional con el progreso 0..1 (se llama como mucho una vez por frame). */
  onProgress?: (progress: number) => void;
  /** Permite pausar el cálculo sin desmontar el componente. */
  enabled?: boolean;
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/**
 * Progreso de scroll 0..1 de un elemento entre dos líneas del viewport, sin re-renders:
 * el valor se escribe en una custom property CSS (y opcionalmente en un callback).
 * Seguro en SSR: no toca el DOM durante el render; todo ocurre en useEffect.
 */
export function useScrollProgress(
  targetRef: RefObject<HTMLElement | null>,
  { start = 0.6, end = 0.6, outputRef, property = '--progress', onProgress, enabled = true }: ScrollProgressOptions = {}
): void {
  // El callback se lee de un ref para no reiniciar los listeners en cada render.
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const target = targetRef.current;
    if (!target) return;

    let frame = 0;
    let last = -1;

    const measure = () => {
      frame = 0;
      const rect = target.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const startPx = start * vh;
      // Recorrido total: desde top = start·vh hasta bottom = end·vh.
      const distance = rect.height + (start - end) * vh;
      const progress =
        distance > 0 ? clamp01((startPx - rect.top) / distance) : rect.top <= startPx ? 1 : 0;
      const rounded = Math.round(progress * 10000) / 10000;
      if (rounded === last) return;
      last = rounded;
      const output = outputRef?.current ?? target;
      output.style.setProperty(property, String(rounded));
      onProgressRef.current?.(rounded);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    // Cambios de alto del objetivo (fuentes que cargan, contenido que se despliega).
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    resizeObserver?.observe(target);

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      resizeObserver?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [targetRef, outputRef, start, end, property, enabled]);
}
