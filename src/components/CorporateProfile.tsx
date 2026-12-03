import React, { useRef, useState } from 'react';
import { motion, MotionValue, useScroll, useTransform } from 'framer-motion';
import { Plus } from 'lucide-react';
import { responsiveSrcSet } from '../utils/responsiveImage';
import { useReducedMotion } from '../hooks/useReducedMotion';

const MANIFESTO =
  'Integramos promoción, gerencia de proyectos y construcción técnica para transformar cada obra en un activo patrimonial.';

/** Palabras que se destacan en cobre dentro del manifiesto. */
const ACCENT_WORDS = new Set(['promoción,', 'gerencia', 'construcción', 'activo', 'patrimonial.']);

const PILLARS_IMAGE = '/obras/casa-33/c33-01-escalera-espejo-agua.webp';

const PILLARS = [
  {
    kicker: 'Rigor estructural',
    title: 'Diseño y ejecución',
    description:
      'Precisión milimétrica en concreto obra limpia, estructura metálica e instalaciones complejas, bajo supervisión permanente en campo.',
  },
  {
    kicker: 'Sinergia técnica',
    title: 'Alianzas de valor',
    description:
      'Coordinación multidisciplinaria con firmas de arquitectura y cálculo estructural mediante metodologías BIM y procura de materiales nobles.',
  },
  {
    kicker: 'Valor patrimonial',
    title: 'Estándar premium',
    description:
      'Desde residencias en Altamira y Country Club hasta áreas críticas hospitalarias, construimos activos pensados para perdurar.',
  },
];

/** Una palabra del manifiesto: se ilumina cuando el scroll llega a su tramo. */
const RevealWord: React.FC<{ word: string; progress: MotionValue<number>; range: [number, number] }> = ({
  word,
  progress,
  range,
}) => {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <motion.span style={{ opacity }} className={ACCENT_WORDS.has(word) ? 'italic text-brand-copper' : undefined}>
      {word}{' '}
    </motion.span>
  );
};

/**
 * Síntesis institucional: un manifiesto que se revela palabra por palabra al bajar, y tres
 * pilares en tarjetas de vidrio sobre una foto de obra; la descripción se despliega al tocar.
 */
export const CorporateProfile: React.FC = () => {
  const manifestoRef = useRef<HTMLParagraphElement | null>(null);
  const reduced = useReducedMotion();
  const [openPillar, setOpenPillar] = useState<string | null>(null);
  const { scrollYProgress } = useScroll({ target: manifestoRef, offset: ['start 85%', 'end 45%'] });
  const words = MANIFESTO.split(' ');

  return (
    <section id="nosotros" className="py-16 sm:py-24 border-b border-brand-stone bg-brand-paper font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-brand-muted tracking-widest uppercase">Síntesis institucional</div>
            <h2 className="font-editorial text-lg font-normal tracking-tight text-brand-muted sm:text-xl">
              La ingeniería del detalle.
            </h2>
          </div>

          {/* Manifiesto: el texto completo está en el HTML; el scroll solo cambia su opacidad */}
          <p
            ref={manifestoRef}
            className="max-w-5xl font-editorial text-3xl font-normal leading-[1.15] tracking-tight text-brand-ink text-balance sm:text-5xl lg:text-6xl"
          >
            {reduced
              ? words.map((w, i) => (
                  <span key={i} className={ACCENT_WORDS.has(w) ? 'italic text-brand-copper' : undefined}>
                    {w}{' '}
                  </span>
                ))
              : words.map((w, i) => (
                  <RevealWord
                    key={i}
                    word={w}
                    progress={scrollYProgress}
                    range={[i / words.length, (i + 1) / words.length]}
                  />
                ))}
          </p>
        </div>

        {/* Pilares en vidrio sobre una foto de obra */}
        <div className="relative overflow-hidden rounded-3xl bg-[#0d1527]">
          <img
            src={PILLARS_IMAGE}
            srcSet={responsiveSrcSet(PILLARS_IMAGE)}
            sizes="(min-width: 1280px) 1216px, 100vw"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0d1527]/80 via-[#0d1527]/30 to-[#0d1527]/10" />
          <span className="liquid-glass absolute right-4 top-4 rounded-full px-3 py-1 text-[11px] font-medium text-white/90">
            Obra: Casa 33
          </span>

          <ul className="relative grid gap-3 p-3 pt-40 sm:p-5 sm:pt-56 md:grid-cols-3 md:items-end lg:pt-72">
            {PILLARS.map((pillar) => {
              const open = openPillar === pillar.title;
              const panelId = `pilar-${pillar.title.replace(/\s+/g, '-').toLowerCase()}`;
              return (
                <li key={pillar.title} className="group liquid-glass rounded-2xl p-5 text-white">
                  <h3 className="m-0">
                    <button
                      type="button"
                      onClick={() => setOpenPillar(open ? null : pillar.title)}
                      aria-expanded={open}
                      aria-controls={panelId}
                      className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                    >
                      <span>
                        <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d6b28d]">
                          {pillar.kicker}
                        </span>
                        <span className="mt-1 block font-editorial text-2xl font-normal leading-tight sm:text-[1.7rem]">
                          {pillar.title}
                        </span>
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
                  {/* En escritorio se despliega también al pasar el cursor; en táctil, al tocar. */}
                  <div
                    id={panelId}
                    className={`grid transition-[grid-template-rows] duration-500 ease-out ${
                      open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] md:group-hover:grid-rows-[1fr]'
                    }`}
                  >
                    <div className={`overflow-hidden ${open ? 'visible' : 'invisible md:group-hover:visible'}`}>
                      <p className="mt-3 border-t border-white/20 pt-3 text-sm leading-relaxed text-white/85">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
};
