import React, { useEffect, useRef, useState } from 'react';
import { SERVICES } from '../data/portfolioData';
import { isRenderUrl } from '../utils/mediaKind';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { TRACINGS } from './recorrido/trazos';
import { clamp, damp, nearViewport, prefersReducedMotion, scrollToProgress, sectionProgress, segment, startLoop } from '../utils/scroll';

interface ServicesSectionProps {
  onSelectServiceForInquiry: (serviceTitle: string) => void;
  paused?: boolean;
}

/** Giro de las fotos que esperan a los lados, en grados. */
const TILT = 74;

const sentenceCase = (text: string) => {
  const lower = text.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
};

const BAYS = SERVICES.map((s) => ({ ...s, name: sentenceCase(s.title), photo: TRACINGS[s.id] }));

/**
 * Los seis servicios como los muros de una sala: las fotos se ven de lado y, al bajar, cada una
 * gira hasta quedar de frente y sobre ella se dibuja la obra. En pantallas muy bajas quedan todos abiertos, uno tras otro (recorrido.css).
 */
export const ServicesSection: React.FC<ServicesSectionProps> = ({ onSelectServiceForInquiry, paused = false }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bayRefs = useRef<(HTMLElement | null)[]>([]);
  const [open, setOpen] = useState(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const amounts: number[] = BAYS.map((_, i) => (i === 0 ? 1 : 0));
    let current = 0;
    let p = -1;
    let size = '';
    let prepared = false;
    return startLoop((dt) => {
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (pausedRef.current || !section || !stage) return;
      if (!prepared && nearViewport(section, window.innerHeight * 2)) {
        // Las seis fotos se bajan y descodifican antes de llegar, para que ninguna se abra a tirones.
        prepared = true;
        section.querySelectorAll('img').forEach((img) => {
          img.loading = 'eager';
          img.decode().catch(() => {});
        });
      }
      if (!nearViewport(section, 200)) return;
      const target = sectionProgress(section);
      const next = Math.min(BAYS.length - 1, Math.floor(target * BAYS.length));
      if (next !== current) {
        current = next;
        setOpen(next);
      }
      // Dentro de cada vano la cámara retrocede mientras se baja.
      const nextP = p < 0 ? target : damp(p, target, dt, 6, reduced);
      if (nextP !== p) {
        p = nextP;
        bayRefs.current.forEach((bay, i) => bay?.style.setProperty('--q', reduced ? '1' : segment(p * BAYS.length, i - 0.3, i + 1).toFixed(4)));
      }
      const nextSize = `${stage.clientWidth}x${stage.clientHeight}`;
      if (nextSize === size && amounts[current] === 1) return;
      size = nextSize;

      const first = bayRefs.current[0];
      if (!first) return;
      // Todos miden lo que el vano abierto; los cerrados giran y asoman solo por su borde.
      const vertical = stage.clientWidth < 560;
      const total = vertical ? first.parentElement!.clientHeight : stage.clientWidth;
      const opened = vertical ? first.offsetHeight : first.offsetWidth;
      const closed = (total - opened) / (BAYS.length - 1);
      amounts.forEach((v, i) => { amounts[i] = damp(v, i === current ? 1 : 0, dt, 7, reduced); });
      const sum = amounts.reduce((a, b) => a + b, 0) || 1;
      /** Servicio que está de frente; con decimales mientras uno gira y otro llega. */
      const front = amounts.reduce((a, v, i) => a + i * v, 0) / sum;
      const depth = vertical ? 1100 : 1700;
      let offset = 0;
      bayRefs.current.forEach((bay, i) => {
        if (!bay) return;
        const share = amounts[i] / sum;
        const slot = closed + share * (opened - closed);
        const side = clamp(i - front, -1, 1);
        // Cada foto gira sobre su borde exterior, como los muros de una sala vista desde dentro. En
        // vertical todas giran sobre el de arriba, que es el que lleva la parte visible de la foto.
        const outer = !vertical && side > 0;
        const hinge = outer ? opened : 0;
        const shift = outer ? slot - opened : 0;
        const centre = vertical ? 0 : total / 2 - offset;
        const move = vertical ? 'translateY' : 'translateX';
        const angle = vertical ? -Math.abs(side) * TILT : -side * TILT;
        bay.style.setProperty('--at', `${offset}px`);
        bay.style.setProperty('--o', String(segment(share, 0.5, 0.9)));
        bay.style.setProperty('--tint', String(1 - share));
        (bay.firstElementChild as HTMLElement).style.setProperty(
          '--turn',
          `${move}(${centre}px) perspective(${depth}px) ${move}(${shift + hinge - centre}px) ${vertical ? 'rotateX' : 'rotateY'}(${angle}deg) ${move}(${-hinge}px)`,
        );
        bay.style.zIndex = String(vertical ? i + 1 : 20 - Math.round(Math.abs(i - front) * 3));
        offset += slot;
      });
    });
  }, []);

  return (
    <section ref={sectionRef} id="servicios" data-tone="bays" aria-labelledby="servicios-titulo" className="rec-bays">
      <h2 id="servicios-titulo" className="sr-only">Servicios</h2>
      <div ref={stageRef} className="rec-stage">
        <div className="rec-bays-front">
          {BAYS.map((s, i) => (
            <article
              key={s.id}
              ref={(el) => { bayRefs.current[i] = el; }}
              data-open={open === i || undefined}
              style={{ '--i': i } as React.CSSProperties}
              className="rec-bay"
            >
              <div aria-hidden="true" className="rec-bay-panel">
                <div className="rec-bay-photo">
                  <div className="rec-bay-scene" style={{ '--ratio': 1600 / s.photo.height, '--fx': s.photo.focus[0], '--fy': s.photo.focus[1] } as React.CSSProperties}>
                    <img src={s.photo.image} srcSet={responsiveSrcSet(s.photo.image)} sizes="(max-width: 559px) 160vw, 100vw" alt="" loading="lazy" decoding="async" />
                    <svg viewBox={`0 0 1600 ${s.photo.height}`} strokeWidth={s.photo.stroke}>
                      {s.photo.areas?.map((d) => <path key={d} d={d} className="rec-area" />)}
                      {s.photo.lines.map((d, n) => (
                        <path key={d} d={d} pathLength={1} className="rec-trace" style={{ '--n': n / s.photo.lines.length } as React.CSSProperties} />
                      ))}
                    </svg>
                  </div>
                </div>
              </div>
              <span aria-hidden="true" className="rec-bay-progress" />
              <h3 className="rec-bay-label">
                <button
                  type="button"
                  aria-expanded={open === i}
                  onClick={() => sectionRef.current && scrollToProgress(sectionRef.current, (i + 0.5) / BAYS.length)}
                >
                  {s.name}
                </button>
              </h3>
              <div className="rec-bay-body">
                <p aria-hidden="true" className="rec-title rec-bay-title">{s.name}</p>
                <p className="rec-lead">{s.description}</p>
                <ul>
                  {s.scopeItems.map((item, n) => <li key={item} style={{ '--n': n } as React.CSSProperties}>{item}</li>)}
                </ul>
                <div className="rec-bay-foot">
                  <button type="button" onClick={() => onSelectServiceForInquiry(s.title)} className="rec-cta">
                    Solicitar estudio<span className="sr-only"> de {s.title.toLocaleLowerCase('es')}</span>
                  </button>
                  <span>En la foto: {s.photo.work}{isRenderUrl(s.photo.image) && ', render'}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
