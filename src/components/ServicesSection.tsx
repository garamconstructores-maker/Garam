import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import { SERVICES } from '../data/portfolioData';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { FadeIn } from './MotionReveal';

interface ServicesSectionProps {
  onSelectServiceForInquiry: (serviceTitle: string) => void;
}

/** Foto de una obra real del portafolio para cada disciplina (se indica la obra en la tarjeta). */
const DISCIPLINE_MEDIA: Record<string, { image: string; obra: string }> = {
  promocion: { image: '/obras/residencias-caroni/rc-01-fachada-voladizos.webp', obra: 'Residencias Caroní' },
  gerencia: { image: '/obras/torre-el-rosal-p10/p10-01-lobby-nogal.webp', obra: 'Torre El Rosal · Piso 10' },
  construccion: { image: '/obras/fendi/fendi-01-fachada-aerea.webp', obra: 'FENDI' },
  remodelaciones: { image: '/obras/remanso-livita/rl-01-salon-principal.webp', obra: 'Remanso Livita' },
  urbanismo: { image: '/obras/casa-blanca-galipan/cbg-01-panoramica-terrazas.webp', obra: 'Casa Blanca Galipán' },
  'construccion-especializada': {
    image: '/obras/urgencias-911-torre-europa/ue-01-recepcion-doble-altura.webp',
    obra: 'Urgencias 9·11 Torre Europa',
  },
};

const toTitleCase = (text: string) =>
  text.toLocaleLowerCase('es').replace(/(^|\s)(\p{L})/gu, (m) => m.toLocaleUpperCase('es'));

/**
 * Disciplinas técnicas como un mazo horizontal: se pasan con el dedo, arrastrando con el
 * ratón, con las flechas o con el teclado. Cada tarjeta se despliega para mostrar el alcance
 * y la consulta. Todo el texto sigue en el HTML (SEO), aunque esté plegado.
 */
