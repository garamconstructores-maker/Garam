/**
 * Activa el gesto "cortina": marca con data-in cada [data-curtain] cuando entra en pantalla
 * (una sola vez). Observa también los que se montan después (secciones diferidas, cambios de vista).
 */
export function startCurtains(): void {
  if (typeof IntersectionObserver === 'undefined') return;
  const root = document.documentElement;
  root.classList.add('garam-motion');

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.setAttribute('data-in', '');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px' }
  );
  const watch = (scope: ParentNode) =>
    scope.querySelectorAll('[data-curtain]:not([data-in])').forEach((el) => io.observe(el));

  watch(document);
  new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        if (n.matches('[data-curtain]:not([data-in])')) io.observe(n);
        watch(n);
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
