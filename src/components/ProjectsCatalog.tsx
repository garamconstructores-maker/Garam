import React, { useMemo, useRef, useState } from 'react';
import { Play, Search, X } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import { getZoneLabel } from '../data/projectZones';
import { Project } from '../types/portfolio';
import { ProjectsIndexView } from './ProjectsIndexView';
import { ProjectsShowcaseView } from './ProjectsShowcaseView';
import { ProjectsMapView } from './ProjectsMapView';

interface ProjectsCatalogProps {
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
  onCategoryChange?: (category: string) => void;
}

type CatalogView = 'indice' | 'galeria' | 'mapa';

const VIEWS: { id: CatalogView; label: string }[] = [
  { id: 'galeria', label: 'Galería' },
  { id: 'indice', label: 'Índice' },
  { id: 'mapa', label: 'Mapa' },
];

const CATEGORIES = ['Todos', 'Residencial', 'Comercial', 'Corporativo', 'Salud / Especializada', 'Urbanismo'];

const hasVideo = (p: Project) => p.gallery.some((m) => m.type === 'video');


/**
 * Capítulo 01 · Obras. Portafolio y mapa en un solo capítulo sobre papel: filtros compartidos y tres vistas (Galería fotográfica por defecto, Índice, Mapa).
 */
export const ProjectsCatalog: React.FC<ProjectsCatalogProps> = ({
  onSelectProject,
  onPrefetchProject,
  onCategoryChange,
}) => {
  const [category, setCategory] = useState('Todos');
  const [onlyWithVideo, setOnlyWithVideo] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<CatalogView>('galeria');
  const [mapLoaded, setMapLoaded] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  // Destino de foco estable al limpiar filtros (el botón pulsado desaparece).
  const allCategoryRef = useRef<HTMLButtonElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('es');
    return PROJECTS.filter((p) => {
      if (category !== 'Todos' && p.category !== category) return false;
      if (onlyWithVideo && !hasVideo(p)) return false;
      if (!q) return true;
      return [p.title, p.location, p.slogan, getZoneLabel(p)].some((t) =>
        t.toLocaleLowerCase('es').includes(q)
      );
    });
  }, [category, onlyWithVideo, query]);

  const isFiltered = category !== 'Todos' || onlyWithVideo || query.trim() !== '';
  // Al cambiar los filtros la galería vuelve a su primera página.
  const filterKey = `${category}|${onlyWithVideo}|${query.trim()}`;

  const selectCategory = (cat: string) => {
    setCategory(cat);
    onCategoryChange?.(cat);
  };

  const resetFilters = () => {
    setCategory('Todos');
    setOnlyWithVideo(false);
    setQuery('');
    onCategoryChange?.('Todos');
    allCategoryRef.current?.focus();
  };

  const clearSearch = () => {
    setQuery('');
    searchRef.current?.focus();
  };

  const total = PROJECTS.length;

  return (
    <section id="obras" aria-labelledby="obras-titulo" className="bg-brand-paper pb-20 pt-16 font-sans sm:pb-28 sm:pt-20">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        {/* Cabecera del capítulo */}
        <div className="space-y-5">
            <h2
              id="obras-titulo"
              className="max-w-4xl font-editorial text-4xl font-normal leading-[1.05] tracking-tight text-brand-ink text-balance sm:text-6xl"
            >
              Obras en <em className="italic text-brand-copper">Caracas.</em>
            </h2>
        </div>

        {/* Filtros compartidos por las tres vistas y selector de vista */}
        <div className="flex flex-col gap-4 border-b border-brand-stone pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Filtrar por tipología" className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  ref={cat === 'Todos' ? allCategoryRef : undefined}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectCategory(cat)}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none ${
                    active
                      ? 'border-brand-ink bg-brand-ink text-brand-paper'
                      : 'border-brand-stone text-brand-muted hover:border-brand-ink/40 hover:text-brand-ink'
                  }`}
                >
                  <span>{cat}</span>
                </button>
              );
            })}
            <span aria-hidden="true" className="mx-1 h-5 w-px bg-brand-stone" />
            <button
              type="button"
              aria-pressed={onlyWithVideo}
              onClick={() => setOnlyWithVideo((v) => !v)}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none ${
                onlyWithVideo
                  ? 'border-brand-copper bg-brand-copper text-brand-paper'
                  : 'border-brand-copper/50 text-brand-copper hover:border-brand-copper'
              }`}
            >
              <Play aria-hidden="true" className="size-3 fill-current" />
              <span>Con video</span>
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-brand-muted"
              />
              <input
                ref={searchRef}
                type="search"
                aria-label="Buscar obras por nombre o ubicación"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar obra o ubicación"
                className="min-h-10 w-full rounded-[2px] border border-brand-muted bg-brand-surface py-2 pl-9 pr-9 text-sm text-brand-ink placeholder:text-brand-muted focus:border-brand-ink focus:ring-1 focus:ring-brand-ink [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center text-brand-muted hover:text-brand-ink"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Vista del catálogo"
              className="inline-flex shrink-0 self-start rounded-[2px] border border-brand-stone sm:self-auto"
            >
              {VIEWS.map((v, i) => {
                const active = view === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setView(v.id)}
                    className={`inline-flex min-h-10 cursor-pointer items-center px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors duration-150 motion-reduce:transition-none ${
                      i > 0 ? 'border-l border-brand-stone' : ''
                    } ${active ? 'bg-brand-ink text-brand-paper' : 'text-brand-muted hover:text-brand-ink'}`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Resultado de los filtros: solo cuando hay un filtro activo */}
        {isFiltered && (
        <div className="-mt-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1">
          <p aria-live="polite" className="font-mono text-xs uppercase tracking-[0.18em] tabular-nums text-brand-muted">
            Mostrando {filtered.length} de {total}
          </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-8 cursor-pointer items-center text-xs font-semibold text-brand-copper underline-offset-4 hover:underline"
            >
              Limpiar filtros
            </button>
        </div>
        )}

        {filtered.length === 0 ? (
          <div className="space-y-4 border-y border-brand-stone py-12 text-center">
            <p className="text-sm text-brand-muted">No hay obras con ese criterio.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-full border border-brand-copper px-4 text-xs font-semibold text-brand-copper transition-colors hover:bg-brand-copper hover:text-brand-paper motion-reduce:transition-none"
            >
              Ver todas las obras
            </button>
          </div>
        ) : view === 'indice' ? (
          <ProjectsIndexView
            projects={filtered}
            onSelectProject={onSelectProject}
            onPrefetchProject={onPrefetchProject}
          />
        ) : view === 'galeria' ? (
          <ProjectsShowcaseView
            key={filterKey}
            projects={filtered}
            onSelectProject={onSelectProject}
            onPrefetchProject={onPrefetchProject}
          />
        ) : (
          <ProjectsMapView
            projects={filtered}
            onSelectProject={onSelectProject}
            onPrefetchProject={onPrefetchProject}
            mapLoaded={mapLoaded}
            onLoadMap={() => setMapLoaded(true)}
          />
        )}
      </div>
    </section>
  );
};
