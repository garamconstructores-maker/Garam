// Renderiza la página en el build para que el HTML inicial ya traiga el contenido,
// y expone los datos que scripts/prerender.mjs valida y convierte en archivos de SEO.
import { renderToString } from 'react-dom/server';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PrivacyPage } from './pages/PrivacyPage';
import { PROJECTS, SERVICES } from './data/portfolioData';
import { mediaPaths, validateContent } from './data/schema';

export { buildHeadTags, buildJsonLd, buildLlmsTxt, buildRobotsTxt, buildSitemap, privacyPage, projectPages } from './data/seo';

/** HTML de la portada o, con projectId, de la página de esa obra (ficha abierta). */
export function render(projectId?: string): string {
  return renderToString(
    <ErrorBoundary>
      <App initialProjectId={projectId} />
    </ErrorBoundary>
  );
}

/** HTML de la política de privacidad (/privacidad/). */
export const renderPrivacy = (): string =>
  renderToString(
    <ErrorBoundary>
      <PrivacyPage />
    </ErrorBoundary>
  );

export const contentErrors = (): string[] => validateContent(PROJECTS, SERVICES);
export const contentMedia = () => mediaPaths(PROJECTS);
/** Dominio de medios (R2) de donde salen los videos en producción; vacío si se sirven desde public/. */
export { MEDIA_BASE_URL as mediaBaseUrl } from './config';
