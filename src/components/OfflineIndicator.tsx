import React, { useEffect, useState, useCallback } from 'react';
import {
  WifiOff,
  BookOpen,
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  Trash2,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Project } from '../types/portfolio';
import { PROJECTS } from '../data/portfolioData';
import { ResponsivePicture } from './ResponsivePicture';
import {
  OfflineLibrarySnapshot,
  OfflineProjectSummary,
  clearOfflineCache,
  getOfflineLibrarySnapshot,
  subscribeOfflineCache,
} from '../utils/offlineImageCache';

interface OfflineIndicatorProps {
  onSelectProject?: (project: Project) => void;
}

function formatCacheSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  onSelectProject,
}) => {
  const isOnline = useOnlineStatus();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [snapshot, setSnapshot] = useState<OfflineLibrarySnapshot>({
    visitedProjects: [],
    cachedOnlyProjects: [],
    totalCachedImages: 0,
    totalBytes: 0,
  });

  const refreshSnapshot = useCallback(async () => {
    const next = await getOfflineLibrarySnapshot(PROJECTS);
    setSnapshot(next);
  }, []);

  useEffect(() => {
    if (isOnline) {
      setIsExpanded(false);
      return;
    }

    void refreshSnapshot();
    const unsubscribe = subscribeOfflineCache(() => {
      void refreshSnapshot();
    });
    return unsubscribe;
  }, [isOnline, refreshSnapshot]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  if (isOnline) return null;

  const combinedProjects: OfflineProjectSummary[] = [
    ...snapshot.visitedProjects,
    ...snapshot.cachedOnlyProjects,
  ];
  const visitedCount = snapshot.visitedProjects.length;
  const availableCount = combinedProjects.length;

  const handleOpenProject = (project: Project) => {
    setIsExpanded(false);
    onSelectProject?.(project);
  };

  const handleClearCache = async () => {
    setIsClearing(true);
    try {
      await clearOfflineCache();
      await refreshSnapshot();
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div
      className="fixed bottom-20 left-4 right-4 sm:right-auto sm:w-[376px] md:bottom-4 z-50 font-sans print:hidden"
      role="region"
      aria-label="Lectura sin conexión"
    >
      {/* Expandable IndexedDB Offline Reading Library Drawer */}
      {isExpanded && (
        <div
          id="offline-reading-library"
          className="mb-2.5 rounded-xl bg-[#0a101e]/96 backdrop-blur-xl border border-[#24385c] text-[#f3f6fb] shadow-2xl overflow-hidden animate-fade-in"
        >
          <div className="px-4 py-3 border-b border-[#24385c] flex items-center justify-between gap-3 bg-[#101b30]">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold tracking-wide text-[#f3f6fb] flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-[#ffb52e] shrink-0" />
                <span>Obras disponibles sin conexión</span>
              </h3>
              <p className="text-xs text-[#9eb0ce] mt-0.5 tabular-nums truncate">
                {availableCount > 0
                  ? `${availableCount} ${availableCount === 1 ? 'obra disponible' : 'obras disponibles'} · ${formatCacheSize(snapshot.totalBytes)} guardados`
                  : 'Sin obras guardadas'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Cerrar obras disponibles sin conexión"
              className="p-1.5 rounded-lg text-[#9eb0ce] hover:text-[#f3f6fb] hover:bg-[#1a2b4a] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-[50vh] overflow-y-auto divide-y divide-[#24385c]/60">
            {combinedProjects.length === 0 ? (
              <div className="p-4 text-xs leading-relaxed text-[#9eb0ce]">
                Aún no hay fotografías de obras guardadas en este dispositivo. Al navegar o abrir proyectos con conexión, sus imágenes se guardarán en este dispositivo para verlas si se corta la conexión.
              </div>
            ) : (
              combinedProjects.map((entry) => {
                const { project, visited, cachedImagesCount, totalImagesCount } = entry;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => handleOpenProject(project)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left bg-[#0a101e]/40 hover:bg-[#1a2b4a]/80 transition-colors cursor-pointer group"
                  >
                    <div className="w-16 h-11 rounded-md overflow-hidden bg-[#132038] border border-[#24385c] shrink-0">
                      <ResponsivePicture
                        src={project.heroImage}
                        alt={project.title}
                        sizes="72px"
                        loading="eager"
                        className="block w-full h-full"
                        imgClassName="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-editorial editorial-title-list text-[17px] text-[#f3f6fb] group-hover:text-[#ffb52e] transition-colors truncate">
                        {project.title}
                      </div>
                      <div className="text-xs text-[#9eb0ce] flex items-center gap-1.5 truncate tabular-nums">
                        <span>{visited ? 'Visitada' : 'Portada guardada'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {cachedImagesCount}/{totalImagesCount} fotos
                        </span>
                      </div>
                    </div>

                    <ArrowUpRight className="w-4 h-4 text-[#9eb0ce] group-hover:text-[#ffb52e] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                  </button>
                );
              })
            )}
          </div>

          {snapshot.totalCachedImages > 0 && (
            <div className="px-4 py-2.5 border-t border-[#24385c] bg-[#101b30] flex items-center justify-between gap-2 text-xs text-[#9eb0ce]">
              <span className="truncate">Mantenga abierta esta página</span>
              <button
                type="button"
                disabled={isClearing}
                onClick={handleClearCache}
                className="inline-flex items-center gap-1 text-[#9eb0ce] hover:text-[#ffb52e] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isClearing ? 'Limpiando...' : 'Borrar fotos guardadas'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Compact Non-Intrusive Offline Status Bar */}
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-2.5 rounded-xl bg-[#0a101e]/95 backdrop-blur-md px-3.5 py-2.5 text-xs text-[#f3f6fb] shadow-xl border border-[#24385c]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <WifiOff className="w-4 h-4 text-[#ffb52e] shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="font-semibold text-[#f3f6fb] truncate">
              Sin conexión
            </div>
            <div className="text-xs text-[#9eb0ce] truncate tabular-nums">
              {visitedCount > 0
                ? `${visitedCount} ${visitedCount === 1 ? 'obra visitada' : 'obras visitadas'} · ${snapshot.totalCachedImages} fotos`
                : availableCount > 0
                  ? `${availableCount} ${availableCount === 1 ? 'portada lista' : 'portadas listas'}`
                  : 'Las fotos nuevas no se cargarán'}
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls="offline-reading-library"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 min-h-9 px-3 rounded-lg bg-[#1a2b4a] hover:bg-[#24385c] border border-[#24385c] text-xs font-semibold text-[#ffb52e] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Obras</span>
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
