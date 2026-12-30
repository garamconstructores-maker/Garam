import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MapPin, Play } from 'lucide-react';
import { Project } from '../types/portfolio';
import { getZoneLabel, groupProjectsByZone, mapEmbedUrl } from '../data/projectZones';

export interface ProjectsMapViewProps {
  /** Obras ya filtradas por el catálogo. */
  projects: Project[];
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
  /** El mapa de Google solo se pide tras pulsar el botón; el catálogo guarda esa decisión. */
  mapLoaded: boolean;
  onLoadMap: () => void;
}

const hasVideo = (p: Project) => p.gallery.some((m) => m.type === 'video');

/**
 * Vista Mapa: obras agrupadas por zona y un mapa de Google que se carga a petición.
 * Antes de cargarlo no hay iframe ni fotos, solo texto.
 */
export const ProjectsMapView: React.FC<ProjectsMapViewProps> = ({
  projects,
  onSelectProject,
  onPrefetchProject,
  mapLoaded,
  onLoadMap,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Solo se mueve el foco al mapa si el usuario pidió cargarlo desde esta vista.
  const focusOnLoad = useRef(false);

  useEffect(() => {
    if (mapLoaded && focusOnLoad.current) {
      focusOnLoad.current = false;
      frameRef.current?.focus();
    }
  }, [mapLoaded]);

  const groups = groupProjectsByZone(projects);
  // Preseleccionada: la primera de la lista agrupada por zonas.
  const selected = projects.find((p) => p.id === selectedId) ?? groups[0]?.projects[0] ?? null;

  if (!selected) return null;

  const handleLoadMap = () => {
    focusOnLoad.current = true;
    onLoadMap();
  };

  return (
    <div className="grid items-start gap-10 lg:grid-cols-12">
      {/* Obras por zona */}
      <div className="space-y-8 lg:col-span-5">
        {groups.map((g) => (
          <div key={g.zone}>
            <h3
              className="flex items-baseline justify-between gap-4 border-b border-brand-ink/80 pb-2 font-mono text-xs uppercase tracking-[0.18em] text-brand-copper dark:border-brand-stone"
            >
              <span>{g.zone}</span>
              <span className="tabular-nums text-brand-muted">
                {g.projects.length} {g.projects.length === 1 ? 'obra' : 'obras'}
              </span>
            </h3>
            <ul>
              {g.projects.map((p) => {
                const isSelected = p.id === selected.id;
                return (
                  <li key={p.id} className="flex items-center gap-3 border-b border-brand-stone">
                    {/* Seleccionada: filete de cobre a la izquierda, no solo el color */}
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(p.id)}
                      onMouseEnter={() => onPrefetchProject?.()}
                      onFocus={() => onPrefetchProject?.()}
                      className={`group flex min-h-12 min-w-0 flex-1 cursor-pointer items-baseline gap-3 border-l-2 py-3 pl-3 text-left focus-visible:-outline-offset-2 ${
                        isSelected ? 'border-brand-copper text-brand-copper' : 'border-transparent text-brand-ink'
                      }`}
                    >
                      <span className="font-mono text-xs tabular-nums text-brand-muted">{p.number}</span>
                      <span className="min-w-0">
                        <span className="font-editorial text-xl font-normal leading-tight decoration-1 underline-offset-4 group-hover:underline">
                          {p.title}
                        </span>
                        {hasVideo(p) && (
                          <span className="ml-2 inline-flex text-brand-copper">
                            <Play aria-hidden="true" className="size-3 fill-current" />
                            <span className="sr-only">, incluye video</span>
                          </span>
                        )}
                        <span className="block text-xs text-brand-muted">{p.location}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectProject(p)}
                      onMouseEnter={() => onPrefetchProject?.()}
                      onFocus={() => onPrefetchProject?.()}
                      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-brand-copper underline-offset-4 hover:underline"
                    >
                      Ver recorrido<span className="sr-only"> de {p.title}</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {/* Mapa (a petición) o su sustituto tipográfico */}
      <div className="lg:sticky lg:top-28 lg:col-span-7">
        <div className="relative h-[360px] overflow-hidden rounded-[2px] border border-brand-stone bg-brand-surface sm:h-[440px] lg:h-[520px]">
          {mapLoaded ? (
            // key por obra: cada cambio monta un iframe nuevo y no acumula historial.
            <iframe
              key={selected.id}
              ref={frameRef}
              src={mapEmbedUrl(selected)}
              title={`Mapa de ubicación: ${selected.title} (${selected.location})`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full flex-col justify-between gap-6 overflow-y-auto p-6 sm:p-8">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-brand-muted">Zonas</p>
                <ul className="mt-3 border-t border-brand-stone">
                  {groups.map((g) => (
                    <li
                      key={g.zone}
                      className="flex items-baseline gap-3 border-b border-brand-stone py-2 text-sm text-brand-ink"
                    >
                      <span className="w-6 text-right font-mono tabular-nums text-brand-copper">{g.projects.length}</span>
                      <span>{g.zone}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-4">
                <p className="flex items-start gap-2 text-sm text-brand-ink">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-copper" />
                  <span>
                    {selected.title} · {getZoneLabel(selected)}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={handleLoadMap}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-copper px-4 text-xs font-semibold text-brand-copper transition-colors hover:bg-brand-copper hover:text-brand-paper motion-reduce:transition-none"
                >
                  Cargar mapa interactivo (Google Maps)
                </button>
                <p className="text-xs leading-relaxed text-brand-muted">
                  Al cargarlo, su navegador se conecta con Google y recibe el contenido del mapa.
                </p>
              </div>
            </div>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 font-mono text-xs uppercase tracking-[0.18em] text-brand-muted">
          <span className="tabular-nums text-brand-copper">N.º {selected.number}</span>
          <span>{selected.title}</span>
          <span aria-hidden="true">·</span>
          <span>{getZoneLabel(selected)}</span>
        </p>
      </div>
    </div>
  );
};
