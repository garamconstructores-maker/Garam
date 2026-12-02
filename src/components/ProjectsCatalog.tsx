import React, { useState, useMemo } from 'react';
import { PROJECTS } from '../data/portfolioData';
import { Project } from '../types/portfolio';
import { BlurUpImage } from './BlurUpImage';
import { ProjectCardSkeleton, ProjectCardSkeletonVariant } from './ProjectCardSkeleton';
import {
  Search,
  ArrowUpRight,
  ChevronRight,
  X,
  LayoutGrid,
  List,
  MapPin,
  Play,
} from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { FadeIn } from './MotionReveal';

interface ProjectShowcaseMediaProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  sizes?: string;
  loading?: 'eager' | 'lazy';
  skeletonVariant?: ProjectCardSkeletonVariant;
  containerClassName?: string;
  children?: React.ReactNode;
}

const ProjectShowcaseMedia: React.FC<ProjectShowcaseMediaProps> = ({
  src,
  alt,
  fallbackSrc,
  sizes,
  loading = 'lazy',
  skeletonVariant = 'grid',
  containerClassName = '',
  children,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isImageLoaded, setIsImageLoaded] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-[#0d1527] ${containerClassName}`}
    >
      <div
        className={`w-full h-full ${
          shouldReduceMotion
            ? ''
            : 'transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105'
        }`}
      >
        <BlurUpImage
          src={src}
          alt={alt}
          fallbackSrc={fallbackSrc}
          sizes={sizes}
          loading={loading}
          fetchPriority={loading === 'eager' ? 'high' : 'auto'}
          showPlaceholder={false}
          onLoadStateChange={setIsImageLoaded}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover object-center"
        />
      </div>

      <ProjectCardSkeleton isLoaded={isImageLoaded} variant={skeletonVariant} />

      <div
        className={`transition-opacity ${
          shouldReduceMotion
            ? 'duration-150'
            : 'duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]'
        } ${isImageLoaded ? 'opacity-100' : 'opacity-0'}`}
      >
        {children}
      </div>
    </div>
  );
};

interface ProjectsCatalogProps {
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
  onCategoryChange?: (category: string) => void;
}

