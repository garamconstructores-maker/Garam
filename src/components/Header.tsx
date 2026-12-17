import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Menu, X, ArrowUpRight, Sun, Moon } from 'lucide-react';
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

// Capítulos de la edición: folio del encabezado y enlace de navegación.
const CHAPTERS: ReadonlyArray<{ key: ChapterKey; label: string; folio: string }> = [
  { key: 'obras', label: 'Obras', folio: '01 · Obras' },
  { key: 'servicios', label: 'Servicios', folio: '02 · Servicios' },
  { key: 'contacto', label: 'Contacto', folio: '03 · Contacto' },
];

// Secciones observadas → capítulo. El antes/después pertenece a Obras.
const SECTION_CHAPTERS: ReadonlyArray<readonly [string, ChapterKey]> = [
  ['obras', 'obras'],
  ['antes-despues', 'obras'],
  ['servicios', 'servicios'],
  ['contacto', 'contacto'],
];

const CTA_LABEL = 'Solicitar estudio de factibilidad';

export const Header: React.FC<HeaderProps> = ({
  onOpenInquiry,
  onDismissAll,
  isDark = false,
  onToggleTheme,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  // Mismo valor inicial en servidor y cliente; se corrige en useEffect.
  const [overHero, setOverHero] = useState(true);
  const [chapter, setChapter] = useState<ChapterKey | null>(null);
  // Los botones de instalar son lazy: renderToString no resuelve lazy (error #419 al hidratar).
  // Solo se montan en el cliente, tras hidratar, para que el HTML del servidor coincida.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.getElementById('inicio');
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      // Margen de 32 px: al saltar a #obras (scroll-padding-top 5.5rem) el hero aún asoma
      // unos píxeles bajo el header y no debe quedar en modo vidrio sobre el papel.
      setOverHero(Boolean(hero) && hero!.getBoundingClientRect().bottom > headerHeight + 32);

      // Capítulo actual: la sección más baja cuyo borde superior ya cruzó la línea de lectura.
      const probe = headerHeight + window.innerHeight * 0.3;
      let current: ChapterKey | null = null;
      let currentTop = -Infinity;
      let last: ChapterKey | null = null;
      let lastTop = -Infinity;
      for (const [id, key] of SECTION_CHAPTERS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top > lastTop) {
          lastTop = top;
          last = key;
        }
        if (top <= probe && top > currentTop) {
          currentTop = top;
          current = key;
        }
      }
      // Al final de la página, el último capítulo (el pie es corto y quizá no cruce la línea).
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom && last) current = last;
      setChapter(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        requestAnimationFrame(() => {
          menuButtonRef.current?.focus();
        });
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const handleNavClick = () => {
    setMobileMenuOpen(false);
    onDismissAll?.();
  };

  // Vidrio solo sobre el hero; con el menú abierto o fuera del hero, barra sólida de papel.
  const clear = overHero && !mobileMenuOpen;
  // El texto sigue al capítulo (también bajo el hero) para que no se vacíe mientras se desvanece.
  const folio = chapter ? CHAPTERS.find((item) => item.key === chapter)?.folio ?? '' : '';
  const showFolio = !overHero && Boolean(folio);
  // Hasta montar se pinta como en el servidor (claro); luego el tema guardado. Evita el #418.
  const dark = mounted && isDark;
  const themeLabel = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <header
      ref={headerRef}
      className={`garam-glass-header ${clear ? 'garam-glass-header--clear' : ''} sticky top-0 z-40 transition-colors duration-300 motion-reduce:transition-none print:hidden`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">

        {/* Zona 1: marca y folio del capítulo */}
        <div className="flex min-w-0 shrink items-center gap-3">
          <a
            href="#inicio"
            onClick={handleNavClick}
            className="flex min-w-0 shrink items-center rounded-[2px] p-1 whitespace-nowrap"
            aria-label="GARAM CONSTRUCTORES Inicio"
          >
            {/* 'dark' usa var(--brand-ink): tinta en claro y crema en oscuro. */}
            <GaramLogo
              variant={clear ? 'white' : 'dark'}
              size="lg"
              showSubtitles={true}
              // '!' gana al ancho en línea que fija GaramLogo.
              className="garam-header-logo [&_svg]:w-[126px]! sm:[&_svg]:w-[148px]! lg:[&_svg]:w-[140px]! xl:[&_svg]:w-[177px]!"
            />
          </a>

          {/* Folio siempre presente desde xl con ancho fijo ('04 · Contacto'): solo cambia la
              opacidad, así la navegación no se desplaza. En lg no cabe junto al CTA. */}
          <span
            aria-hidden="true"
            className={`hidden shrink-0 items-center gap-3 transition-[opacity,visibility] duration-300 motion-reduce:transition-none xl:flex ${
              showFolio ? 'visible opacity-100' : 'invisible opacity-0'
            }`}
          >
            <span className="h-6 w-px bg-brand-stone" />
            <span className="min-w-[8.75rem] font-mono text-xs uppercase tracking-[0.18em] whitespace-nowrap text-brand-muted">
              {folio}
            </span>
          </span>
        </div>

        {/* Zona 2: navegación principal */}
        <nav aria-label="Navegación principal" className="hidden items-center gap-4 text-[13px] font-medium tracking-wide lg:flex xl:gap-7">
          {CHAPTERS.map((item) => (
            <a
              key={item.key}
              href={`#${item.key}`}
              onClick={handleNavClick}
              aria-current={chapter === item.key ? 'location' : undefined}
              className="garam-header-nav-link shrink-0 py-2 whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zona 3: herramientas y la única acción principal (escritorio) */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <span className="garam-header-pwa contents">
            {mounted && (
              <Suspense fallback={null}>
                <LazyPWAInstallButton variant="header" />
              </Suspense>
            )}
          </span>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="garam-header-icon-button flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[2px] transition-colors motion-reduce:transition-none"
            >
              {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenInquiry}
            className="garam-glass-button garam-glass-button--primary ml-1.5 flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[2px] px-4 text-xs font-semibold tracking-wide whitespace-nowrap xl:px-5"
          >
            <MessageSquarePlus className="hidden h-3.5 w-3.5 xl:block" aria-hidden="true" />
            <span>{CTA_LABEL}</span>
          </button>
        </div>

        {/* Barra móvil: instalar, tema y menú */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <span className="garam-header-pwa contents">
            {mounted && (
              <Suspense fallback={null}>
                <LazyPWAInstallButton variant="mobile" />
              </Suspense>
            )}
          </span>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="garam-glass-button garam-glass-button--quiet garam-header-icon-button flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[2px]"
            >
              {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="garam-glass-button garam-glass-button--quiet flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[2px] lg:hidden"
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

      </div>

      {/* Menú móvil */}
      {mobileMenuOpen && (
        <div id="mobile-navigation" className="garam-glass-mobile-menu animate-fade-in px-4 py-5 font-sans motion-reduce:animate-none sm:px-6 lg:hidden">
          <nav aria-label="Navegación móvil" className="flex flex-col text-sm font-semibold text-brand-ink">
            {CHAPTERS.map((item, index) => (
              <a
                key={item.key}
                href={`#${item.key}`}
                onClick={handleNavClick}
                aria-current={chapter === item.key ? 'location' : undefined}
                className={`garam-header-menu-link flex min-h-11 items-center justify-between py-2 ${
                  index < CHAPTERS.length - 1 ? 'border-b border-brand-stone' : ''
                }`}
              >
                <span>{item.label}</span>
                <ArrowUpRight className="h-4 w-4 text-brand-muted" aria-hidden="true" />
              </a>
            ))}
          </nav>

          {/* Única acción principal en el menú móvil */}
          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInquiry();
              }}
              className="garam-glass-button garam-glass-button--primary flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[2px] text-xs font-semibold tracking-wide"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>{CTA_LABEL}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
