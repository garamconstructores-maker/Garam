import React from 'react';
import { GaramLogo } from '../components/GaramLogo';
import { PROJECTS } from '../data/portfolioData';
import { projectPath } from '../data/routes';
import { responsiveSrcSet } from '../utils/responsiveImage';

const PHOTO = '/obras/casa-blanca-galipan/cbg-01-panoramica-terrazas.webp';

/** Página de error 404 (404.html): lleva a la portada o directamente a una obra. */
export const NotFoundPage: React.FC = () => (
  <div className="rec-lost relative isolate flex min-h-svh flex-col font-sans">
    <img
      src={PHOTO}
      srcSet={responsiveSrcSet(PHOTO)}
      sizes="100vw"
      alt=""
      decoding="async"
      className="absolute inset-0 -z-20 size-full object-cover"
    />
    <div aria-hidden="true" className="rec-lost-veil absolute inset-0 -z-10" />

    <header className="px-5 py-6 sm:px-10">
      <a href="/" aria-label="GARAM Constructores, inicio" className="inline-flex min-h-11 items-center">
        <GaramLogo variant="light" size="md" />
      </a>
    </header>

    <main className="mt-auto max-w-4xl px-5 pb-10 sm:px-10 sm:pb-14">
      <h1 className="rec-title rec-title--hero">Aquí no hay nada construido</h1>
      <p className="rec-lead">Esta dirección no existe o cambió. Vuelva a la portada o elija una obra.</p>
      <a href="/" className="rec-cta rec-cta--large mt-7">
        Ir a la portada
      </a>
      <nav aria-label="Obras" className="mt-9">
        <ul className="flex flex-wrap gap-x-6">
          {PROJECTS.map((p) => (
            <li key={p.id}>
              <a
                href={projectPath(p.id)}
                className="inline-flex min-h-11 items-center text-[15px] underline decoration-white/40 underline-offset-4 hover:decoration-brand-copper"
              >
                {p.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  </div>
);
