import React, { useMemo, useState } from 'react';
import { MapPin, ArrowUpRight, Play, Layers, ChevronLeft, ChevronRight, Compass } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import { Project } from '../types/portfolio';
import { BlurUpImage } from './BlurUpImage';
import { FadeIn } from './MotionReveal';

interface TerritoryMapSectionProps {
  onSelectProject: (project: Project) => void;
}

interface Coordinates {
  lat: number;
  lng: number;
  zoom: number;
  zoneLabel: string;
}

const PROJECT_COORDS: Record<string, Coordinates> = {
  'casa-33': { lat: 10.5018, lng: -66.8492, zoom: 16, zoneLabel: 'Altamira' },
  'casa-am': { lat: 10.5042, lng: -66.8475, zoom: 16, zoneLabel: 'Altamira' },
  'casa-blanca-galipan': { lat: 10.5625, lng: -66.8878, zoom: 15, zoneLabel: 'Galipán' },
  'tienda-restaurante': { lat: 10.4986, lng: -66.8511, zoom: 16, zoneLabel: 'Altamira' },
  fendi: { lat: 10.5015, lng: -66.8548, zoom: 16, zoneLabel: 'La Castellana' },
  'residencias-caroni': { lat: 10.5032, lng: -66.8498, zoom: 16, zoneLabel: 'Altamira' },
  'quinta-san-francisco': { lat: 10.5051, lng: -66.8484, zoom: 16, zoneLabel: 'Altamira' },
  'torre-el-rosal-p10': { lat: 10.4912, lng: -66.8618, zoom: 16, zoneLabel: 'El Rosal' },
  'torre-el-rosal-p6': { lat: 10.4916, lng: -66.8612, zoom: 16, zoneLabel: 'El Rosal' },
  'urgencias-la-candelaria': { lat: 10.5048, lng: -66.9035, zoom: 16, zoneLabel: 'La Candelaria' },
  'urgencias-torre-europa': { lat: 10.4915, lng: -66.8602, zoom: 17, zoneLabel: 'El Rosal' },
  'mundo-mar': { lat: 10.4821, lng: -66.8603, zoom: 16, zoneLabel: 'Las Mercedes' },
  'remanso-livita': { lat: 10.4868, lng: -66.8575, zoom: 16, zoneLabel: 'Caracas' },
};

const DEFAULT_COORDS: Coordinates = {
  lat: 10.496,
  lng: -66.858,
  zoom: 13,
  zoneLabel: 'Caracas',
};

const ZONE_FILTERS = [
  'Todas',
  'Altamira',
  'La Castellana',
  'El Rosal',
  'Galipán',
  'La Candelaria',
  'Las Mercedes',
] as const;

type MapLayerMode = 'k' | 'm'; // 'k' = Satellite, 'm' = Standard Street Map

