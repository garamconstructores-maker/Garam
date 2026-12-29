import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import { isPrivacyPath, projectIdFromPath } from './data/routes';
import { PrivacyPage } from './pages/PrivacyPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { startCurtains } from './utils/curtain';

const container = document.getElementById('root')!;
const app = (
  <ErrorBoundary>
    {isPrivacyPath(window.location.pathname) ? (
      <PrivacyPage />
    ) : (
      <App initialProjectId={projectIdFromPath(window.location.pathname)} />
    )}
  </ErrorBoundary>
);

// El build trae el HTML prerenderizado (scripts/prerender.mjs); en desarrollo el contenedor llega vacío.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}

startCurtains();