export const ProjectsCatalog: React.FC<ProjectsCatalogProps> = ({
  onSelectProject,
  onPrefetchProject,
  onCategoryChange,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'index'>('grid');
  const [hoveredProjectId, setHoveredProjectId] = useState<string | null>(null);

  const shouldReduceMotion = useReducedMotion();

  const cardInteractiveClasses = shouldReduceMotion
    ? 'transition-colors duration-200'
    : 'transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:scale-[1.012] active:scale-[0.995] shadow-[0_4px_18px_-6px_rgba(13,21,39,0.06),0_2px_6px_-2px_rgba(139,94,60,0.04)] hover:shadow-[0_22px_45px_-12px_rgba(13,21,39,0.20),0_8px_22px_-6px_rgba(139,94,60,0.15)]';

  const categories: string[] = [
    'Todos',
    'Residencial',
    'Comercial',
    'Corporativo',
    'Salud / Especializada',
    'Urbanismo',
  ];

  const filteredProjects = useMemo(() => {
    return PROJECTS.filter((p) => {
      const matchesCategory =
        selectedCategory === 'Todos' || p.category === selectedCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.slogan.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const activePreviewProject = useMemo(() => {
    if (filteredProjects.length === 0) return null;
    if (hoveredProjectId) {
      const found = filteredProjects.find((p) => p.id === hoveredProjectId);
      if (found) return found;
    }
    return filteredProjects[0];
  }, [filteredProjects, hoveredProjectId]);

  return (
    <section id="obras" className="py-16 sm:py-24 bg-brand-paper border-b border-brand-stone font-sans">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-10">

        {/* Section Header + Single-Row Filter & View Mode Bar */}
        <FadeIn direction="up" distance={20}>
          <div className="space-y-6 border-b border-brand-stone pb-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <nav aria-label="Ruta de navegación" className="text-xs text-brand-muted">
                  <ol className="flex flex-wrap items-center gap-1.5">
                    <li>
                      <a
                        href="#inicio"
                        onClick={() => {
                          setSelectedCategory('Todos');
                          setSearchQuery('');
                          onCategoryChange?.('Todos');
                        }}
                        className="hover:text-brand-copper transition-colors"
                      >
                        Inicio
                      </a>
                    </li>
                    <li aria-hidden="true" className="text-brand-muted/55">
                      <ChevronRight className="w-3 h-3" />
                    </li>
                    <li>
                      {selectedCategory !== 'Todos' || searchQuery.trim() !== '' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory('Todos');
                            setSearchQuery('');
                            onCategoryChange?.('Todos');
                          }}
                          className="hover:text-brand-copper transition-colors cursor-pointer"
                        >
                          Portafolio de Obras
                        </button>
                      ) : (
                        <span aria-current="page" className="font-medium text-brand-ink">
                          Portafolio de Obras
                        </span>
                      )}
                    </li>
                    {selectedCategory !== 'Todos' && (
                      <>
                        <li aria-hidden="true" className="text-brand-muted/55">
                          <ChevronRight className="w-3 h-3" />
                        </li>
                        <li>
                          {searchQuery.trim() !== '' ? (
                            <button
                              type="button"
                              onClick={() => setSearchQuery('')}
                              className="hover:text-brand-copper transition-colors cursor-pointer"
                            >
                              {selectedCategory}
                            </button>
                          ) : (
                            <span aria-current="page" className="font-medium text-brand-ink">
                              {selectedCategory}
                            </span>
                          )}
                        </li>
                      </>
                    )}
                    {searchQuery.trim() !== '' && (
                      <>
                        <li aria-hidden="true" className="text-brand-muted/55">
                          <ChevronRight className="w-3 h-3" />
                        </li>
                        <li>
                          <span aria-current="page" className="font-medium text-brand-ink">
                            “{searchQuery.trim()}”
                          </span>
                        </li>
                      </>
                    )}
                  </ol>
                </nav>
                <h2 className="font-editorial text-4xl font-normal leading-tight tracking-tight text-brand-ink text-balance sm:text-5xl">
                  Arquitectura construida.
                </h2>
              </div>

              {/* Search Input + View Mode Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-brand-muted/80" />
                  <input
                    type="search"
                    aria-label="Buscar obras por nombre o ubicación"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar obra o ubicación..."
                    className="w-full pl-9 pr-8 py-2 bg-white rounded-md border border-brand-stone text-xs text-brand-ink placeholder:text-brand-muted/80 focus:outline-none focus:border-brand-ink transition-all"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-ink p-0.5 cursor-pointer"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Dual View Toggle: Cuadrícula vs Índice */}
                <div
                  role="group"
                  aria-label="Cambiar modo de visualización del catálogo"
                  className="flex items-center p-1 bg-white rounded-md border border-brand-stone shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-pressed={viewMode === 'grid'}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'grid'
                        ? 'bg-brand-ink text-white'
                        : 'text-brand-muted hover:text-brand-ink'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Cuadrícula</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('index')}
                    aria-pressed={viewMode === 'index'}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'index'
                        ? 'bg-brand-ink text-white'
                        : 'text-brand-muted hover:text-brand-ink'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Índice</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Single-Row Category Tabs */}
            <div
              role="group"
              aria-label="Filtrar por categoría"
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none"
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      onCategoryChange?.(cat);
                    }}
                    aria-pressed={isActive}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-brand-ink text-white dark:bg-brand-copper dark:text-[#0d1527]'
                        : 'text-brand-muted hover:text-brand-ink hover:bg-brand-stone/35'
                    }`}
                  >
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </FadeIn>

        {/* Dynamic Portfolio Content */}
        {filteredProjects.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-brand-stone space-y-4 animate-fade-in">
            <p className="text-sm text-brand-muted">
              No se encontraron obras con ese criterio.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Todos');
                setSearchQuery('');
                onCategoryChange?.('Todos');
              }}
              className="px-4 py-2 rounded-md bg-brand-ink text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Ver todas las obras
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div key={`grid-${selectedCategory}`} className="space-y-8 animate-fade-in">
            {/* Flagship Full-Width Photographic Showcase */}
            {filteredProjects.length > 0 && (() => {
              const flagship = filteredProjects[0];

              return (
                <article
                  key={flagship.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver obra ${flagship.title}`}
                  onMouseEnter={() => onPrefetchProject?.()}
                  onFocus={() => onPrefetchProject?.()}
                  onClick={() => onSelectProject(flagship)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(flagship);
                    }
                  }}
                  className={`group relative rounded-2xl border border-brand-stone overflow-hidden hover:border-brand-copper/60 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper ${cardInteractiveClasses}`}
                >
                  <ProjectShowcaseMedia
                    src={flagship.heroImage}
                    alt={flagship.title}
                    fallbackSrc={flagship.heroImage}
                    sizes="(max-width: 767px) 100vw, 1360px"
                    loading="eager"
                    skeletonVariant="flagship"
                    containerClassName="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[21/9] lg:max-h-[640px]"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1527]/88 via-[#0d1527]/22 to-transparent"
                    />

                    {(() => {
                      const videoCount = flagship.gallery.filter((m) => m.type === 'video').length;
                      if (videoCount === 0) return null;
                      return (
                        <span className="absolute top-5 left-5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/55 backdrop-blur-md px-3.5 py-1 text-xs font-semibold tracking-wide text-white">
                          <Play className="w-3.5 h-3.5 fill-brand-copper-light text-brand-copper-light" />
                          {videoCount > 1 ? `${videoCount} Videos` : 'Video'}
                        </span>
                      );
                    })()}

                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex items-end justify-between gap-6">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 font-medium">
                          <span>{flagship.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{flagship.location}</span>
                        </div>
                        <h3 className="font-editorial editorial-title-display text-3xl sm:text-5xl lg:text-6xl font-normal text-white group-hover:text-brand-copper-light transition-colors text-balance">
                          {flagship.title}
                        </h3>
                      </div>

                      <span
                        aria-hidden="true"
                        className="size-10 sm:size-11 rounded-full border border-white/25 bg-white/10 backdrop-blur-md text-white flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-brand-copper group-hover:border-brand-copper group-hover:text-[#0d1527]"
                      >
                        <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </ProjectShowcaseMedia>
                </article>
              );
            })()}

            {/* Expansive 2-Column Photographic Grid */}
            {filteredProjects.length > 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                {filteredProjects.slice(1).map((project, idx) => (
                  <FadeIn
                    key={project.id}
                    direction="up"
                    distance={22}
                    delay={Math.min((idx % 2) * 0.08, 0.16)}
                  >
                    <article
                      role="button"
                      tabIndex={0}
                      aria-label={`Ver obra ${project.title}`}
                      className={`group relative rounded-2xl border border-brand-stone hover:border-brand-copper/60 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper ${cardInteractiveClasses}`}
                      onMouseEnter={() => onPrefetchProject?.()}
                      onFocus={() => onPrefetchProject?.()}
                      onClick={() => onSelectProject(project)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProject(project);
                        }
                      }}
                    >
                      <ProjectShowcaseMedia
                        src={project.heroImage}
                        alt={project.title}
                        fallbackSrc={project.heroImage}
                        sizes="(max-width: 767px) 100vw, (max-width: 1440px) 50vw, 680px"
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        skeletonVariant="grid"
                        containerClassName="aspect-[16/10]"
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1527]/88 via-[#0d1527]/20 to-transparent"
                        />

                        {(() => {
                          const videoCount = project.gallery.filter((m) => m.type === 'video').length;
                          if (videoCount === 0) return null;
                          return (
                            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/55 backdrop-blur-md px-3 py-1 text-[11px] font-semibold tracking-wide text-white">
                              <Play className="w-3 h-3 fill-brand-copper-light text-brand-copper-light" />
                              {videoCount > 1 ? `${videoCount} Videos` : 'Video'}
                            </span>
                          );
                        })()}

                        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex items-end justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/75 font-medium">
                              <span>{project.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{project.location}</span>
                            </div>
                            <h3 className="font-editorial editorial-title-card text-2xl sm:text-3xl lg:text-[2.2rem] font-normal text-white group-hover:text-brand-copper-light transition-colors line-clamp-2 text-balance">
                              {project.title}
                            </h3>
                          </div>

                          <span
                            aria-hidden="true"
                            className="size-9 rounded-full border border-white/25 bg-white/10 backdrop-blur-md text-white flex items-center justify-center shrink-0 transition-all duration-300 group-hover:bg-brand-copper group-hover:border-brand-copper group-hover:text-[#0d1527]"
                          >
                            <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </span>
                        </div>
                      </ProjectShowcaseMedia>
                    </article>
                  </FadeIn>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Mode B: Monographic Architectural Index List + Live Hover Photography Preview */
          <div
            key={`index-${selectedCategory}`}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in"
          >
            {/* Left: Architectural Index Table */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-brand-stone overflow-hidden divide-y divide-brand-stone">
              <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-6 py-3 bg-brand-paper/60 text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
                <div className="col-span-5">Obra</div>
                <div className="col-span-3">Tipología</div>
                <div className="col-span-2">Ubicación</div>
                <div className="col-span-2 text-right">Superficie</div>
              </div>

              {filteredProjects.map((project) => {
                const isHovered = activePreviewProject?.id === project.id;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onMouseEnter={() => {
                      setHoveredProjectId(project.id);
                      onPrefetchProject?.();
                    }}
                    onFocus={() => {
                      setHoveredProjectId(project.id);
                      onPrefetchProject?.();
                    }}
                    onClick={() => onSelectProject(project)}
                    className={`w-full text-left px-6 py-4 sm:py-5 transition-colors flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center cursor-pointer group ${
                      isHovered ? 'bg-brand-paper/75' : 'bg-white hover:bg-brand-paper/50'
                    }`}
                  >
                    <div className="sm:col-span-5 flex items-center gap-3">
                      <span
                        className={`font-editorial editorial-title-list text-2xl font-normal transition-colors ${
                          isHovered ? 'text-brand-copper' : 'text-brand-ink group-hover:text-brand-copper'
                        }`}
                      >
                        {project.title}
                      </span>
                    </div>

                    <div className="sm:col-span-3 text-xs text-brand-muted">
                      {project.category}
                    </div>

                    <div className="sm:col-span-2 text-xs text-brand-muted truncate">
                      {project.location}
                    </div>

                    <div className="sm:col-span-2 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 text-xs font-mono tabular-nums text-brand-ink">
                      <span>{project.area}</span>
                      <ArrowUpRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isHovered
                            ? 'text-brand-copper translate-x-0.5 -translate-y-0.5'
                            : 'text-brand-muted'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Sticky Live Architectural Preview Panel */}
            {activePreviewProject && (
              <div className="lg:col-span-5 lg:sticky lg:top-28">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${activePreviewProject.title}`}
                  onMouseEnter={() => onPrefetchProject?.()}
                  onClick={() => onSelectProject(activePreviewProject)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(activePreviewProject);
                    }
                  }}
                  className={`bg-white rounded-xl border border-brand-stone overflow-hidden hover:border-brand-ink/30 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-copper ${cardInteractiveClasses}`}
                >
                  <ProjectShowcaseMedia
                    key={activePreviewProject.id}
                    src={activePreviewProject.heroImage}
                    alt={activePreviewProject.title}
                    fallbackSrc={activePreviewProject.heroImage}
                    sizes="(max-width: 1023px) 100vw, 560px"
                    loading="eager"
                    skeletonVariant="preview"
                    containerClassName="aspect-[16/10]"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs">
                      <span className="flex items-center gap-1.5 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-brand-copper-light" />
                        <span>{activePreviewProject.location}</span>
                      </span>
                      <span className="font-mono tabular-nums text-white/90">
                        {activePreviewProject.area}
                      </span>
                    </div>
                  </ProjectShowcaseMedia>

                  <div className="p-6 space-y-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-copper">
                      {activePreviewProject.category} · {activePreviewProject.status}
                    </div>
                    <h3 className="font-editorial editorial-title-card text-3xl font-normal text-brand-ink text-balance">
                      {activePreviewProject.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-brand-muted leading-relaxed line-clamp-3">
                      {activePreviewProject.slogan}
                    </p>
                    <div className="pt-3 border-t border-brand-stone flex items-center justify-between text-xs font-semibold text-brand-ink group-hover:text-brand-copper transition-colors">
                      <span>Abrir Ficha Técnica Tabulada</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </section>
  );
};
