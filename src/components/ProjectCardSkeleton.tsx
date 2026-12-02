import React from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

export type ProjectCardSkeletonVariant = 'flagship' | 'grid' | 'preview';

interface ProjectCardSkeletonProps {
  isLoaded: boolean;
  variant?: ProjectCardSkeletonVariant;
}

export const ProjectCardSkeleton: React.FC<ProjectCardSkeletonProps> = ({
  isLoaded,
  variant = 'grid',
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      data-skeleton-variant={variant}
      data-skeleton-visible={String(!isLoaded)}
      className={`pointer-events-none absolute inset-0 z-10 overflow-hidden midnight-navy-skeleton transition-opacity ${
        shouldReduceMotion
          ? 'duration-150'
          : 'duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]'
      } ${isLoaded ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* Subtle architectural reticle grid in Midnight Navy */}
      <div className="absolute inset-0 midnight-navy-skeleton__grid opacity-80" />

      {/* Inner hairline framing line */}
      <div className="absolute inset-4 rounded-xl border border-[#24385c]/45" />

      {/* Diagonal Midnight Navy & Copper shimmer sweep (unmounted once loaded) */}
      {!isLoaded && <div className="absolute inset-0 midnight-navy-skeleton-sweep" />}

      {/* Bottom editorial skeleton placeholders matching card hierarchy */}
      {variant === 'preview' ? (
        <div className="absolute inset-x-4 bottom-3 flex items-center justify-between gap-3">
          <div className="h-3 w-32 rounded-sm bg-[#1a2b4a] border border-[#24385c]/60" />
          <div className="h-3 w-16 rounded-sm bg-[#1a2b4a] border border-[#24385c]/60" />
        </div>
      ) : (
        <div
          className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 ${
            variant === 'flagship' ? 'p-6 sm:p-10' : 'p-5 sm:p-7'
          }`}
        >
          <div className="space-y-2.5 min-w-0 flex-1 max-w-xl">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-20 rounded-sm bg-[#1a2b4a] border border-[#24385c]/60" />
              <span className="h-2.5 w-28 rounded-sm bg-[#1a2b4a] border border-[#24385c]/60" />
            </div>
            <div
              className={`rounded-md bg-[#1a2b4a]/90 border border-[#24385c]/70 ${
                variant === 'flagship'
                  ? 'h-8 sm:h-11 lg:h-12 w-3/4 max-w-md'
                  : 'h-6 sm:h-8 w-4/5 max-w-xs'
              }`}
            />
          </div>

          <span
            className={`rounded-full bg-[#1a2b4a] border border-[#24385c]/80 shrink-0 ${
              variant === 'flagship' ? 'size-10 sm:size-11' : 'size-9'
            }`}
          />
        </div>
      )}
    </div>
  );
};
