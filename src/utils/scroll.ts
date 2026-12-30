/** Utilidades del recorrido de la portada: avance por secciones altas con una escena fija dentro. */
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Avance 0–1 de p dentro del tramo a–b. */
export const segment = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Avance 0–1 de una sección más alta que la pantalla. */
export const sectionProgress = (el: Element) => {
  const r = el.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
};

export const nearViewport = (el: Element, margin = 0) => {
  const r = el.getBoundingClientRect();
  return r.bottom > -margin && r.top < window.innerHeight + margin;
};

export const scrollToProgress = (el: Element, p = 0) => {
  const r = el.getBoundingClientRect();
  window.scrollTo({
    top: window.scrollY + r.top + p * (r.height - window.innerHeight),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
};

/** Sigue a un objetivo con suavizado independiente de los fps; sin suavizado con movimiento reducido. */
export const damp = (from: number, to: number, dt: number, speed: number, reduced: boolean) => {
  if (reduced) return to;
  const next = from + (to - from) * (1 - Math.exp(-speed * dt));
  return Math.abs(to - next) < 0.0001 ? to : next;
};

/** Llama a fn en cada fotograma (dt y t en segundos). Devuelve la función que lo detiene. */
export const startLoop = (fn: (dt: number, t: number) => void) => {
  let last = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    fn(dt, now / 1000);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
};

/** Clic normal: se abre la ficha en la página. Con Ctrl, Cmd o Mayús el enlace se comporta como enlace. */
export const isPlainClick = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
