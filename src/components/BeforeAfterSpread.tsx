import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronsLeftRight } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import type { Project } from '../types/portfolio';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { ChapterKicker } from './ChapterKicker';

// Solo se pide en el cliente: renderToString no resuelve lazy (error #419)
const LazyBeforeAfterSlider = lazy(() =>
  import('./BeforeAfterSlider').then((m) => ({ default: m.BeforeAfterSlider }))
);

interface BeforeAfterSpreadProps {
  onSelectProject: (project: Project) => void;
}

/** Proporción compartida por el póster y el comparador para que no salte el marco. */
const ASPECT = 'aspect-[4/3] sm:aspect-[16/9]';
const SIZES = '(max-width: 1023px) 100vw, 720px';
const MAX_FEATURES = 3;

interface PosterProps {
  src: string;
  alt: string;
  /** Si llega, el botón carga el comparador; si no, queda como «Cargando…» (aria-disabled). */
  onActivate?: () => void;
  /** Lleva el foco al botón al montarse (para no perderlo mientras carga el comparador). */
  autoFocus?: boolean;
}

const BUTTON_CLASS =
  'inline-flex min-h-11 items-center gap-2 rounded-full border border-[#0d1527] bg-[#f7f4ee] px-5 text-sm font-semibold text-[#0d1527] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#f7f4ee] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1527] motion-reduce:transition-none';

/** Póster estático: la foto «antes» en el mismo marco que el comparador. */
const Poster: React.FC<PosterProps> = ({ src, alt, onActivate, autoFocus = false }) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (autoFocus) buttonRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2px] border border-[var(--brand-band-line)] bg-[#060a14] ${ASPECT}`}
    >
      <img
        src={src}
        srcSet={responsiveSrcSet(src)}
        sizes={SIZES}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-[2px] bg-[#0d1527] px-2 py-1 font-mono text-xs uppercase tracking-[0.1em] text-[#f7f4ee] sm:left-3.5 sm:top-3.5">
        Antes
      </span>
      <div className="absolute inset-x-0 bottom-0 flex justify-center p-4 sm:p-5">
        {onActivate ? (
          <button
            ref={buttonRef}
            type="button"
            onClick={onActivate}
            className={`${BUTTON_CLASS} cursor-pointer hover:bg-white`}
          >
            <ChevronsLeftRight aria-hidden="true" className="size-4" />
            Comparar antes y después
          </button>
        ) : (
          // Sigue siendo enfocable para que el foco no se pierda hasta que monte el tirador
          <button ref={buttonRef} type="button" aria-disabled="true" className={`${BUTTON_CLASS} cursor-wait`}>
            <ChevronsLeftRight aria-hidden="true" className="size-4" />
            Cargando comparador…
          </button>
        )}
      </div>
    </div>
  );
};

/** Avisa cuando el comparador real ya está montado (se resuelve junto a él en el Suspense). */
const MountSignal: React.FC<{ onMount: () => void }> = ({ onMount }) => {
  useEffect(() => onMount(), [onMount]);
  return null;
};

/**
 * Doble página «Lo prometido, construido.» sobre la banda navy: el antes y después de FENDI
 * y su cajetín con datos del portafolio. El comparador se carga solo en el cliente, al acercarse
 * al viewport o al pulsar el botón; hasta entonces (y en el HTML del servidor) se ve el póster.
 */
