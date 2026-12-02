import React, { useState, useRef, useCallback } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

interface PWAInstallButtonProps {
  variant?: 'header' | 'mobile';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const closeGuideModal = useCallback(() => {
    setShowGuideModal(false);
  }, []);

  useAccessibleDialog(showGuideModal, modalRef, closeGuideModal);

  // Only render when the browser offers native PWA installation or on iOS/iPadOS devices, and not yet installed.
  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        aria-label="Instalar aplicación GARAM"
        title="Instalar Portafolio GARAM en tu dispositivo"
        className={
          variant === 'mobile'
            ? 'garam-glass-button garam-glass-button--quiet flex size-10 items-center justify-center rounded-md text-white transition-all cursor-pointer shrink-0'
            : 'flex size-9 items-center justify-center rounded-md text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0'
        }
      >
        <Download className="w-4 h-4 text-brand-copper-light" />
      </button>

      {showGuideModal && (
        <div
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans cursor-pointer"
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-brand-paper border border-brand-stone p-6 sm:p-7 shadow-2xl text-brand-ink space-y-5 cursor-default focus:outline-none"
          >
            <div className="flex items-start justify-between gap-4 border-b border-brand-stone pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-brand-copper">
                  MODO DOSSIER OFFLINE
                </div>
                <h3 id="pwa-install-guide-title" className="font-editorial text-2xl sm:text-3xl font-normal text-brand-ink mt-1">
                  Instalar en iPhone / iPad
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 text-brand-muted hover:text-brand-ink rounded-md transition-colors cursor-pointer"
                aria-label="Cerrar guía de instalación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
              Guarda el portafolio de <strong>GARAM Constructores</strong> en tu pantalla de inicio para consultar las obras a pantalla completa e incluso sin conexión.
            </p>

            <div className="space-y-3 bg-white p-4 rounded-lg border border-brand-stone text-xs text-brand-ink">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-brand-paper text-brand-copper shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <span>
                  Pulsa el botón <strong>Compartir</strong> en la barra de Safari.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-brand-paper text-brand-copper shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <span>
                  Selecciona <strong>Añadir a pantalla de inicio</strong> y confirma.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full rounded-md bg-brand-ink py-2.5 text-xs font-semibold text-white hover:bg-brand-ink/90 transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
