import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SERVICES } from '../data/portfolioData';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { isRenderUrl } from '../utils/mediaKind';
import { ChapterKicker } from './ChapterKicker';
import { DisciplinesDeck } from './DisciplinesDeck';

interface ServicesSectionProps {
  onSelectServiceForInquiry: (serviceTitle: string) => void;
}

/** Las tres fases del método con una imagen de una obra del portafolio (los renders se rotulan). */
const PHASES: { id: string; image: string; obra: string }[] = [
  { id: 'promocion', image: '/obras/residencias-caroni/rc-02-perspectiva-terrazas.webp', obra: 'Residencias Caroní' },
  { id: 'gerencia', image: '/obras/torre-el-rosal-p10/p10-02-sala-juntas.webp', obra: 'Torre El Rosal · Piso 10' },
  { id: 'construccion', image: '/obras/fendi/fendi-03-fachada-cristal.webp', obra: 'FENDI' },
];

const sentenceCase = (text: string) => {
  const lower = text.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
};

const EASE = 'ease-garam';

/**
 * Capítulo Servicios. En escritorio la sección queda fija mientras se baja: cada fase entra
 * con su numeral grande, el texto línea a línea y la foto de su obra abriéndose como una cortina;
 * una regla de plano marca el avance de 01 a 03. En móvil las fases se apilan con su foto.
 * Debajo, el mazo de disciplinas. Todo el texto está en el HTML; el movimiento reducido
 * se resuelve con variantes CSS.
 */
