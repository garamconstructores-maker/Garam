import { PROJECTS } from '../data/portfolioData';
import { Project, ProjectMedia } from '../types/portfolio';

/**
 * Una imagen es render si así está clasificada, si pertenece a la etapa de diseño o si la obra
 * aún no ha empezado: sus interiores figuran como 'interior', pero no existen todavía.
 */
export const isRenderMedia = (project: Project, media: ProjectMedia) =>
  !media.videoUrl &&
  (media.type === 'render' || Boolean(media.stage?.startsWith('Diseño')) || project.status === 'Por ejecutar');

const RENDER_URLS = new Set(
  PROJECTS.flatMap((p) => [
    ...(p.status === 'Por ejecutar' ? [p.heroImage] : []),
    ...p.gallery.filter((m) => isRenderMedia(p, m)).map((m) => m.url),
  ])
);

/** Para fotos sueltas (portadas de obra, servicios): se busca en las galerías del portafolio. */
export const isRenderUrl = (url: string) => RENDER_URLS.has(url);
