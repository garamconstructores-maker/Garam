import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, PhoneCall, Compass, X, ChevronRight, ShieldCheck } from 'lucide-react';
import { buildWhatsAppUrl } from '../config';
import { PRIVACY_PATH } from '../data/routes';
import { track } from '../utils/track';
import { whatsAppMessage } from '../utils/whatsappMessage';

interface VipConciergeWidgetProps {
  onOpenInquiry: () => void;
  onOpenAiConsultant: () => void;
}

export const VipConciergeWidget: React.FC<VipConciergeWidgetProps> = ({
  onOpenInquiry,
  onOpenAiConsultant,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  // En el recorrido a pantalla completa y en el pie se retiran: taparían los rótulos y ya hay contacto a la vista.
  const [showBar, setShowBar] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);

  const closeAndRestoreFocus = () => {
    setIsOpen(false);
    requestAnimationFrame(() => {
      triggerButtonRef.current?.focus();
    });
  };

  useEffect(() => {
    // En las escenas a pantalla completa taparía los textos. En el celular solo sale con los datos
    // de contacto.
    const scenes = ['#inicio', '#obras', '#proceso', '#sala', '#cierre'];
    if (window.matchMedia('(max-width: 767px)').matches) scenes.push('#servicios');
    const zones = document.querySelectorAll(scenes.join(','));
    if (zones.length === 0 || !('IntersectionObserver' in window)) {
      setShowBar(true);
      return;
    }
    const inView = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inView.add(entry.target);
        else inView.delete(entry.target);
      }
      setShowBar(inView.size === 0);
      // Bajo la cabecera fija la portada ya no se ve, aunque asomen unos píxeles.
    }, { rootMargin: '-96px 0px 0px 0px' });
    zones.forEach((zone) => observer.observe(zone));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAndRestoreFocus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  const whatsAppUrl = buildWhatsAppUrl(encodeURIComponent(whatsAppMessage({ origin: 'concierge' })));

  return (
    <>
    {/* Celular: barra fija con las dos vías de contacto; no tapa el texto como el botón flotante */}
    <aside
      aria-label="Contacto rápido"
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-brand-stone bg-brand-paper px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 transition-[transform,visibility] duration-300 ease-garam motion-reduce:transition-none md:hidden print:hidden ${
        showBar ? 'visible translate-y-0' : 'invisible translate-y-full'
      }`}
    >
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={onOpenInquiry}
          className="min-h-12 flex-1 cursor-pointer rounded-full bg-brand-ink px-3 text-sm font-semibold text-brand-paper"
        >
          Solicitar estudio
        </button>
        <a
          href={whatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('whatsapp_click', 'concierge')}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-brand-ink px-4 text-sm font-semibold text-brand-ink"
        >
          <MessageCircle aria-hidden="true" className="size-4" />
          WhatsApp
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
        <button
          type="button"
          onClick={onOpenAiConsultant}
          aria-label="Abrir el consultor técnico de portafolio"
          title="Consultor técnico de portafolio"
          className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand-stone text-brand-ink"
        >
          <Compass aria-hidden="true" className="size-5" />
        </button>
      </div>
    </aside>

    <aside ref={containerRef} aria-label="Canal de Atención Directa" className={`fixed bottom-6 right-6 z-40 hidden flex-col items-end select-none transition-[opacity,visibility] duration-200 motion-reduce:transition-none md:flex print:hidden ${
        showBar || isOpen ? 'visible opacity-100' : 'invisible opacity-0'
      }`}>
      {isOpen && (
        <div
          id="vip-concierge-panel"
          role="region"
          aria-labelledby="vip-concierge-heading"
          className="ios-glass mb-3 w-[calc(100vw-2rem)] max-w-[380px] rounded-xl border border-brand-stone p-5 text-brand-ink shadow-lg animate-fade-in"
        >
          {/* Header */}
          <div className="flex items-start justify-between pb-3 border-b border-brand-stone">
            <div>
              <div className="text-sm font-semibold text-brand-copper">
                Atención Ejecutiva · Caracas
              </div>
              <h3 id="vip-concierge-heading" className="font-editorial text-xl font-medium text-brand-ink mt-1">
                Gerencia de Proyectos GARAM
              </h3>
              <p className="text-xs text-brand-muted mt-0.5">
                Atención directa para propietarios e inversionistas.
              </p>
            </div>

            <button
              type="button"
              onClick={closeAndRestoreFocus}
              className="p-1.5 rounded-md text-brand-muted/80 hover:text-brand-ink hover:bg-brand-paper transition-colors cursor-pointer"
              aria-label="Cerrar panel de atención"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Action Channels */}
          <div className="py-3 space-y-2.5">

            {/* WhatsApp Directo */}
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                track('whatsapp_click', 'concierge');
                setIsOpen(false);
              }}
              className="group flex items-center justify-between p-3 rounded-lg bg-brand-paper hover:bg-white border border-brand-stone transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-brand-ink text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-brand-ink">
                    WhatsApp Directo
                  </div>
                  <div className="text-xs text-brand-muted">
                    Escriba a nuestro equipo
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-brand-ink/60 group-hover:translate-x-0.5 transition-transform" />
            </a>

            {/* Request Formal Estimate */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenInquiry();
              }}
              className="w-full group flex items-center justify-between p-3 rounded-lg bg-brand-paper hover:bg-white border border-brand-stone transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-brand-ink text-white flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-brand-ink">
                    Solicitar estudio de factibilidad
                  </div>
                  <div className="text-xs text-brand-muted">
                    Coordinación directa con Dirección de Obra
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-brand-ink/60 group-hover:translate-x-0.5 transition-transform" />
            </button>

            {/* Technical Advisor */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenAiConsultant();
              }}
              className="w-full group flex items-center justify-between p-3 rounded-lg bg-white hover:bg-brand-paper border border-brand-stone transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-brand-ink text-white flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-brand-ink">
                    Consultor Técnico de Portafolio
                  </div>
                  <div className="text-xs text-brand-muted">
                    Especificaciones, metrajes y memorias de obra
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-brand-ink/60 group-hover:translate-x-0.5 transition-transform" />
            </button>

          </div>

          {/* Trust Footer */}
          <div className="pt-2.5 border-t border-brand-stone flex items-center justify-between text-xs text-brand-muted">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-copper" />
              <a href={PRIVACY_PATH} className="underline underline-offset-2 hover:text-brand-ink">
                Cómo tratamos sus datos
              </a>
            </div>
          </div>

        </div>
      )}

      {/* Floating contact button */}
      <button
        ref={triggerButtonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="bg-[#0a101e] ring-1 ring-white/25 hover:bg-[#1a2b4a] group relative flex size-12 shrink-0 items-center justify-center rounded-full text-white transition-all duration-200 active:scale-95 cursor-pointer"
        aria-label={isOpen ? 'Cerrar atención directa' : 'Abrir atención directa'}
        aria-expanded={isOpen}
        aria-controls="vip-concierge-panel"
        title="Atención Directa GARAM"
      >
        <MessageCircle className="size-5" />
      </button>
    </aside>
    </>
  );
};
