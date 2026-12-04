import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { ResponsivePicture } from './ResponsivePicture';

interface BeforeAfterSliderProps {
  beforeImage: string;
  afterImage: string;
  beforeLabel?: string;
  afterLabel?: string;
  caption?: string;
  className?: string;
  /** Texto alternativo de cada foto; por defecto, su rótulo. */
  beforeAlt?: string;
  afterAlt?: string;
  /** Nombre accesible del control deslizante. */
  ariaLabel?: string;
  /** id de un texto externo que describe la comparación (p. ej. un figcaption). */
  ariaDescribedBy?: string;
  /** Proporción del marco; debe coincidir con la del póster si lo hay. */
  aspectClassName?: string;
  sizes?: string;
  /** Posición inicial en % de la foto «antes» visible. */
  initialPosition?: number;
  /** Lleva el foco al tirador al montarse (cuando sustituye al botón que lo cargó). */
  autoFocus?: boolean;
  /** Color del filete y del pie: papel (ficha) o banda navy. */
  tone?: 'paper' | 'band';
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
/** Píxeles de movimiento antes de decidir entre arrastre horizontal y scroll vertical. */
const DRAG_THRESHOLD = 8;

/**
 * Comparador antes/después. El tirador es el control (role="slider") y responde a
 * flechas, Re Pág/Av Pág, Inicio y Fin; el marco entero se arrastra con eventos de puntero.
 */
export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeImage,
  afterImage,
  beforeLabel = 'Antes',
  afterLabel = 'Después',
  caption,
  className = '',
  beforeAlt,
  afterAlt,
  ariaLabel = 'Comparar antes y después',
  ariaDescribedBy,
  aspectClassName = 'aspect-[4/3] sm:aspect-[16/9]',
  sizes = '(max-width: 767px) 100vw, 960px',
  initialPosition = 50,
  autoFocus = false,
  tone = 'paper',
}) => {
  const [position, setPosition] = useState(() => clamp(initialPosition));
  const [dragging, setDragging] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  // Toque o lápiz aún sin decidir: punto de inicio del gesto
  const pendingRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const captionId = React.useId();

  useEffect(() => {
    if (autoFocus) thumbRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const moveTo = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width === 0) return;
    setPosition(clamp(((clientX - rect.left) / rect.width) * 100));
  }, []);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    thumbRef.current?.focus({ preventScroll: true });
    setDragging(true);
    moveTo(e.clientX);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      // Ratón: solo botón principal, arrastre inmediato
      if (e.button !== 0) return;
      e.preventDefault();
      startDrag(e);
      return;
    }
    // Táctil y lápiz: se decide en el movimiento si es arrastre horizontal o scroll vertical
    pendingRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      moveTo(e.clientX);
      return;
    }
    const pending = pendingRef.current;
    if (!pending || pending.id !== e.pointerId) return;
    const dx = Math.abs(e.clientX - pending.x);
    const dy = Math.abs(e.clientY - pending.y);
    if (dx > DRAG_THRESHOLD && dx > dy) {
      pendingRef.current = null;
      startDrag(e);
    } else if (dy > DRAG_THRESHOLD && dy >= dx) {
      // Gesto vertical: se deja al scroll de la página
      pendingRef.current = null;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const pending = pendingRef.current;
    if (pending && pending.id === e.pointerId) {
      // Toque sin desplazamiento: salta a esa posición
      pendingRef.current = null;
      thumbRef.current?.focus({ preventScroll: true });
      moveTo(e.clientX);
    }
    endDrag(e);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointercancel') pendingRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, (p: number) => number> = {
      ArrowLeft: (p) => p - 5,
      ArrowDown: (p) => p - 5,
      ArrowRight: (p) => p + 5,
      ArrowUp: (p) => p + 5,
      PageDown: (p) => p - 10,
      PageUp: (p) => p + 10,
      Home: () => 0,
      End: () => 100,
    };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    setPosition((p) => clamp(step(Math.round(p))));
  };

  const value = Math.round(position);
  const describedBy = [ariaDescribedBy, caption ? captionId : null].filter(Boolean).join(' ') || undefined;
  const frameBorder = tone === 'band' ? 'border-[var(--brand-band-line)]' : 'border-brand-stone';
  const captionColor = tone === 'band' ? 'text-[var(--brand-band-muted)]' : 'text-brand-muted';

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        ref={frameRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
        className={`relative w-full overflow-hidden rounded-[2px] border bg-[#060a14] select-none touch-pan-y ${
          dragging ? 'cursor-grabbing' : 'cursor-ew-resize'
        } ${frameBorder} ${aspectClassName}`}
      >
        {/* Después: foto completa al fondo */}
        <ResponsivePicture
          src={afterImage}
          alt={afterAlt ?? afterLabel}
          sizes={sizes}
          loading="eager"
          className="contents"
          imgClassName="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Antes: recortada desde la derecha según la posición */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <ResponsivePicture
            src={beforeImage}
            alt={beforeAlt ?? beforeLabel}
            sizes={sizes}
            loading="eager"
            className="contents"
            imgClassName="absolute inset-0 h-full w-full object-cover object-center"
          />
        </div>

        {/* Rótulos fijos con fondo sólido (contraste AA sobre cualquier foto) */}
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-10 max-w-[44%] truncate rounded-[2px] bg-[#0d1527] px-2 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f7f4ee] sm:left-3.5 sm:top-3.5">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 max-w-[44%] truncate rounded-[2px] bg-[#f7f4ee] px-2 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0d1527] sm:right-3.5 sm:top-3.5">
          {afterLabel}
        </span>

        {/* Filete divisor */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 -translate-x-1/2 bg-[#f7f4ee]"
          style={{ left: `${position}%` }}
        />

        {/* Tirador: es el control accesible */}
        <div
          ref={thumbRef}
          role="slider"
          tabIndex={0}
          aria-label={ariaLabel}
          aria-describedby={describedBy}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={`${value} % antes`}
          onKeyDown={onKeyDown}
          className="absolute top-1/2 z-30 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[2px] border border-[#0d1527] bg-[#f7f4ee] text-[#0d1527] outline-none focus-visible:ring-2 focus-visible:ring-[#0d1527] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f4ee]"
          style={{ left: `${position}%` }}
        >
          <ChevronsLeftRight aria-hidden="true" className="size-5" />
        </div>
      </div>

      {caption && (
        <p id={captionId} className={`text-xs leading-relaxed ${captionColor}`}>
          {caption}
        </p>
      )}
    </div>
  );
};