export const TerritoryMapSection: React.FC<TerritoryMapSectionProps> = ({
  onSelectProject,
}) => {
  const [selectedZone, setSelectedZone] = useState<string>('Todas');
  const [mapLayer, setMapLayer] = useState<MapLayerMode>('k');
  const [activeProjectId, setActiveProjectId] = useState<string>('fendi');

  const visibleProjects = useMemo(() => {
    if (selectedZone === 'Todas') return PROJECTS;
    return PROJECTS.filter(
      (p) => (PROJECT_COORDS[p.id]?.zoneLabel ?? 'Caracas') === selectedZone
    );
  }, [selectedZone]);

  const activeProject =
    visibleProjects.find((p) => p.id === activeProjectId) || visibleProjects[0] || PROJECTS[0];

  const activeIndex = visibleProjects.findIndex((p) => p.id === activeProject.id);
  const coords = PROJECT_COORDS[activeProject.id] ?? DEFAULT_COORDS;
  const videoCount = activeProject.gallery.filter((m) => m.type === 'video').length;

  const mapEmbedSrc = `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&hl=es&z=${coords.zoom}&t=${mapLayer}&output=embed`;

  const handleZoneChange = (zone: string) => {
    setSelectedZone(zone);
    const nextList =
      zone === 'Todas'
        ? PROJECTS
        : PROJECTS.filter((p) => (PROJECT_COORDS[p.id]?.zoneLabel ?? 'Caracas') === zone);
    if (nextList[0]) {
      setActiveProjectId(nextList[0].id);
    }
  };

  const handleStep = (delta: number) => {
    if (visibleProjects.length <= 1) return;
    const nextIdx = (activeIndex + delta + visibleProjects.length) % visibleProjects.length;
    setActiveProjectId(visibleProjects[nextIdx].id);
  };

  return (
    <section
      id="presencia"
      aria-labelledby="territory-section-title"
      className="py-16 sm:py-24 bg-brand-surface border-t border-brand-stone"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <FadeIn direction="up" distance={16}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-copper">
                Caracas · Galipán
              </p>
              <h2
                id="territory-section-title"
                className="font-editorial editorial-title-display text-3xl sm:text-5xl font-normal text-brand-ink text-balance"
              >
                Arquitectura con{' '}
                <span className="italic text-brand-copper">dirección propia.</span>
              </h2>
            </div>

            {/* Map / Satellite Toggle */}
            <div className="inline-flex items-center rounded-lg border border-brand-stone bg-brand-paper p-1 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setMapLayer('k')}
                aria-pressed={mapLayer === 'k'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mapLayer === 'k'
                    ? 'bg-brand-navy text-white dark:bg-brand-copper dark:text-[#0d1527]'
                    : 'text-brand-muted hover:text-brand-ink'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Satélite</span>
              </button>
              <button
                type="button"
                onClick={() => setMapLayer('m')}
                aria-pressed={mapLayer === 'm'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  mapLayer === 'm'
                    ? 'bg-brand-navy text-white dark:bg-brand-copper dark:text-[#0d1527]'
                    : 'text-brand-muted hover:text-brand-ink'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Calles</span>
              </button>
            </div>
          </div>
        </FadeIn>

        {/* Full-Bleed Integrated Map Canvas */}
        <div className="relative rounded-2xl overflow-hidden border border-brand-stone bg-[#0d1527] shadow-xl">
          {/* Top Floating Zone Filter Bar */}
          <div className="relative md:absolute md:top-4 md:inset-x-4 z-20 flex items-center justify-between gap-2 p-3 md:p-0 bg-[#0d1527]/95 md:bg-transparent">
            <div
              role="group"
              aria-label="Filtrar obras por zona"
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none rounded-xl md:bg-[#0d1527]/80 md:backdrop-blur-md md:border md:border-white/15 md:p-1.5"
            >
              {ZONE_FILTERS.map((zone) => {
                const count =
                  zone === 'Todas'
                    ? PROJECTS.length
                    : PROJECTS.filter((p) => (PROJECT_COORDS[p.id]?.zoneLabel ?? 'Caracas') === zone)
                        .length;
                if (count === 0) return null;
                const active = selectedZone === zone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => handleZoneChange(zone)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-brand-copper text-[#0d1527] shadow-sm'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {zone}{' '}
                    <span className={active ? 'opacity-75 font-mono' : 'opacity-55 font-mono'}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Google Map Canvas */}
          <div className="relative w-full h-[300px] sm:h-[420px] md:h-[540px]">
            <iframe
              key={`${activeProject.id}-${mapLayer}`}
              src={mapEmbedSrc}
              title={`Mapa de ubicación: ${activeProject.title} (${activeProject.location})`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full border-0"
            />

            {/* Subtle bottom vignette so overlaid card reads effortlessly */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden md:block absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0d1527]/75 via-[#0d1527]/20 to-transparent"
            />
          </div>

          {/* Integrated Floating Architectural Preview Card (Bottom-Left on Desktop/Tablet, Stacked on Mobile) */}
          <div className="relative md:absolute md:bottom-5 md:left-5 z-20 md:w-[400px] bg-[#0d1527]/95 md:bg-[#0d1527]/88 backdrop-blur-xl border-t md:border border-white/15 md:rounded-2xl overflow-hidden text-white shadow-2xl">
            <div className="flex items-stretch gap-3 p-3.5">
              {/* Thumbnail */}
              <button
                type="button"
                onClick={() => onSelectProject(activeProject)}
                className="relative w-24 sm:w-32 aspect-[4/3] rounded-xl overflow-hidden shrink-0 border border-white/15 group cursor-pointer"
                aria-label={`Abrir ficha de ${activeProject.title}`}
              >
                <BlurUpImage
                  src={activeProject.heroImage}
                  alt={activeProject.title}
                  sizes="140px"
                  loading="lazy"
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {videoCount > 0 && (
                  <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                    <Play className="w-2.5 h-2.5 fill-brand-copper-light text-brand-copper-light" />
                    {videoCount > 1 ? `${videoCount}` : 'Video'}
                  </span>
                )}
              </button>

              {/* Details */}
              <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-brand-copper-light">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{activeProject.location}</span>
                  </div>
                  <h3 className="font-editorial text-xl sm:text-2xl leading-tight text-white truncate">
                    {activeProject.title}
                  </h3>
                  <p className="text-[11px] text-white/70 truncate">
                    {activeProject.category} · {activeProject.area} · {activeProject.status}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectProject(activeProject)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-copper-light hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Ver obra completa</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  {visibleProjects.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStep(-1)}
                        aria-label="Obra anterior en el mapa"
                        className="p-1.5 rounded-full border border-white/20 hover:border-brand-copper text-white/80 hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[10px] font-mono text-white/60 px-1 tabular-nums">
                        {activeIndex + 1}/{visibleProjects.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStep(1)}
                        aria-label="Siguiente obra en el mapa"
                        className="p-1.5 rounded-full border border-white/20 hover:border-brand-copper text-white/80 hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Right Quick Project Selector Strip */}
          <div className="bg-[#0d1527] border-t border-white/10 px-3.5 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none">
            {visibleProjects.map((project) => {
              const selected = project.id === activeProject.id;
              const hasVideo = project.gallery.some((m) => m.type === 'video');
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => setActiveProjectId(project.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer border shrink-0 ${
                    selected
                      ? 'bg-white text-[#0d1527] border-white font-semibold shadow-sm'
                      : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="text-[10px] font-mono opacity-60">{project.number}</span>
                  <span>{project.title}</span>
                  {hasVideo && (
                    <Play
                      className={`w-2.5 h-2.5 fill-current ${
                        selected ? 'text-brand-copper' : 'text-brand-copper-light'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