export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectServiceForInquiry }) => {
  const phases = PHASES.map((p) => ({ ...p, service: SERVICES.find((s) => s.id === p.id)! })).filter(
    (p) => p.service
  );
  const trackRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLSpanElement | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = track.getBoundingClientRect();
      const range = rect.height - window.innerHeight;
      const p = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
      rulerRef.current?.style.setProperty('--progress', String(p));
      setActive(Math.min(phases.length - 1, Math.floor(p * phases.length)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [phases.length]);

  const goTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const range = track.offsetHeight - window.innerHeight;
    const top = track.getBoundingClientRect().top + window.scrollY + (range * (i + 0.5)) / phases.length;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section
      id="servicios"
      aria-labelledby="metodo-titulo"
      className="garam-band border-y border-[var(--brand-band-line)] py-20 font-sans sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="space-y-6 lg:col-span-7">
            <ChapterKicker number="02" label="Servicios" tone="band" />
            <h2
              id="metodo-titulo"
              className="font-editorial text-4xl font-normal leading-[1.05] tracking-tight text-balance sm:text-6xl"
            >
              Del terreno <em className="text-[var(--brand-band-accent)]">a la entrega.</em>
            </h2>
          </div>
          <p className="max-w-md text-base leading-relaxed text-[var(--brand-band-muted)] lg:col-span-5 lg:justify-self-end">
            Promoción, gerencia y construcción: del estudio de factibilidad a la entrega de la obra.
          </p>
        </div>
      </div>

      {/* Recorrido fijo: 1 pantalla de scroll por fase en escritorio */}
      <div ref={trackRef} className="mt-12 sm:mt-16 lg:mt-8 lg:h-[250vh]">
        <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:items-center">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Regla de plano con el avance */}
            <div className="mb-8 hidden items-center gap-6 lg:flex">
              <div className="flex gap-6">
                {phases.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Ir a la fase ${p.service.number}: ${sentenceCase(p.service.title)}`}
                    className={`cursor-pointer font-mono text-xs tabular-nums tracking-[0.18em] transition-colors duration-300 motion-reduce:transition-none ${
                      i === active ? 'text-[var(--brand-band-accent)]' : 'text-[var(--brand-band-muted)] hover:text-[var(--brand-band-ink)]'
                    }`}
                  >
                    {p.service.number}
                  </button>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="relative h-3 flex-1 border-x border-[var(--brand-band-line)] bg-[repeating-linear-gradient(90deg,var(--brand-band-line)_0_1px,transparent_1px_10%)] bg-[length:100%_6px] bg-bottom bg-no-repeat"
              >
                <span className="absolute inset-x-0 bottom-0 h-px bg-[var(--brand-band-line)]" />
                <span
                  ref={rulerRef}
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--brand-band-accent)]"
                  style={{ transform: 'scaleX(var(--progress, 0))' }}
                />
              </div>
            </div>

            <ol className="relative space-y-16 sm:space-y-20 lg:h-[min(68vh,620px)] lg:space-y-0">
              {phases.map((p, i) => {
                const on = i === active;
                const s = p.service;
                // Texto línea a línea: cada bloque entra con un pequeño retraso.
                const line = (delay: string) =>
                  `transition-[opacity,transform] duration-700 ${EASE} motion-reduce:transition-none ${
                    on ? 'lg:translate-y-0 lg:opacity-100' : 'lg:translate-y-6 lg:opacity-0'
                  } ${on ? delay : ''}`;
                return (
                  <li
                    key={p.id}
                    className={`grid gap-8 lg:absolute lg:inset-0 lg:grid-cols-12 lg:gap-12 ${
                      on ? '' : 'lg:pointer-events-none'
                    }`}
                  >
                    <div className="flex flex-col justify-center lg:col-span-5">
                      <div
                        aria-hidden="true"
                        className={`font-editorial text-7xl leading-none tracking-tighter lining-nums text-[var(--brand-band-accent)] lg:text-[9rem] ${line('delay-0')}`}
                      >
                        {s.number}
                      </div>
                      <h3
                        className={`mt-4 font-editorial text-3xl font-normal leading-tight tracking-tight sm:text-5xl ${line('lg:delay-75')}`}
                      >
                        {sentenceCase(s.title)}
                      </h3>
                      <p className={`mt-3 max-w-md text-base leading-relaxed text-[var(--brand-band-muted)] ${line('lg:delay-150')}`}>
                        {s.description}
                      </p>
                      <ul className={`mt-6 max-w-md border-t border-[var(--brand-band-line)] ${line('lg:delay-200')}`}>
                        {s.scopeItems.map((item, j) => (
                          <li
                            key={item}
                            className={`flex gap-4 border-b border-[var(--brand-band-line)] py-2.5 text-sm leading-snug ${line(
                              ['lg:delay-200', 'lg:delay-300', 'lg:delay-[400ms]', 'lg:delay-500', 'lg:delay-[600ms]'][j] ?? 'lg:delay-700'
                            )}`}
                          >
                            <span className="font-mono text-xs tabular-nums text-[var(--brand-band-muted)]">
                              {s.number}.{j + 1}
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => onSelectServiceForInquiry(s.title)}
                        className={`mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 self-start text-sm font-semibold text-[var(--brand-band-accent)] underline-offset-4 hover:underline ${line('lg:delay-700')}`}
                      >
                        Solicitar estudio de factibilidad
                        <ArrowUpRight aria-hidden="true" className="size-4" />
                      </button>
                    </div>

                    {/* Foto de la obra: se abre como una cortina al entrar la fase */}
                    <figure className="-order-1 lg:order-none lg:col-span-7">
                      <div
                        className={`relative aspect-[4/3] overflow-hidden rounded-[2px] transition-[clip-path] duration-1000 ${EASE} motion-reduce:transition-none lg:aspect-auto lg:h-full ${
                          on ? 'lg:[clip-path:inset(0_0_0_0)]' : i < active ? 'lg:[clip-path:inset(0_0_100%_0)]' : 'lg:[clip-path:inset(100%_0_0_0)]'
                        }`}
                      >
                        <img
                          src={p.image}
                          srcSet={responsiveSrcSet(p.image)}
                          sizes="(min-width: 1024px) 56vw, 100vw"
                          alt={`${sentenceCase(s.title)}: ${p.obra}`}
                          loading="lazy"
                          decoding="async"
                          className={`size-full object-cover transition-transform duration-[1400ms] ${EASE} motion-reduce:transition-none ${
                            on ? 'lg:scale-100' : 'lg:scale-110'
                          }`}
                        />
                        <figcaption className="absolute bottom-3 left-3 rounded-full bg-black/45 px-3 py-1 font-mono text-xs uppercase tracking-[0.1em] text-white backdrop-blur-sm">
                          {isRenderUrl(p.image) ? 'Render' : 'Obra'}: {p.obra}
                        </figcaption>
                      </div>
                    </figure>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>

      {/* Mazo visual con todas las disciplinas */}
      <div className="mx-auto mt-20 max-w-7xl px-4 sm:mt-28 sm:px-6 lg:px-8">
        <DisciplinesDeck onSelectServiceForInquiry={onSelectServiceForInquiry} />
      </div>
    </section>
  );
};
