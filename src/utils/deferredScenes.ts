/**
 * Las escenas de la portada empiezan con content-visibility: auto (recorrido.css) para que el primer
 * pintado no espere a calcular las 35 pantallas de la página. Con la página ya cargada se calculan
 * una a una en los ratos libres, y así ninguna lo hace por primera vez mientras se desplaza.
 */
export function releaseDeferredScenes(): void {
  // Safari no tiene requestIdleCallback.
  const idle = (callback: () => void) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(callback, { timeout: 1500 });
    else setTimeout(callback, 60);
  };

  const releaseNext = () => {
    const next = document.querySelector<HTMLElement>('.rec-stage:not(.rec-stage--ready)');
    if (!next) return;
    next.classList.add('rec-stage--ready');
    idle(releaseNext);
  };
  const start = () => idle(releaseNext);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
