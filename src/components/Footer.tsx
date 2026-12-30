import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import { COMPANY_INFO } from '../data/portfolioData';
import { PRIVACY_PATH } from '../data/routes';
import { ChapterKicker } from './ChapterKicker';
import { GaramLogo } from './GaramLogo';
import { responsiveSrcSet } from '../utils/responsiveImage';

interface FooterProps {
  onOpenInquiry: () => void;
}

/*
 * El foco global usa --brand-copper, que en modo claro no contrasta sobre la banda navy.
 * La regla global no está en ninguna capa, así que el cobre de banda necesita `!`.
 */
const FOCUS = 'focus-visible:outline-[color:var(--brand-band-accent)]!';

const LABEL = 'font-mono text-xs uppercase tracking-[0.16em] text-[var(--brand-band-muted)]';
const CELL = 'min-w-0 border-b border-r border-[var(--brand-band-line)] p-5 sm:p-6';
const VALUE = 'mt-3 text-sm leading-relaxed text-[var(--brand-band-ink)] sm:text-base';
const TEXT_LINK = `underline decoration-[var(--brand-band-line)] underline-offset-4 transition-colors hover:text-[var(--brand-band-accent)] hover:decoration-[var(--brand-band-accent)] motion-reduce:transition-none ${FOCUS}`;

