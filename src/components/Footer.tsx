import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { COMPANY_INFO } from '../data/portfolioData';
import { PRIVACY_PATH } from '../data/routes';
import { GaramLogo } from './GaramLogo';
import { ClosingFlight } from './recorrido/ClosingFlight';
import { buildWhatsAppUrl } from '../config';
import { track } from '../utils/track';
import { whatsAppMessage } from '../utils/whatsappMessage';

interface FooterProps {
  onOpenInquiry: () => void;
  paused?: boolean;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

const LINK =
  'inline-flex min-h-11 items-center gap-1 underline decoration-white/40 underline-offset-4 transition-colors hover:text-[var(--rec-accent)] hover:decoration-[var(--rec-accent)] motion-reduce:transition-none';

const { address, phone, email, instagram, mapEmbedUrl } = COMPANY_INFO.contactInfo;
/** "https://www.instagram.com/garamconstructores/" → "@garamconstructores" */
const instagramHandle = `@${instagram.replace(/\/+$/, '').split('/').pop()}`;
const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const whatsAppUrl = buildWhatsAppUrl(encodeURIComponent(whatsAppMessage({ origin: 'footer' })));

const NewTab = () => (
  <>
    <span className="sr-only"> (se abre en una pestaña nueva)</span>
    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
  </>
);

/** Cierre animado y datos de la empresa. El mapa de Google solo se carga si se pide. */
export const Footer: React.FC<FooterProps> = ({ onOpenInquiry, paused = false, isDark = false, onToggleTheme }) => {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => setMounted(true), []);

  // El botón que carga el mapa desaparece: el foco pasa al mapa.
  useEffect(() => {
    if (mapLoaded) frameRef.current?.focus();
  }, [mapLoaded]);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <footer aria-labelledby="contacto-titulo" className="rec-closing font-sans">
      <ClosingFlight onOpenInquiry={onOpenInquiry} paused={paused} />

      <div id="contacto" data-tone="brand" className="px-[var(--rec-margin)] pt-6 pb-28">
        <div className="grid gap-x-12 gap-y-10 text-lg sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
          <div>
            <GaramLogo variant="white" size="lg" />
            <p className="mt-6 max-w-[34ch] text-base leading-relaxed text-white/80">{COMPANY_INFO.pillarsSummary}</p>
          </div>
          <ul className="space-y-1">
            <li>
              <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp_click', 'footer')} className={LINK}>
                Escríbanos por WhatsApp
                <NewTab />
              </a>
            </li>
            <li>
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={`Teléfono ${phone}`} className={`${LINK} tabular-nums`}>{phone}</a>
            </li>
            <li>
              <a href={`mailto:${email}`} className={`${LINK} [overflow-wrap:anywhere]`}>{email}</a>
            </li>
            <li>
              <a href={instagram} target="_blank" rel="noopener noreferrer" className={LINK}>
                {instagramHandle}
                <NewTab />
              </a>
            </li>
          </ul>
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="max-w-[44ch] leading-relaxed">{address}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-base">
              {mapEmbedUrl && !mapLoaded && (
                <button type="button" onClick={() => setMapLoaded(true)} aria-describedby="contacto-mapa-nota" className={`${LINK} cursor-pointer`}>
                  Ver ubicación en el mapa
                </button>
              )}
              <a href={mapsSearchUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
                Abrir en Google Maps
                <NewTab />
              </a>
            </div>
            {mapEmbedUrl && !mapLoaded && (
              <p id="contacto-mapa-nota" className="mt-2 max-w-[52ch] text-sm leading-relaxed text-white/70">
                Al cargarlo, su navegador se conecta con Google y recibe el contenido del mapa.
              </p>
            )}
          </div>
        </div>

        {mapEmbedUrl && mapLoaded && (
          <iframe
            ref={frameRef}
            src={mapEmbedUrl}
            title={`Mapa de ubicación de GARAM Constructores: ${address}`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="mt-10 block h-72 w-full border-0 sm:h-96"
          />
        )}

        <div className="mt-14 flex flex-wrap items-center gap-x-7 gap-y-1 border-t border-white/20 pt-5 text-sm text-white/75">
          <span className="tabular-nums">© {COMPANY_INFO.year} GARAM Constructores</span>
          <a href={PRIVACY_PATH} className={LINK}>Política de privacidad</a>
          {onToggleTheme && (
            <button type="button" onClick={onToggleTheme} className={`${LINK} cursor-pointer`}>
              {mounted && isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            </button>
          )}
          <span className="lg:ml-auto">Frontend diseñado por el Ing. Luis Martínez</span>
          <button type="button" onClick={scrollToTop} className={`${LINK} cursor-pointer`}>
            Volver arriba
            <ArrowUp aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
    </footer>
  );
};
