import React from 'react';

interface ChapterKickerProps {
  label: string;
  /** Número del capítulo ('01'…'04'), el mismo que muestra el folio del encabezado. */
  number?: string;
  /** Color del rótulo: cobre claro sobre la banda navy o cobre de marca sobre el papel. */
  tone: 'band' | 'paper';
}

/**
 * Rótulo de capítulo común a todas las secciones editoriales: filete, número opcional
 * y nombre en mono ("02 · Servicios"). El punto medio es decorativo y se oculta al lector.
 */
export const ChapterKicker: React.FC<ChapterKickerProps> = ({ label, number, tone }) => {
  const color = tone === 'band' ? 'text-[var(--brand-band-accent)]' : 'text-brand-copper';
  const rule = tone === 'band' ? 'bg-[var(--brand-band-accent)]' : 'bg-brand-copper';
  return (
    <div className={`flex items-center gap-3 font-mono text-xs uppercase tracking-[0.18em] ${color}`}>
      <span aria-hidden="true" className={`h-px w-8 ${rule}`} />
      <span>
        {number && (
          <>
            {number} <span aria-hidden="true">·</span>{' '}
          </>
        )}
        {label}
      </span>
    </div>
  );
};
