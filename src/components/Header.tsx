import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { GaramLogo } from './GaramLogo';

const LazyPWAInstallButton = lazy(() =>
  import('./PWAInstallButton').then((module) => ({ default: module.PWAInstallButton }))
);

interface HeaderProps {
  onOpenInquiry: () => void;
  onDismissAll?: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

type ChapterKey = 'obras' | 'servicios' | 'contacto';

const CHAPTERS: ReadonlyArray<{ key: ChapterKey; label: string }> = [
  { key: 'obras', label: 'Obras' },
  { key: 'servicios', label: 'Servicios' },
  { key: 'contacto', label: 'Contacto' },
];

/** Secciones en el orden de la página y el enlace del menú que les corresponde. */
const SECTION_CHAPTERS: ReadonlyArray<readonly [string, ChapterKey | null]> = [
  ['obras', 'obras'],
  ['proceso', null],
  ['sala', 'obras'],
  ['servicios', 'servicios'],
  ['cierre', 'contacto'],
];

const CTA_LABEL = 'Solicitar estudio';

/**
 * Encabezado fijo. Cada sección declara con data-tone lo que hay detrás: "dark" y "light" van sin
 * fondo sobre foto o maqueta; "brand" y "night" son barras sólidas donde pasa texto por debajo.
 * "bays" es transparente en escritorio y sólida en móvil.
 */
export const Header: React.FC<HeaderProps> = ({ onOpenInquiry, onDismissAll, isDark = false, onToggleTheme }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tone, setTone] = useState('dark');
  const [chapter, setChapter] = useState<ChapterKey | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  // El botón de instalar es lazy: solo se monta tras hidratar (renderToString no resuelve lazy, error #419).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = (headerRef.current?.offsetHeight ?? 72) / 2;
      for (const el of document.querySelectorAll<HTMLElement>('[data-tone]')) {
        if (el === headerRef.current) continue;
        const { top, bottom } = el.getBoundingClientRect();
        if (top <= line && bottom > line) setTone(el.dataset.tone ?? 'dark');
      }
      const probe = window.innerHeight * 0.4;
      let current: ChapterKey | null = null;
      for (const [id, key] of SECTION_CHAPTERS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= probe) current = key;
      }
      setChapter(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // La maqueta pasa de noche a día con retraso respecto al desplazamiento.
    window.addEventListener('garam:tone', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('garam:tone', schedule);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    document.body.style.overflow = 'hidden';
    const close = () => setMenuOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close();
      menuButtonRef.current?.focus();
    };
    const wide = window.matchMedia('(min-width: 1024px)');
    window.addEventListener('keydown', onKeyDown);
    wide.addEventListener('change', close);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
      wide.removeEventListener('change', close);
    };
  }, [menuOpen]);

  const handleNavClick = () => {
    setMenuOpen(false);
    // El menú bloquea el desplazamiento: se libera antes de que el navegador salte al ancla.
    if (menuOpen) document.body.style.overflow = '';
    onDismissAll?.();
  };

  const themeLabel = mounted && isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <header ref={headerRef} data-tone={menuOpen ? 'night' : tone} className="rec-header font-sans print:hidden">
      <div className="rec-header-bar">
        <a href="#inicio" onClick={handleNavClick} aria-label="GARAM Constructores, inicio" className="rec-header-logo flex min-h-11 shrink-0 items-center">
          <GaramLogo variant="current" size="lg" className="[&_svg]:w-[120px]! sm:[&_svg]:w-[150px]!" />
        </a>

        <nav aria-label="Principal" className="ml-auto hidden items-center lg:flex">
          {CHAPTERS.map(({ key, label }) => (
            <a key={key} href={`#${key}`} onClick={handleNavClick} aria-current={chapter === key ? 'location' : undefined} className="rec-nav-link">
              {label}
            </a>
          ))}
        </nav>

        <span className="rec-header-pwa hidden lg:contents">
          {mounted && (
            <Suspense fallback={null}>
              <LazyPWAInstallButton variant="header" />
            </Suspense>
          )}
        </span>

        <button type="button" onClick={() => { setMenuOpen(false); onOpenInquiry(); }} className="rec-cta ml-auto text-[15px] max-[359px]:hidden max-lg:px-4 lg:ml-0">
          {CTA_LABEL}
        </button>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="menu-movil"
          className="rec-icon-button -mr-2 cursor-pointer lg:hidden"
        >
          {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <div id="menu-movil" className="rec-menu lg:hidden">
          <nav aria-label="Menú">
            {CHAPTERS.map(({ key, label }) => (
              <a key={key} href={`#${key}`} onClick={handleNavClick} aria-current={chapter === key ? 'location' : undefined}>
                {label}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex items-center justify-between gap-4 pt-10">
            {onToggleTheme && (
              <button type="button" onClick={onToggleTheme} className="min-h-11 cursor-pointer underline decoration-white/50 underline-offset-4">
                {themeLabel}
              </button>
            )}
            <span className="rec-header-pwa contents">
              <Suspense fallback={null}>
                <LazyPWAInstallButton variant="mobile" />
              </Suspense>
            </span>
          </div>
        </div>
      )}
    </header>
  );
};