export const BeforeAfterSpread: React.FC<BeforeAfterSpreadProps> = ({ onSelectProject }) => {
  const fendi = PROJECTS.find((p) => p.id === 'fendi');
  const media = fendi?.gallery.find((m) => m.type === 'antes_despues' && m.beforeUrl && m.afterUrl);

  const boxRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [load, setLoad] = useState(false);
  const [focusSlider, setFocusSlider] = useState(false);
  const [sliderReady, setSliderReady] = useState(false);
  const markSliderReady = useCallback(() => setSliderReady(true), []);

  useEffect(() => setMounted(true), []);

  // Carga anticipada cuando el marco está a ~200 px del viewport
  useEffect(() => {
    if (load) return;
    const box = boxRef.current;
    if (!box) return;
    if (typeof IntersectionObserver === 'undefined') {
      setLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          // Si el foco está en el póster (llegó con Tab), se conserva hasta el tirador
          if (box.contains(document.activeElement)) setFocusSlider(true);
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [load]);

  if (!fendi || !media?.beforeUrl || !media.afterUrl) return null;

  const captionId = 'antes-despues-pie';
  const posterAlt = `Antes · ${fendi.title}: demolición y estructura expuesta`;
  const features = fendi.keyFeatures.slice(0, MAX_FEATURES);
  const facts: { label: string; value: string }[] = [
    { label: 'Obra', value: fendi.title },
    { label: 'Ubicación', value: fendi.location },
    { label: 'Área', value: fendi.area },
    { label: 'Estado', value: fendi.status },
  ];

  const activate = () => {
    setFocusSlider(true);
    setLoad(true);
  };

  return (
    <section
      id="antes-despues"
      aria-labelledby="antes-despues-titulo"
      className="garam-band border-t border-[var(--brand-band-line)] pb-14 pt-20 font-sans sm:pb-16 sm:pt-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-16 lg:gap-y-10">
          {/* Título: primero en móvil, columna derecha en escritorio */}
          <header className="space-y-6 lg:col-span-5 lg:col-start-8 lg:row-start-1">
            <ChapterKicker label="Antes y después" tone="band" />
            <h2
              id="antes-despues-titulo"
              className="font-editorial text-4xl font-normal leading-[1.05] tracking-tight text-balance sm:text-6xl"
            >
              Lo prometido, <em className="text-[var(--brand-band-accent)]">construido.</em>
            </h2>
            <p className="max-w-md text-base leading-relaxed text-[var(--brand-band-muted)]">{fendi.subtitle}</p>
          </header>

          {/* Comparación: la columna ancha */}
          <figure className="m-0 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div ref={boxRef} data-no-project-swipe="true">
              {mounted && load ? (
                <Suspense fallback={<Poster src={media.beforeUrl} alt={posterAlt} autoFocus={focusSlider} />}>
                  <LazyBeforeAfterSlider
                    beforeImage={media.beforeUrl}
                    afterImage={media.afterUrl}
                    beforeAlt={`Antes · ${fendi.title}`}
                    afterAlt={`Después · ${fendi.title}`}
                    ariaLabel={`Comparar antes y después de ${fendi.title}`}
                    ariaDescribedBy={captionId}
                    aspectClassName={ASPECT}
                    sizes={SIZES}
                    autoFocus={focusSlider}
                    tone="band"
                  />
                  <MountSignal onMount={markSliderReady} />
                </Suspense>
              ) : (
                <Poster src={media.beforeUrl} alt={posterAlt} onActivate={activate} />
              )}
            </div>
            <figcaption
              id={captionId}
              className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-xs leading-relaxed text-[var(--brand-band-muted)]"
            >
              <span>{media.caption}</span>
              {sliderReady && (
                <span aria-hidden="true" className="font-mono uppercase tracking-[0.18em]">
                  Deslice para comparar
                </span>
              )}
            </figcaption>
          </figure>

          {/* Cajetín y rasgos de la obra */}
          <div className="space-y-8 lg:col-span-5 lg:col-start-8 lg:row-start-2">
            <dl className="border-t border-[var(--brand-band-line)]">
              {facts.map((f) => (
                <div
                  key={f.label}
                  className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-[var(--brand-band-line)] py-3"
                >
                  <dt className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand-band-muted)]">
                    {f.label}
                  </dt>
                  <dd className="m-0 text-sm leading-snug">{f.value}</dd>
                </div>
              ))}
            </dl>

            {features.length > 0 && (
              <ul className="border-t border-[var(--brand-band-line)]">
                {features.map((item, i) => (
                  <li
                    key={item}
                    className="flex gap-4 border-b border-[var(--brand-band-line)] py-3 text-sm leading-snug"
                  >
                    <span className="font-mono text-xs tabular-nums text-[var(--brand-band-accent)]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => onSelectProject(fendi)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--brand-band-accent)] px-5 text-sm font-semibold text-[var(--brand-band-accent)] outline-none transition-colors hover:bg-[var(--brand-band-accent)] hover:text-[var(--brand-band)] focus-visible:ring-2 focus-visible:ring-[var(--brand-band-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--brand-band)] motion-reduce:transition-none cursor-pointer"
            >
              Ver recorrido de {fendi.title}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        {/* Filete de cierre: separa la doble página de la banda de Método que sigue */}
        <div aria-hidden="true" className="mt-14 h-px bg-[var(--brand-band-accent)] opacity-40 sm:mt-16" />
      </div>
    </section>
  );
};
