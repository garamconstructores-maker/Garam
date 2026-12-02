import React, { useMemo, useState } from 'react';
import { MapPin, ArrowUpRight, Play } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import { Project } from '../types/portfolio';
import { FadeIn } from './MotionReveal';

interface TerritoryMapSectionProps {
  onSelectProject: (project: Project) => void;
}

interface ZoneCluster {
  id: string;
  label: string;
  region: string;
  x: number;
  y: number;
  match: (location: string) => boolean;
}

const ZONES: ZoneCluster[] = [
  {
    id: 'galipan',
    label: 'Galipán · El Ávila',
    region: 'Edo. La Guaira',
    x: 52,
    y: 16,
    match: (loc) => /galip[aá]n/i.test(loc),
  },
  {
    id: 'altamira',
    label: 'Altamira',
    region: 'Chacao · Caracas',
    x: 61,
    y: 44,
    match: (loc) => /altamira/i.test(loc),
  },
  {
    id: 'castellana',
    label: 'La Castellana',
    region: 'Chacao · Caracas',
    x: 49,
    y: 49,
    match: (loc) => /castellana/i.test(loc),
  },
  {
    id: 'rosal',
    label: 'El Rosal · Chacao',
    region: 'Eje Empresarial · Caracas',
    x: 41,
    y: 66,
    match: (loc) => /rosal|chacao/i.test(loc),
  },
  {
    id: 'candelaria',
    label: 'La Candelaria',
    region: 'Centro · Caracas',
    x: 22,
    y: 58,
    match: (loc) => /candelaria/i.test(loc),
  },
  {
    id: 'caracas',
    label: 'Gran Caracas',
    region: 'Sedes y Residencias',
    x: 74,
    y: 66,
    match: (loc) =>
      !/galip[aá]n|altamira|castellana|rosal|chacao|candelaria/i.test(loc),
  },
];

export const TerritoryMapSection: React.FC<TerritoryMapSectionProps> = ({
  onSelectProject,
}) => {
  const [activeZoneId, setActiveZoneId] = useState<string>('altamira');

  const zonesWithProjects = useMemo(
    () =>
      ZONES.map((zone) => ({
        ...zone,
        projects: PROJECTS.filter((p) => zone.match(p.location)),
      })).filter((z) => z.projects.length > 0),
    []
  );

  const activeZone =
    zonesWithProjects.find((z) => z.id === activeZoneId) || zonesWithProjects[0];

  return (
    <section
      id="presencia"
      aria-labelledby="territory-section-title"
      className="py-16 sm:py-24 bg-brand-surface border-t border-brand-stone"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <FadeIn direction="up" distance={18}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-copper">
                Presencia Territorial
              </p>
              <h2
                id="territory-section-title"
                className="font-editorial editorial-title-display text-3xl sm:text-5xl font-normal text-brand-ink text-balance"
              >
                Huella arquitectónica en Caracas y Galipán
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-brand-muted max-w-md">
              {PROJECTS.length} obras ejecutadas y en desarrollo distribuidas en los ejes
              residenciales, corporativos y de montaña más exigentes.
            </p>
          </div>
        </FadeIn>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Topographic Stylised Map */}
          <div className="lg:col-span-7 relative rounded-2xl border border-brand-stone bg-[#0d1527] text-white overflow-hidden min-h-[320px] sm:min-h-[380px] p-5 flex flex-col justify-between">
            {/* Subtle Architectural Grid & Ávila Ridge Contours */}
            <svg
              aria-hidden="true"
              viewBox="0 0 800 450"
              className="absolute inset-0 w-full h-full opacity-30 pointer-events-none"
              preserveAspectRatio="xMidYMid slice"
            >
              <defs>
                <pattern id="garamMapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#d6b28d" strokeWidth="0.5" opacity="0.35" />
                </pattern>
              </defs>
              <rect width="800" height="450" fill="url(#garamMapGrid)" />
              <path
                d="M 0 130 Q 190 60, 410 110 T 800 95"
                fill="none"
                stroke="#d6b28d"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <path
                d="M 0 280 Q 260 245, 500 285 T 800 250"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1"
                opacity="0.35"
              />
              <text x="28" y="42" fill="#d6b28d" fontSize="11" letterSpacing="4" opacity="0.8">
                PARQUE NACIONAL EL ÁVILA · CORDILLERA DE LA COSTA
              </text>
              <text x="28" y="424" fill="#ffffff" fontSize="11" letterSpacing="4" opacity="0.55">
                VALLE DE CARACAS · EJES URBANOS
              </text>
            </svg>

            {/* Interactive Zone Pins */}
            <div className="relative flex-1 min-h-[240px]">
              {zonesWithProjects.map((zone) => {
                const isSelected = zone.id === activeZone?.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setActiveZoneId(zone.id)}
                    aria-pressed={isSelected}
                    style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-brand-copper text-[#0d1527] border-brand-copper shadow-lg shadow-brand-copper/30 scale-105 z-20'
                        : 'bg-[#0d1527]/85 text-white/90 border-white/25 hover:border-brand-copper hover:text-brand-copper-light z-10'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{zone.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                        isSelected ? 'bg-[#0d1527]/20 text-[#0d1527]' : 'bg-white/15 text-white'
                      }`}
                    >
                      {zone.projects.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative z-10 flex items-center justify-between text-[11px] text-white/65 border-t border-white/10 pt-3">
              <span>Selecciona una zona para explorar sus obras</span>
              <span className="font-mono">{activeZone?.region}</span>
            </div>
          </div>

          {/* Selected Zone Projects List */}
          <div className="lg:col-span-5 rounded-2xl border border-brand-stone bg-brand-paper p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-brand-stone pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-copper">
                    {activeZone?.region}
                  </p>
                  <h3 className="font-editorial text-2xl text-brand-ink">
                    {activeZone?.label}
                  </h3>
                </div>
                <span className="text-xs font-mono text-brand-muted">
                  {activeZone?.projects.length}{' '}
                  {activeZone?.projects.length === 1 ? 'obra' : 'obras'}
                </span>
              </div>

              <div className="space-y-2.5">
                {activeZone?.projects.map((project) => {
                  const hasVideo = project.gallery.some((m) => m.type === 'video');
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="w-full text-left p-3 rounded-xl border border-brand-stone hover:border-brand-copper bg-brand-surface transition-all flex items-center justify-between gap-3 group cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-brand-ink group-hover:text-brand-copper transition-colors truncate">
                            {project.title}
                          </span>
                          {hasVideo && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-brand-navy text-white px-1.5 py-0.5 text-[9px] font-semibold uppercase">
                              <Play className="w-2.5 h-2.5 fill-current" />
                              Video
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-brand-muted truncate">
                          {project.category} · {project.area} · {project.status}
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-brand-muted group-hover:text-brand-copper shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-brand-stone/70">
              {zonesWithProjects.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setActiveZoneId(z.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    z.id === activeZone?.id
                      ? 'bg-brand-navy text-white dark:bg-brand-copper dark:text-[#0d1527]'
                      : 'bg-brand-surface text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  {z.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