const { address, phone, email, instagram, mapEmbedUrl } = COMPANY_INFO.contactInfo;
/** "https://www.instagram.com/garamconstructores/" → "@garamconstructores" */
const instagramHandle = `@${instagram.replace(/\/+$/, '').split('/').pop()}`;
/** Panorámica de Casa Blanca Galipán: no se repite en otras secciones de la portada. */
const CLOSING_PHOTO = '/obras/casa-blanca-galipan/cbg-01-panoramica-terrazas.webp';
const mapsSearchUrl =`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/**
 * Capítulo de cierre "03 · Contacto": título, una acción principal y un cajetín de plano
 * con los datos de la empresa. El mapa de Google solo se carga si el usuario lo pide.
 */
export const Footer: React.FC<FooterProps> = ({ onOpenInquiry }) => {
  const [mapLoaded, setMapLoaded] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // El mapa solo se monta tras pulsar el botón: el foco pasa al iframe recién montado.
  useEffect(() => {
    if (mapLoaded) frameRef.current?.focus();
  }, [mapLoaded]);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer
      id="contacto"
      aria-labelledby="contacto-titulo"
      className="garam-band relative isolate border-t border-[var(--brand-band-line)] pb-10 font-sans"
    >
      {/* Foto de obra a sangre detrás del cierre: la página termina con imagen, no con texto. */}
      <div data-curtain aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[34rem] overflow-hidden sm:h-[40rem]">
        <img
          src={CLOSING_PHOTO}
          srcSet={responsiveSrcSet(CLOSING_PHOTO)}
          sizes="100vw"
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--brand-band)]/55 via-[var(--brand-band)]/70 to-[var(--brand-band)]" />
      </div>
      <div className="mx-auto max-w-7xl px-4 pt-28 sm:px-6 sm:pt-44 lg:px-8">
        {/* Cierre: capítulo, título y acción */}
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="space-y-6 lg:col-span-8">
            <ChapterKicker number="03" label="Contacto" tone="band" />
            <h2
              id="contacto-titulo"
              className="font-editorial text-4xl font-normal leading-[1.05] tracking-tight text-balance sm:text-6xl"
            >
              <span className="block">Construir con sentido.</span>
              <em className="block text-[var(--brand-band-accent)]">Construir con GARAM.</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:col-span-4 lg:justify-end">
            <button
              type="button"
              onClick={onOpenInquiry}
              className={`inline-flex min-h-11 cursor-pointer items-center rounded-[2px] bg-[var(--brand-band-accent)] px-6 text-sm font-semibold text-[var(--brand-band)] transition-colors hover:bg-[var(--brand-band-ink)] motion-reduce:transition-none ${FOCUS}`}
            >
              Solicitar estudio de factibilidad
            </button>
            <a
              href="#obras"
              className={`group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--brand-band-ink)] underline-offset-4 hover:text-[var(--brand-band-accent)] hover:underline ${FOCUS}`}
            >
              Explorar obras
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>

        {/* Cajetín de plano: datos reales de la empresa en una retícula de filetes */}
        <dl className="mt-14 grid grid-cols-1 border-l border-t border-[var(--brand-band-line)] sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
          <div className={CELL}>
            <dt className={LABEL}>Empresa</dt>
            <dd className="mt-4 py-1">
              {/* El logo ya expone 'GARAM Constructores' como nombre accesible. */}
              <GaramLogo variant="white" size="md" showSubtitles={true} />
            </dd>
          </div>

          <div className={CELL}>
            <dt className={LABEL}>Disciplinas</dt>
            <dd className={VALUE}>{COMPANY_INFO.pillarsSummary}</dd>
          </div>

          <div className={`${CELL} sm:col-span-2`}>
            <dt className={LABEL}>Oficina</dt>
            <dd className={VALUE}>
              <p>{address}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                {mapEmbedUrl && !mapLoaded && (
                  <button
                    type="button"
                    onClick={() => setMapLoaded(true)}
                    aria-describedby="contacto-mapa-nota"
                    className={`inline-flex min-h-11 cursor-pointer items-center rounded-[2px] border border-[var(--brand-band-accent)] px-4 text-xs font-semibold text-[var(--brand-band-accent)] transition-colors hover:bg-[var(--brand-band-accent)] hover:text-[var(--brand-band)] motion-reduce:transition-none ${FOCUS}`}
                  >
                    Ver ubicación en el mapa
                  </button>
                )}
                <a
                  href={mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex min-h-11 items-center gap-1 text-sm ${TEXT_LINK}`}
                >
                  Abrir en Google Maps
                  <span className="sr-only"> (se abre en una pestaña nueva)</span>
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
              </div>
              {mapEmbedUrl && !mapLoaded && (
                <p id="contacto-mapa-nota" className="mt-2 text-xs leading-relaxed text-[var(--brand-band-muted)]">
                  Al cargarlo, su navegador se conecta con Google y recibe el contenido del mapa.
                </p>
              )}
            </dd>
          </div>

          <div className={CELL}>
            <dt className={LABEL}>Teléfono</dt>
            <dd className={VALUE}>
              <a
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                className={`inline-flex min-h-11 items-center font-mono tabular-nums ${TEXT_LINK}`}
              >
                {phone}
              </a>
            </dd>
          </div>

          <div className={CELL}>
            <dt className={LABEL}>Correo</dt>
            <dd className={VALUE}>
              <a href={`mailto:${email}`} className={`inline-flex min-h-11 items-center [overflow-wrap:anywhere] ${TEXT_LINK}`}>
                {email}
              </a>
            </dd>
          </div>

          <div className={CELL}>
            <dt className={LABEL}>Instagram</dt>
            <dd className={VALUE}>
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-block min-h-11 py-2.5 ${TEXT_LINK}`}
              >
                {/* El nombre no se parte; si no cabe junto a la flecha, la flecha baja de línea. */}
                <span className="whitespace-nowrap">{instagramHandle}</span>
                <span className="sr-only"> (se abre en una pestaña nueva)</span>{' '}
                <ArrowUpRight aria-hidden="true" className="inline size-4 align-[-2px]" />
              </a>
            </dd>
          </div>

          <div className={CELL}>
            <dt className={LABEL}>Hoja</dt>
            <dd className={`${VALUE} font-mono tabular-nums`}>
              <span aria-hidden="true">03 / 03</span>
              <span className="sr-only">03 de 03</span>
            </dd>
          </div>
        </dl>

        {/* Mapa a petición: se monta bajo el cajetín como una hoja más */}
        {mapEmbedUrl && mapLoaded && (
          <div className="border-b border-l border-r border-[var(--brand-band-line)] p-2">
            <iframe
              ref={frameRef}
              src={mapEmbedUrl}
              title={`Mapa de ubicación de GARAM Constructores: ${address}`}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className={`block h-72 w-full rounded-[2px] border-0 sm:h-96 ${FOCUS}`}
            />
          </div>
        )}

        {/* Barra inferior */}
        <div className="mt-14 flex flex-col gap-4 border-t border-[var(--brand-band-line)] pt-6 text-xs text-[var(--brand-band-muted)] sm:mt-16 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="tabular-nums">© {COMPANY_INFO.year} GARAM CONSTRUCTORES</span>
            <span>Caracas · Venezuela</span>
            <a href={PRIVACY_PATH} className={`inline-flex min-h-11 items-center ${TEXT_LINK}`}>
              Política de privacidad
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>
              Frontend diseñado por el{' '}
              <span className="font-semibold text-[var(--brand-band-ink)]">Ing. Luis Martínez</span>
            </span>
            <button
              type="button"
              onClick={scrollToTop}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold text-[var(--brand-band-ink)] underline-offset-4 hover:text-[var(--brand-band-accent)] hover:underline ${FOCUS}`}
            >
              Volver arriba
              <ArrowUp aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