export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectServiceForInquiry }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState(0);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);

  // Tarjeta visible y barra de avance según el desplazamiento horizontal.
  const updateFromScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setProgress(max > 0 ? track.scrollLeft / max : 0);
    const cards = Array.from(track.querySelectorAll<HTMLElement>('[data-card]'));
    const left = track.getBoundingClientRect().left;
    let best = 0;
    let bestDist = Infinity;
    cards.forEach((card, i) => {
      const d = Math.abs(card.getBoundingClientRect().left - left);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    setCurrent(max > 0 && track.scrollLeft >= max - 4 ? cards.length - 1 : best);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateFromScroll();
    track.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll);
    return () => {
      track.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
    };
  }, [updateFromScroll]);

  const goTo = (index: number) => {
    const track = trackRef.current;
    const card = track?.querySelectorAll<HTMLElement>('[data-card]')[index];
    if (track && card) track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  };

  // Arrastre con ratón en escritorio (en táctil el desplazamiento es nativo).
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !trackRef.current) return;
    drag.current = { x: e.clientX, scroll: trackRef.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const track = trackRef.current;
    if (!d || !track) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 6) {
      if (!d.moved) {
        d.moved = true;
        track.style.scrollSnapType = 'none';
        track.setPointerCapture(e.pointerId);
      }
      track.scrollLeft = d.scroll - dx;
    }
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    const track = trackRef.current;
    if (!d?.moved || !track) return;
    track.style.scrollSnapType = '';
    // Evita que el clic que cierra el arrastre abra una tarjeta.
    const block = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    track.addEventListener('click', block, { capture: true, once: true });
    window.setTimeout(() => track.removeEventListener('click', block, { capture: true }), 0);
    goTo(current);
  };

  return (
    <section id="servicios" className="py-16 sm:py-24 bg-white border-b border-brand-stone font-sans overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <FadeIn direction="up">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold text-brand-muted tracking-widest uppercase">
                Disciplinas técnicas
              </div>
              <h2 className="font-editorial text-4xl font-normal leading-tight tracking-tight text-brand-ink text-balance sm:text-5xl">
                Alcance integral de obra.
              </h2>
            </div>

            {/* Controles del mazo */}
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tabular-nums tracking-[0.14em] text-brand-muted" aria-live="polite">
                {String(current + 1).padStart(2, '0')} / {String(SERVICES.length).padStart(2, '0')}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => goTo(Math.max(current - 1, 0))}
                  disabled={current === 0}
                  aria-label="Disciplina anterior"
                  className="flex size-11 items-center justify-center rounded-full border border-brand-stone text-brand-ink transition-colors hover:border-brand-ink disabled:opacity-35 disabled:hover:border-brand-stone cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(Math.min(current + 1, SERVICES.length - 1))}
                  disabled={current === SERVICES.length - 1}
                  aria-label="Disciplina siguiente"
                  className="flex size-11 items-center justify-center rounded-full border border-brand-stone text-brand-ink transition-colors hover:border-brand-ink disabled:opacity-35 disabled:hover:border-brand-stone cursor-pointer disabled:cursor-default"
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </FadeIn>

        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carrusel"
          aria-label="Disciplinas técnicas de GARAM"
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 scrollbar-none [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8 md:cursor-grab md:active:cursor-grabbing focus-visible:outline-offset-4"
        >
          {SERVICES.map((service, i) => {
            const media = DISCIPLINE_MEDIA[service.id];
            const open = openId === service.id;
            const panelId = `disciplina-${service.id}`;
            return (
              <article
                key={service.id}
                data-card
                aria-roledescription="tarjeta"
                aria-label={`${i + 1} de ${SERVICES.length}: ${toTitleCase(service.title)}`}
                className="group relative flex aspect-[4/5] w-[84%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-3xl bg-[#0d1527] text-white sm:w-[46%] lg:w-[31.5%]"
              >
                {media && (
                  <img
                    src={media.image}
                    srcSet={responsiveSrcSet(media.image)}
                    sizes="(min-width: 1024px) 32vw, (min-width: 640px) 46vw, 84vw"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className={`absolute inset-0 size-full object-cover transition-transform duration-[1200ms] ease-out ${
                      open ? 'scale-[1.08]' : 'group-hover:scale-[1.04]'
                    }`}
                  />
                )}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 bg-gradient-to-t from-[#0d1527]/85 via-[#0d1527]/25 to-transparent transition-opacity duration-500 ${
                    open ? 'opacity-100' : 'opacity-80'
                  }`}
                />

                {media && (
                  <span className="liquid-glass absolute left-4 top-4 rounded-full px-3 py-1 text-[11px] font-medium text-white/90">
                    Obra: {media.obra}
                  </span>
                )}

                {/* Panel de vidrio: título siempre visible; alcance y consulta al desplegar */}
                <div className="liquid-glass relative m-3 rounded-2xl p-5">
                  <h3 className="m-0">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : service.id)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                  >
                    <span>
                      <span className="block font-mono text-[11px] tracking-[0.18em] text-[#d6b28d]">{service.number}</span>
                      <span className="mt-1 block font-editorial text-2xl font-normal leading-tight sm:text-[1.7rem]">
                        {toTitleCase(service.title)}
                      </span>
                      <span className="mt-1.5 block font-sans text-sm leading-snug text-white/80">{service.description}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border border-white/30 transition-transform duration-300 ${
                        open ? 'rotate-45' : ''
                      }`}
                    >
                      <Plus className="size-4" />
                    </span>
                  </button>
                  </h3>

                  <div
                    id={panelId}
                    className={`grid transition-[grid-template-rows] duration-500 ease-out ${
                      open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className={`overflow-hidden ${open ? 'visible' : 'invisible'}`}>
                      <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-white/20 pt-4">
                        {service.scopeItems.map((item) => (
                          <li key={item} className="rounded-full bg-white/12 px-2.5 py-1 text-[11px] leading-snug text-white/90">
                            {item}
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => onSelectServiceForInquiry(service.title)}
                        className="liquid-glass liquid-glass--copper mt-4 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold text-white cursor-pointer"
                      >
                        Consultar esta disciplina
                        <ArrowUpRight aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Barra de avance del mazo */}
        <div aria-hidden="true" className="h-[2px] w-full overflow-hidden rounded-full bg-brand-stone">
          <div
            className="h-full origin-left bg-brand-ink transition-transform duration-200 dark:bg-brand-copper"
            style={{ transform: `scaleX(${Math.max(progress, 1 / SERVICES.length)})` }}
          />
        </div>
      </div>
    </section>
  );
};
