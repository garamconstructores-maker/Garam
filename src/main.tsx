import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import { PROJECTS } from './data/portfolioData';
import { isHomePath, isPrivacyPath, projectIdFromPath } from './data/routes';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { startCurtains } from './utils/curtain';
import { releaseDeferredScenes } from './utils/deferredScenes';

const container = document.getElementById('root')!;
const { pathname } = window.location;
const projectId = projectIdFromPath(pathname);
const page = isPrivacyPath(pathname) ? (
  <PrivacyPage />
) : isHomePath(pathname) || PROJECTS.some((p) => p.id === projectId) ? (
  <App initialProjectId={projectId} />
) : (
  <NotFoundPage />
);
const app = (
  <ErrorBoundary>
    {page}
  </ErrorBoundary>
);

// El build trae el HTML prerenderizado (scripts/prerender.mjs); en desarrollo el contenedor llega vacío.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}

startCurtains();
releaseDeferredScenes();
