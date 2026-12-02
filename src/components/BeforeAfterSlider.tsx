import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ChevronsLeftRight, Sparkles } from 'lucide-react';
import { ResponsivePicture } from './ResponsivePicture';

interface BeforeAfterSliderProps {
  beforeImage: string;
  afterImage: string;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
  className?: string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeImage,
  afterImage,
  beforeLabel = 'Antes · Estado Previo',
  afterLabel = 'Después · Obra Entregada',
  caption,
  className = '',
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback(
    (clientX: number) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      let percentage = (x / rect.width) * 100;
      if (percentage < 0) percentage = 0;
      if (percentage > 100) percentage = 100;
      setSliderPosition(percentage);
    },
    []
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isDragging) return;
      handleMove(e.touches[0].clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      handleMove(e.clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        ref={containerRef}
        role="slider"
        aria-label="Comparador interactivo de antes y después"
        aria-valuenow={Math.round(sliderPosition)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            setSliderPosition((p) => Math.max(0, p - 5));
          } else if (e.key === 'ArrowRight') {
            setSliderPosition((p) => Math.min(100, p + 5));
          }
        }}
        className="relative w-full aspect-[4/3] sm:aspect-[16/9] rounded-xl sm:rounded-2xl overflow-hidden select-none touch-none cursor-ew-resize border border-brand-stone bg-slate-950 shadow-md group focus:outline-none focus:ring-2 focus:ring-brand-ink dark:focus:ring-brand-copper"
        onMouseDown={(e) => {
          setIsDragging(true);
          handleMove(e.clientX);
        }}
        onTouchStart={(e) => {
          setIsDragging(true);
          handleMove(e.touches[0].clientX);
        }}
      >
        {/* After Image (Background full width) */}
        <ResponsivePicture
          src={afterImage}
          alt={afterLabel}
          sizes="(max-width: 767px) 100vw, 960px"
          loading="eager"
          className="contents"
          imgClassName="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Before Image (Responsive CSS clip-path overlay) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
        >
          <ResponsivePicture
            src={beforeImage}
            alt={beforeLabel}
            sizes="(max-width: 767px) 100vw, 960px"
            loading="eager"
            className="contents"
            imgClassName="absolute inset-0 w-full h-full object-cover object-center"
          />
        </div>

        {/* Slider Divider Line */}
        <div
          className="absolute top-0 bottom-0 w-0.5 sm:w-1 bg-white shadow-2xl z-20 pointer-events-none"
          style={{ left: `${sliderPosition}%` }}
        >
          {/* Draggable Knob */}
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white dark:bg-[#132038] text-brand-ink flex items-center justify-center shadow-2xl border-2 border-brand-ink dark:border-brand-copper transition-transform group-hover:scale-110 active:scale-95">
            <ChevronsLeftRight className="w-4 h-4 sm:w-5 sm:h-5 text-brand-ink dark:text-brand-copper-light" />
          </div>
        </div>

        {/* Top Floating Badges */}
        <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 z-10 max-w-[44%] truncate px-2.5 sm:px-3 py-1 bg-black/70 text-white text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md rounded-full border border-white/20 shadow-sm pointer-events-none">
          {beforeLabel}
        </div>

        <div className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-10 max-w-[44%] px-2.5 sm:px-3 py-1 bg-white/95 dark:bg-[#132038]/95 text-brand-ink text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md rounded-full border border-brand-stone shadow-sm pointer-events-none flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-brand-copper shrink-0" />
          <span className="truncate">{afterLabel}</span>
        </div>

        {/* Bottom Hint */}
        <div className="hidden sm:flex absolute bottom-3 inset-x-0 justify-center z-10 pointer-events-none">
          <span className="px-3 py-1 bg-black/50 text-white/80 text-[10px] font-mono tracking-wide backdrop-blur-sm rounded-full">
            ← Arrastre para comparar transformación →
          </span>
        </div>
      </div>

      {caption && (
        <p className="text-xs text-brand-muted font-medium text-center">
          {caption}
        </p>
      )}
    </div>
  );
};
