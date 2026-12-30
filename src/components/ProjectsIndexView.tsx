import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, Plus } from 'lucide-react';
import { Project } from '../types/portfolio';
import { ResponsivePicture } from './ResponsivePicture';
import { isRenderUrl } from '../utils/mediaKind';

export interface ProjectsIndexViewProps {
  /** Obras ya filtradas por el catálogo. */
  projects: Project[];
  onSelectProject: (project: Project) => void;
  onPrefetchProject?: () => void;
}

const RenderTag = () => (
  <span className="absolute right-3 top-3 z-10 rounded bg-white px-2.5 py-1 text-xs font-semibold text-[#0d1527]">Render</span>
);

const hasVideo = (p: Project) => p.gallery.some((m) => m.type === 'video');

/** Columnas compartidas por la cabecera y cada fila del cajetín. */
const ROW_COLS =
  'grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] sm:grid-cols-[3rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_6.5rem_1.5rem] lg:grid-cols-[3rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)_6.5rem]';

/** true desde 1024 px. Arranca en false para que el HTML del servidor y la hidratación coincidan. */
const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return isDesktop;
};

/** Foto de la lámina con fundido de 200 ms entre obras; como mucho dos capas a la vez. */
const LaminaPhoto: React.FC<{ project: Project }> = ({ project }) => {
  const [layers, setLayers] = useState<{ project: Project; loaded: boolean }[]>([]);

  useEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1]?.project.id === project.id) return prev;
      // Se reutiliza la capa de esa obra si ya existe: nunca dos capas con la misma key.
      const existing = prev.find((l) => l.project.id === project.id);
      if (existing?.loaded) return [existing];
      // Debajo, como mucho la última capa ya cargada de otra obra.
      const base = prev.filter((l) => l.loaded && l.project.id !== project.id).slice(-1);
      return [...base, existing ?? { project, loaded: false }];
    });
  }, [project]);

  const markLoaded = (id: string) =>
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.project.id === id);
      if (idx === -1) return prev;
      return prev.slice(Math.max(0, idx - 1)).map((l) => (l.project.id === id ? { ...l, loaded: true } : l));
    });

  return (
    <>
      {layers.map((l) => (
        <div
          key={l.project.id}
          className={`absolute inset-0 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            l.loaded ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {isRenderUrl(l.project.heroImage) && <RenderTag />}
          <ResponsivePicture
            src={l.project.heroImage}
            alt={l.project.title}
            fallbackSrc={l.project.heroImage}
            sizes="(min-width: 1280px) 520px, 40vw"
            loading="lazy"
            fetchPriority="auto"
            onLoad={() => markLoaded(l.project.id)}
            onError={() => markLoaded(l.project.id)}
            className="block h-full w-full"
            imgClassName="h-full w-full object-cover object-center"
          />
        </div>
      ))}
    </>
  );
};

/**
 * Vista Índice: cajetín de obras con filetes. En escritorio, una lámina fija a la derecha
 * muestra la foto y la ficha de la fila activa; en móvil cada fila se despliega.
 */
export const ProjectsIndexView: React.FC<ProjectsIndexViewProps> = ({
  projects,
  onSelectProject,
  onPrefetchProject,
}) => {
  const isDesktop = useIsDesktop();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLUListElement>(null);

  const active = projects.find((p) => p.id === activeId) ?? projects[0] ?? null;

  if (!active) return null;

  const focusRow = (index: number) => {
    const clamped = Math.max(0, Math.min(projects.length - 1, index));
    rowRefs.current[clamped]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!isDesktop) return;
    const keys: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: projects.length - 1,
    };
    if (e.key in keys) {
      e.preventDefault();
      focusRow(keys[e.key]);
    }
  };

  const activate = (p: Project) => {
    setActiveId(p.id);
    onPrefetchProject?.();
  };

  // Con el foco de teclado dentro de la lista, el ratón no cambia la fila activa.
  const keyboardFocusInList = () => {
    const el = document.activeElement;
    if (!el || !listRef.current?.contains(el)) return false;
    try {
      return el.matches(':focus-visible');
    } catch {
      return true;
    }
  };

  return (
    <div className="grid items-start gap-10 lg:grid-cols-12">
      {/* Cajetín de obras */}
      <div className="lg:col-span-7">
        <div
          aria-hidden="true"
          className={`hidden gap-x-4 border-y border-brand-ink/80 py-3 font-mono text-xs uppercase tracking-[0.18em] text-brand-muted dark:border-brand-stone sm:grid lg:border-l-2 lg:border-l-transparent lg:pl-3 dark:lg:border-l-transparent ${ROW_COLS}`}
        >
          <span>N.º</span>
          <span>Obra</span>
          <span>Ubicación</span>
          <span>Superficie</span>
          <span>Estado</span>
        </div>
        <ul ref={listRef} className="border-t border-brand-stone sm:border-t-0">
          {projects.map((p, i) => {
            const isActive = isDesktop && p.id === active.id;
            const isOpen = !isDesktop && openId === p.id;
            const panelId = `obra-indice-${p.id}`;
            const video = hasVideo(p);
            return (
              <li key={p.id} className="border-b border-brand-stone">
                <button
                  type="button"
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  // Orden de Tab natural; en escritorio las flechas son un atajo opcional.
                  aria-expanded={isDesktop ? undefined : isOpen}
                  aria-controls={isDesktop ? undefined : panelId}
                  onMouseEnter={() => {
                    if (!keyboardFocusInList()) activate(p);
                  }}
                  onFocus={() => activate(p)}
                  onKeyDown={(e) => handleKeyDown(e, i)}
                  onClick={() => {
                    if (isDesktop) onSelectProject(p);
                    else setOpenId(isOpen ? null : p.id);
                  }}
                  // Fila activa: filete de cobre a la izquierda además del color.
                  className={`group grid w-full cursor-pointer items-baseline gap-x-4 py-4 text-left focus-visible:-outline-offset-2 transition-colors duration-150 motion-reduce:transition-none lg:border-l-2 lg:pl-3 ${ROW_COLS} ${
                    isActive ? 'bg-brand-surface lg:border-l-brand-copper' : 'hover:bg-brand-surface/60 lg:border-l-transparent'
                  }`}
                >
                  <span
                    className={`pl-1 font-mono text-xs tabular-nums ${
                      isActive ? 'text-brand-copper' : 'text-brand-muted'
                    }`}
                  >
                    {p.number}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={`font-editorial text-2xl font-normal leading-tight ${
                          isActive ? 'text-brand-copper' : 'text-brand-ink'
                        }`}
                      >
                        {p.title}
                      </span>
                      {video && (
                        <span className="inline-flex shrink-0 self-center text-brand-copper">
                          <Play aria-hidden="true" className="size-3 fill-current" />
                          <span className="sr-only">, incluye video</span>
                        </span>
                      )}
                    </span>
                    {/* En móvil la ubicación y el estado van bajo el título */}
                    <span className="mt-1 block text-xs text-brand-muted sm:hidden">
                      {p.location} · {p.status}
                    </span>
                  </span>
                  <span className="hidden text-sm text-brand-muted sm:block">{p.location}</span>
                  <span className="hidden font-mono text-xs tabular-nums text-brand-ink sm:block">{p.area}</span>
                  <span className="hidden text-xs text-brand-muted sm:block">{p.status}</span>
                  <span
                    aria-hidden="true"
                    className={`flex size-6 items-center justify-center self-center rounded-full border border-brand-stone transition-transform duration-200 motion-reduce:transition-none lg:hidden ${
                      isOpen ? 'rotate-45' : ''
                    }`}
                  >
                    <Plus className="size-3.5" />
                  </span>
                </button>

                {/* Panel desplegable (solo móvil); la foto se pide al abrirlo */}
                {!isDesktop && (
                  <div id={panelId} hidden={!isOpen} className="pb-6">
                    {isOpen && (
                      <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] border border-brand-stone bg-brand-surface">
                        {isRenderUrl(p.heroImage) && <RenderTag />}
                        <ResponsivePicture
                          src={p.heroImage}
                          alt={p.title}
                          fallbackSrc={p.heroImage}
                          sizes="(min-width: 640px) 600px, 100vw"
                          loading="lazy"
                          fetchPriority="auto"
                          className="block h-full w-full"
                          imgClassName="h-full w-full object-cover object-center"
                        />
                      </div>
                    )}
                    <p className="mt-4 text-sm leading-relaxed text-brand-muted">{p.slogan}</p>
                    <p className="mt-1 font-mono text-xs tabular-nums text-brand-ink sm:hidden">{p.area}</p>
                    <button
                      type="button"
                      onClick={() => onSelectProject(p)}
                      className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-copper px-4 text-xs font-semibold text-brand-copper transition-colors hover:bg-brand-copper hover:text-brand-paper motion-reduce:transition-none"
                    >
                      Ver recorrido<span className="sr-only"> de {p.title}</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Lámina fija (escritorio): una sola foto, la de la fila activa */}
      <aside aria-label="Lámina de la obra activa" className="hidden lg:sticky lg:top-28 lg:col-span-5 lg:block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] border border-brand-stone bg-brand-surface">
          {isDesktop && <LaminaPhoto project={active} />}
        </div>
        <div className="border-b border-brand-stone">
          <div className="flex items-baseline justify-between gap-4 border-b border-brand-stone py-3 font-mono text-xs uppercase tracking-[0.18em] text-brand-muted">
            <span>Ficha</span>
            <span className="tabular-nums text-brand-copper">N.º {active.number}</span>
          </div>
          <h3 className="pt-4 font-editorial text-3xl font-normal leading-tight tracking-tight text-brand-ink">
            {active.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-brand-muted">{active.slogan}</p>
          <dl className="mt-4 grid grid-cols-2 border-t border-brand-stone text-sm">
            {[
              ['Tipología', active.category],
              ['Ubicación', active.location],
              ['Superficie', active.area],
              ['Estado', active.status],
            ].map(([term, value], i) => (
              <div
                key={term}
                className={`border-brand-stone py-3 ${i % 2 === 1 ? 'border-l pl-4' : 'pr-4'} ${
                  i < 2 ? 'border-b' : ''
                }`}
              >
                <dt className="font-mono text-xs uppercase tracking-[0.18em] text-brand-muted">{term}</dt>
                <dd className="mt-1 text-brand-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <button
          type="button"
          onClick={() => onSelectProject(active)}
          onMouseEnter={() => onPrefetchProject?.()}
          onFocus={() => onPrefetchProject?.()}
          className="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-copper px-4 text-xs font-semibold text-brand-copper transition-colors hover:bg-brand-copper hover:text-brand-paper motion-reduce:transition-none"
        >
          Ver recorrido<span className="sr-only"> de {active.title}</span>
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </button>
      </aside>
    </div>
  );
};
