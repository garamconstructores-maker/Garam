import React, { Suspense, lazy, useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { HomepageHero } from './components/HomepageHero';
import { CorporateProfile } from './components/CorporateProfile';
import { ServicesSection } from './components/ServicesSection';
import { ProjectsCatalog } from './components/ProjectsCatalog';
import { TerritoryMapSection } from './components/TerritoryMapSection';
import { Footer } from './components/Footer';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { useTheme } from './hooks/useTheme';
import { PROJECTS } from './data/portfolioData';
import { projectIdFromPath, projectPath } from './data/routes';
import { HOME_TITLE, projectPageMeta } from './data/seo';
import { Project } from './types/portfolio';
import { preloadFeaturedProjects } from './utils/imagePreload';
import { cacheVisitedProject } from './utils/offlineImageCache';
import { slugify, track } from './utils/track';

const LazyInquiryModal = lazy(() =>
  import('./components/InquiryModal').then((module) => ({
    default: module.InquiryModal,
  }))
);
const LazyAiConsultantDrawer = lazy(() =>
  import('./components/AiConsultantDrawer').then((module) => ({
    default: module.AiConsultantDrawer,
  }))
);
const LazyVipConciergeWidget = lazy(() =>
  import('./components/VipConciergeWidget').then((module) => ({
    default: module.VipConciergeWidget,
  }))
);
const LazyOfflineIndicator = lazy(() =>
  import('./components/OfflineIndicator').then((module) => ({
    default: module.OfflineIndicator,
  }))
);

const findProject = (id: string | null | undefined) => PROJECTS.find((p) => p.id === id) ?? null;

function findProjectFromUrl(): Project | null {
  if (typeof window === 'undefined') return null;
  const fromPath = projectIdFromPath(window.location.pathname);
  if (fromPath) return findProject(fromPath);
  const obraParam = new URLSearchParams(window.location.search).get('obra');
  if (!obraParam) return null;
  return findProject(obraParam);
}

interface AppProps {
  /** Obra abierta al cargar: viene de la URL /proyectos/<id>/ (y del prerenderizado). */
  initialProjectId?: string | null;
}

export default function App({ initialProjectId = null }: AppProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(
    () => findProject(initialProjectId) ?? findProjectFromUrl()
  );
  const [isInquiryOpen, setIsInquiryOpen] = useState<boolean>(false);
  const [inquiryOrigin, setInquiryOrigin] = useState<string>('sitio');
  const [selectedServiceForInquiry, setSelectedServiceForInquiry] = useState<string | undefined>(undefined);
  const [isAiConsultantOpen, setIsAiConsultantOpen] = useState<boolean>(false);
  const { isDark, toggleTheme } = useTheme();

  const syncProjectToUrl = useCallback((project: Project | null, mode: 'push' | 'replace' = 'push') => {
    if (typeof window === 'undefined') return;
    const target = project ? projectPath(project.id) : '/';
    const onProjectPage = projectIdFromPath(window.location.pathname) !== null;
    const hasObraQuery = new URLSearchParams(window.location.search).has('obra');

    if ((project || onProjectPage || hasObraQuery) && window.location.pathname !== target) {
      window.history[mode === 'replace' ? 'replaceState' : 'pushState'](
        { obraId: project?.id ?? null },
        '',
        target
      );
    }
    document.title = project ? projectPageMeta(project).title : HOME_TITLE;
  }, []);

  const handleOpenProject = useCallback(
    (project: Project) => {
      const wasOpen = Boolean(selectedProject);
      setIsInquiryOpen(false);
      setIsAiConsultantOpen(false);
      setSelectedProject(project);
      syncProjectToUrl(project, wasOpen ? 'replace' : 'push');
    },
    [selectedProject, syncProjectToUrl]
  );

  const handleCloseProject = useCallback(() => {
    setSelectedProject(null);
    syncProjectToUrl(null, 'push');
  }, [syncProjectToUrl]);

  // Master Dismiss All function to close all open modals/drawers
  const dismissAllModals = useCallback(() => {
    setSelectedProject(null);
    syncProjectToUrl(null, 'replace');
    setIsInquiryOpen(false);
    setIsAiConsultantOpen(false);
  }, [syncProjectToUrl]);

  // Preload primary featured images for the first three catalog projects
  useEffect(() => {
    void preloadFeaturedProjects(PROJECTS, 3);
  }, []);

  // Persist visited project metadata & photography into IndexedDB for offline reading
  useEffect(() => {
    if (!selectedProject) return;
    track('ficha_abierta', `ficha:${selectedProject.id}`);
    void cacheVisitedProject(selectedProject);
  }, [selectedProject]);

  // Sync browser back/forward navigation with /proyectos/<id>/ or ?obra=<id>
  useEffect(() => {
    const handlePopState = () => {
      setSelectedProject(findProjectFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Lock body scroll when any modal/drawer is open
  const hasAnyModalOpen = Boolean(selectedProject || isInquiryOpen || isAiConsultantOpen);

  useEffect(() => {
    if (hasAnyModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [hasAnyModalOpen]);

  const openInquiry = useCallback(
    (origin: string, service?: string) => {
      dismissAllModals();
      setInquiryOrigin(origin);
      setSelectedServiceForInquiry(service);
      setIsInquiryOpen(true);
    },
    [dismissAllModals]
  );

  const handleSelectServiceForInquiry = (serviceTitle: string) => {
    openInquiry(`servicio:${slugify(serviceTitle)}`, serviceTitle);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-brand-paper text-brand-ink flex flex-col font-sans selection:bg-brand-copper selection:text-white transition-colors duration-300">
      {/* Offline Banner Notification */}
      <Suspense fallback={null}>
        <LazyOfflineIndicator onSelectProject={handleOpenProject} />
      </Suspense>

      {/* Skip Navigation Link for Keyboard & Screen Reader Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-brand-navy focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:tracking-wide focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-copper-light"
      >
        Saltar al contenido principal
      </a>

      {/* Top Viewport Scroll Progress Bar */}
      <ScrollProgressBar />

      {/* Top Header Navigation */}
      <Header
        onOpenInquiry={() => openInquiry('header')}
        onToggleAiConsultant={() => {
          setIsAiConsultantOpen((prev) => !prev);
        }}
        onDismissAll={dismissAllModals}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Hero Section */}
        <HomepageHero
          onOpenPresentation={() => {
            const obrasEl = document.getElementById('obras');
            obrasEl?.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenInquiry={() => openInquiry('hero')}
          isPageHeading={!selectedProject}
        />

        {/* Projects Catalog Section (Dual View: Cuadrícula + Índice) */}
        <ProjectsCatalog onSelectProject={handleOpenProject} />

        {/* Interactive Territorial Presence Map (Caracas & Galipán) */}
        <TerritoryMapSection onSelectProject={handleOpenProject} />

        {/* Services Section (Compact Editorial Index) */}
        <ServicesSection onSelectServiceForInquiry={handleSelectServiceForInquiry} />

        {/* Corporate Profile & Approach (Concise Synthesis) */}
        <CorporateProfile />
      </main>

      {/* Footer */}
      <Footer onOpenInquiry={() => openInquiry('footer')} />

      {/* Project Detail Dossier Modal (eager for SSR /proyectos/<id>/ prerendering) */}
      {selectedProject && (
        <ProjectDetailModal
          project={selectedProject}
          onSelectProject={handleOpenProject}
          onRequestSimilar={(project) => openInquiry(`ficha:${project.id}`, project.category)}
          onClose={handleCloseProject}
        />
      )}

      {/* Estimate Inquiry Request Modal */}
      {isInquiryOpen && (
        <Suspense fallback={null}>
          <LazyInquiryModal
            isOpen={isInquiryOpen}
            onClose={() => setIsInquiryOpen(false)}
            preselectedService={selectedServiceForInquiry}
            origin={inquiryOrigin}
          />
        </Suspense>
      )}

      {/* AI Architectural Advisor Drawer */}
      {isAiConsultantOpen && (
        <Suspense fallback={null}>
          <LazyAiConsultantDrawer
            isOpen={isAiConsultantOpen}
            onClose={() => setIsAiConsultantOpen(false)}
            onOpenInquiry={() => openInquiry('asesor')}
          />
        </Suspense>
      )}

      {/* Floating VIP Concierge & WhatsApp Lead Capture Widget */}
      <Suspense fallback={null}>
        <LazyVipConciergeWidget
          onOpenInquiry={() => openInquiry('concierge')}
          onOpenAiConsultant={() => {
            setIsAiConsultantOpen(true);
          }}
        />
      </Suspense>
    </div>
  );
}
