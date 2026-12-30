import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, Plus } from 'lucide-react';
import { SERVICES as ALL_SERVICES } from '../data/portfolioData';

/** Las fases del método ya se cuentan arriba; el mazo recoge solo las demás disciplinas. */
const PHASE_IDS = ['promocion', 'gerencia', 'construccion'];
const SERVICES = ALL_SERVICES.filter((s) => !PHASE_IDS.includes(s.id));

const sentenceCase = (text: string) => {
  const lower = text.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
};
import { responsiveSrcSet } from '../utils/responsiveImage';
import { isRenderUrl } from '../utils/mediaKind';

interface DisciplinesDeckProps {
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


const NAV_BTN =
  'flex size-11 items-center justify-center rounded-full border border-[var(--brand-band-line)] text-[var(--brand-band-ink)] transition-colors hover:border-[var(--brand-band-accent)] hover:text-[var(--brand-band-accent)] disabled:opacity-35 disabled:hover:border-[var(--brand-band-line)] disabled:hover:text-[var(--brand-band-ink)] cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-band-accent)] motion-reduce:transition-none';

/**
 * Mazo horizontal de disciplinas (las que no son fases del método) sobre la banda navy: se pasa con el
 * dedo, arrastrando con el ratón, con las flechas o con el teclado. Cada tarjeta se despliega
 * para mostrar el alcance y la consulta. Todo el texto está en el HTML aunque esté plegado.
 * El render inicial no depende de window (el estado se ajusta tras montar).
 */
export const DisciplinesDeck: React.FC<DisciplinesDeckProps> = ({ onSelectServiceForInquiry }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState(0);
  // Si todas las tarjetas caben (escritorio), no hay avance automático ni flechas.
  const [overflow, setOverflow] = useState(true);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  // Avance automático: se detiene al pasar el ratón, con el foco dentro, con una tarjeta
  // abierta, fuera de pantalla, con movimiento reducido o si el usuario lo pausa.
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const autoplay = overflow && !userPaused && !hovered && !focused && visible && !reduced && openId === null;

  const updateFromScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setProgress(max > 0 ? track.scrollLeft / max : 0);
    setOverflow(max > 4);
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

  useEffect(() => {
    setReduced(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const id = window.setTimeout(() => goTo((current + 1) % SERVICES.length), 4000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, current]);

  const goTo = (index: number) => {
    const track = trackRef.current;
    const card = track?.querySelectorAll<HTMLElement>('[data-card]')[index];
    if (!track || !card) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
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

  // Teclado: flechas izquierda/derecha saltan de tarjeta cuando el foco está en el mazo.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(Math.min(current + 1, SERVICES.length - 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(Math.max(current - 1, 0));
    }
  };

  return (
    <div
      ref={rootRef}
      className="space-y-8"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--brand-band-line)] pb-4 md:flex-row md:items-end">
        <div className="space-y-1">
          <h3 className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--brand-band-accent)]">
            Otras disciplinas
          </h3>
          <p className="font-editorial text-2xl font-normal leading-tight sm:text-3xl">Remodelación, urbanismo y obra especializada.</p>
        </div>
        <div className={`items-center gap-4 ${overflow ? 'flex' : 'hidden'}`}>
          <span
            className="font-mono text-xs tabular-nums tracking-[0.14em] text-[var(--brand-band-muted)]"
            aria-live="polite"
          >
            {String(current + 1).padStart(2, '0')} / {String(SERVICES.length).padStart(2, '0')}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? "Reanudar el avance automático" : "Pausar el avance automático"}
              className={`${NAV_BTN} motion-reduce:hidden`}
            >
              {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => goTo(Math.max(current - 1, 0))}
              disabled={current === 0}
              aria-label="Disciplina anterior"
              className={NAV_BTN}
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => goTo(Math.min(current + 1, SERVICES.length - 1))}
              disabled={current === SERVICES.length - 1}
              aria-label="Disciplina siguiente"
              className={NAV_BTN}
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label="Disciplinas técnicas de GARAM"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 scrollbar-none [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8 md:cursor-grab md:active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-band-accent)] motion-reduce:scroll-auto"
      >
        {SERVICES.map((service, i) => {
          const media = DISCIPLINE_MEDIA[service.id];
          const open = openId === service.id;
          const panelId = `disciplina-${service.id}`;
          return (
            <article
              key={service.id}
              data-card
              data-curtain
              aria-roledescription="tarjeta"
              aria-label={`${i + 1} de ${SERVICES.length}: ${sentenceCase(service.title)}`}
              className="group relative flex aspect-[4/5] w-[84%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-3xl bg-[#0d1527] text-white ring-1 ring-[var(--brand-band-line)] sm:w-[46%] lg:w-[31.5%]"
            >
              {media && (
                <img
                  src={media.image}
                  srcSet={responsiveSrcSet(media.image)}
                  // Tarjeta 4:5 con foto apaisada recortada: la foto se pinta ~1,9 veces más ancha que la tarjeta.
                  sizes="(min-width: 1280px) 760px, (min-width: 1024px) 60vw, (min-width: 640px) 88vw, 158vw"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={`absolute inset-0 size-full object-cover transition-transform duration-700 ease-garam motion-reduce:transition-none motion-reduce:scale-100 ${
                    open ? 'scale-[1.08]' : 'group-hover:scale-[1.03]'
                  }`}
                />
              )}
              <div
                aria-hidden="true"
                className={`absolute inset-0 bg-gradient-to-t from-[#060a14]/90 via-[#0d1527]/30 to-transparent transition-opacity duration-500 motion-reduce:transition-none ${
                  open ? 'opacity-100' : 'opacity-80'
                }`}
              />

              {media && (
                <span className="liquid-glass liquid-glass--panel absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-medium text-white">
                  {isRenderUrl(media.image) ? 'Render' : 'Obra'}: {media.obra}
                </span>
              )}

              {/* Panel de vidrio: título siempre visible; alcance y consulta al desplegar */}
              <div className="liquid-glass liquid-glass--panel relative m-3 rounded-2xl p-5">
                <h4 className="m-0">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : service.id)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex w-full items-start justify-between gap-4 rounded-lg text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-band-accent)]"
                  >
                    <span>
                      <span className="block font-mono text-xs tracking-[0.1em] text-[var(--brand-band-accent)]">
                        {service.number}
                      </span>
                      <span className="mt-1 block font-editorial text-2xl font-normal leading-tight sm:text-[1.7rem]">
                        {sentenceCase(service.title)}
                      </span>
                      <span className="mt-1.5 block font-sans text-sm leading-snug text-white/80">
                        {service.description}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border border-white/30 transition-transform duration-300 motion-reduce:transition-none ${
                        open ? 'rotate-45' : ''
                      }`}
                    >
                      <Plus className="size-4" />
                    </span>
                  </button>
                </h4>

                <div
                  id={panelId}
                  className={`grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none ${
                    open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className={`overflow-hidden ${open ? 'visible' : 'invisible'}`}>
                    <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-white/20 pt-4">
                      {service.scopeItems.map((item) => (
                        <li
                          key={item}
                          className="rounded-full bg-white/12 px-2.5 py-1 text-xs leading-snug text-white/90"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => onSelectServiceForInquiry(service.title)}
                      className="liquid-glass liquid-glass--copper mt-4 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-band-accent)]"
                    >
                      Solicitar estudio de factibilidad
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
      <div aria-hidden="true" className={`${overflow ? '' : 'hidden '}h-[2px] w-full overflow-hidden rounded-full bg-[var(--brand-band-line)]`}>
        <div
          className="h-full origin-left bg-[var(--brand-band-accent)] transition-transform duration-200 motion-reduce:transition-none"
          style={{ transform: `scaleX(${Math.max(progress, 1 / SERVICES.length)})` }}
        />
      </div>
    </div>
  );
};
