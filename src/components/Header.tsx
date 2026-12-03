import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Compass, MessageSquarePlus, Menu, X, ArrowUpRight, Sun, Moon } from 'lucide-react';
import { GaramLogo } from './GaramLogo';

const LazyPWAInstallButton = lazy(() =>
  import('./PWAInstallButton').then((module) => ({ default: module.PWAInstallButton }))
);

interface HeaderProps {
  onOpenInquiry: () => void;
  onToggleAiConsultant: () => void;
  onDismissAll?: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenInquiry,
  onToggleAiConsultant,
  onDismissAll,
  isDark = false,
  onToggleTheme,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  // Mientras el encabezado está sobre la imagen del hero (#inicio) se ve transparente.
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.getElementById('inicio');
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      setOverHero(Boolean(hero) && hero!.getBoundingClientRect().bottom > headerHeight);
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

  return (
    <header ref={headerRef} className={`garam-glass-header ${overHero && !mobileMenuOpen ? 'garam-glass-header--clear' : ''} sticky top-0 z-40 text-white transition-all duration-300 print:hidden`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        
        {/* Zone 1: Vector Brand Mark */}
        <a
          href="#inicio"
          onClick={handleNavClick}
          className="flex min-w-0 shrink items-center gap-3 rounded-md p-1 whitespace-nowrap transition-transform hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-brand-copper-light/60"
          aria-label="GARAM CONSTRUCTORES Inicio"
        >
          <GaramLogo
            variant="white"
            size="lg"
            showSubtitles={true}
            className="garam-header-logo [&_svg]:w-[126px] sm:[&_svg]:w-[148px] lg:[&_svg]:w-[154px] xl:[&_svg]:w-[177px]"
          />
        </a>

        {/* Zone 2: Primary navigation */}
        <nav aria-label="Navegación principal" className="hidden items-center gap-5 xl:gap-7 text-[13px] font-medium tracking-wide text-white/85 lg:flex">
          <a
            href="#obras"
            onClick={handleNavClick}
            className="hover:text-brand-copper-light transition-colors py-2 whitespace-nowrap shrink-0"
          >
            Obras
          </a>
          <a
            href="#servicios"
            onClick={handleNavClick}
            className="hover:text-brand-copper-light transition-colors py-2 whitespace-nowrap shrink-0"
          >
            Servicios
          </a>
          <a
            href="#nosotros"
            onClick={handleNavClick}
            className="hover:text-brand-copper-light transition-colors py-2 whitespace-nowrap shrink-0"
          >
            Nosotros
          </a>
          <a
            href="#contacto"
            onClick={handleNavClick}
            className="hover:text-brand-copper-light transition-colors py-2 whitespace-nowrap shrink-0"
          >
            Contacto
          </a>
        </nav>

        {/* Zone 3: Desktop Action Controls (Icon-only secondary tools + Single primary CTA) */}
        <div className="hidden shrink-0 items-center gap-1.5 xl:gap-2 lg:flex">
          <Suspense fallback={null}>
            <LazyPWAInstallButton variant="header" />
          </Suspense>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo Claro Editorial' : 'Modo Oscuro Grafito y Cobre'}
              className="flex size-9 items-center justify-center rounded-md text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-brand-copper-light" />
              ) : (
                <Moon className="w-4 h-4 text-brand-copper-light" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAiConsultant}
            aria-label="Asesor Técnico GARAM"
            title="Asesor Técnico de Proyectos GARAM"
            className="flex size-9 items-center justify-center rounded-md text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Compass className="w-4 h-4 text-brand-copper-light" />
          </button>

          <button
            type="button"
            onClick={onOpenInquiry}
            className="garam-glass-button garam-glass-button--primary ml-1.5 flex h-10 items-center gap-2 rounded-md px-4 xl:px-5 text-xs font-semibold tracking-wide text-white transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Consulta de Factibilidad</span>
          </button>
        </div>

        {/* Mobile Top Bar: Icon-only controls for Install App, Theme, Technical Advisor & Menu */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <Suspense fallback={null}>
            <LazyPWAInstallButton variant="mobile" />
          </Suspense>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo Claro' : 'Modo Oscuro'}
              className="garam-glass-button garam-glass-button--quiet flex size-10 items-center justify-center rounded-md text-white transition-all cursor-pointer shrink-0"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-brand-copper-light" />
              ) : (
                <Moon className="w-4 h-4 text-brand-copper-light" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onToggleAiConsultant();
            }}
            aria-label="Asesor Técnico GARAM"
            title="Asesor Técnico GARAM"
            className="garam-glass-button garam-glass-button--quiet flex size-10 items-center justify-center rounded-md text-white transition-all cursor-pointer shrink-0"
          >
            <Compass className="w-4 h-4 text-brand-copper-light" />
          </button>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="garam-glass-button garam-glass-button--quiet flex size-10 items-center justify-center rounded-md text-white transition-all lg:hidden cursor-pointer shrink-0"
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div id="mobile-navigation" className="garam-glass-mobile-menu animate-fade-in px-4 py-5 font-sans sm:px-6 lg:hidden">
          <nav aria-label="Navegación móvil" className="flex flex-col gap-3 text-sm font-semibold text-brand-ink">
            <a
              href="#obras"
              onClick={handleNavClick}
              className="py-1 flex items-center justify-between hover:text-brand-copper border-b border-brand-stone/70 pb-2"
            >
              <span>Obras Emblemáticas</span>
              <ArrowUpRight className="w-4 h-4 text-brand-muted" />
            </a>
            <a
              href="#servicios"
              onClick={handleNavClick}
              className="py-1 flex items-center justify-between hover:text-brand-copper border-b border-brand-stone/70 pb-2"
            >
              <span>Disciplinas y Servicios</span>
              <ArrowUpRight className="w-4 h-4 text-brand-muted" />
            </a>
            <a
              href="#nosotros"
              onClick={handleNavClick}
              className="py-1 flex items-center justify-between hover:text-brand-copper border-b border-brand-stone/70 pb-2"
            >
              <span>Perfil & Enfoque</span>
              <ArrowUpRight className="w-4 h-4 text-brand-muted" />
            </a>
            <a
              href="#contacto"
              onClick={handleNavClick}
              className="flex items-center justify-between py-2 hover:text-brand-copper"
            >
              <span>Contacto Directo</span>
              <ArrowUpRight className="w-4 h-4 text-brand-muted" />
            </a>
          </nav>

          {/* Single Primary CTA in Mobile Menu */}
          <div className="pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInquiry();
              }}
              className="garam-glass-button garam-glass-button--primary flex h-11 w-full items-center justify-center gap-2 rounded-md text-xs font-semibold tracking-wide text-white cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>Reunión Técnica de Factibilidad</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
