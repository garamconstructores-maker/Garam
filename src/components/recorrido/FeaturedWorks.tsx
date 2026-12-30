import React, { useEffect, useRef } from 'react';
import { PROJECTS } from '../../data/portfolioData';
import { projectPath } from '../../data/routes';
import { Project } from '../../types/portfolio';
import { isRenderUrl } from '../../utils/mediaKind';
import { responsiveSrcSet } from '../../utils/responsiveImage';
import { clamp, damp, isPlainClick, nearViewport, prefersReducedMotion, segment, smooth, startLoop } from '../../utils/scroll';

interface FeaturedWorksProps {
  onSelectProject: (project: Project) => void;
  paused?: boolean;
}

/** Obras a pantalla completa. Las demás van en la sala (maqueta.ts) y todas en el catálogo. */
const FEATURED: { id: string; image?: string }[] = [
  { id: 'casa-33' },
  { id: 'casa-am', image: '/obras/casa-am/casa-am-obra-02.webp' },
  { id: 'residencias-caroni', image: '/obras/residencias-caroni/rc-02-perspectiva-terrazas.webp' },
  { id: 'casa-blanca-galipan', image: '/obras/casa-blanca-galipan/cbg-02-muros-geotecnicos.webp' },
];

const WORKS = FEATURED.flatMap(({ id, image }) => {
  const project = PROJECTS.find((p) => p.id === id);
  return project ? [{ project, image: image ?? project.heroImage }] : [];
});

/** Cada foto se abre desde el centro sobre la anterior al bajar. */
export const FeaturedWorks: React.FC<FeaturedWorksProps> = ({ onSelectProject, paused = false }) => {
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const values = WORKS.map(() => -1);
    const prepared = WORKS.map(() => false);
    return startLoop((dt) => {
      if (pausedRef.current) return;
      itemRefs.current.forEach((el, i) => {
        // Dos pantallas antes, la foto baja y se descodifica; una antes, se pinta en su capa.
        if (!el || !nearViewport(el, window.innerHeight * 2)) return;
        el.classList.toggle('is-near', nearViewport(el, window.innerHeight));
        if (!prepared[i]) {
          prepared[i] = true;
          const img = el.querySelector('img');
          if (img) {
            img.loading = 'eager';
            img.decode().catch(() => {});
          }
        }
        const target = clamp(1 - el.getBoundingClientRect().top / window.innerHeight);
        const next = values[i] < 0 ? target : damp(values[i], target, dt, 10, reduced);
        if (next === values[i]) return;
        values[i] = next;
        const e = smooth(next);
        const { style } = el;
        style.setProperty('--y', `${(1 - e) * (i ? 34 : 12)}cqh`);
        style.setProperty('--x', `${(1 - e) * (i ? 38 : 8)}cqw`);
        style.setProperty('--r', `${(1 - e) * 18}px`);
        style.setProperty('--z', String(1.25 - 0.25 * e));
        style.setProperty('--o', String(segment(e, 0.7, 1)));
      });
    });
  }, []);

  return (
    <section id="obras" data-tone="dark" aria-label="Obras destacadas" className="rec-works">
      {WORKS.map(({ project, image }, i) => (
        <article key={project.id} ref={(el) => { itemRefs.current[i] = el; }} className="rec-work">
          <div className="rec-stage">
            <a
              href={projectPath(project.id)}
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                onSelectProject(project);
              }}
            >
              <img
                src={image}
                srcSet={responsiveSrcSet(image)}
                sizes="(max-aspect-ratio: 1/1) 180vh, 100vw"
                alt=""
                loading="lazy"
                decoding="async"
                className="rec-cover"
              />
              <div className="rec-caption">
                <h2 className="rec-title rec-title--work">{project.title}</h2>
                <span className="rec-facts">
                  <span>{project.location}</span>
                  <span>{project.area}</span>
                  <span>{isRenderUrl(image) ? `${project.status}. Imagen: render` : project.status}</span>
                  <span className="rec-underline">Ver la obra</span>
                </span>
              </div>
            </a>
          </div>
        </article>
      ))}
    </section>
  );
};
