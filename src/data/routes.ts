// Rutas públicas de las páginas de obra: cada ficha tiene su URL, /proyectos/<id>/.
export const projectPath = (id: string) => `/proyectos/${id}/`;

export const PRIVACY_PATH = '/privacidad/';
export const isPrivacyPath = (pathname: string) => pathname.replace(/\/?$/, '/') === PRIVACY_PATH;

export const projectIdFromPath = (pathname: string): string | null =>
  pathname.match(/^\/proyectos\/([a-z0-9-]+)\/?$/)?.[1] ?? null;
