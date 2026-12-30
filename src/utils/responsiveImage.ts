// Variantes de 640 y 1280 px que scripts/imagenes-responsivas.mjs genera junto a cada
// foto web de /obras/ (la original mide 1920 px). Las maestras 8K no tienen variantes.
export const VARIANT_WIDTHS = [640, 1280] as const;
type VariantWidth = (typeof VARIANT_WIDTHS)[number];

export const hasVariants = (url: string) =>
  url.startsWith('/obras/') && url.endsWith('.webp') && !/-(?:8k|640|1280)\.webp$/.test(url);

export const variantUrl = (url: string, width: VariantWidth) =>
  hasVariants(url) ? url.replace(/\.webp$/, `-${width}.webp`) : url;

/** srcset con las tres anchuras, o undefined si la foto no tiene variantes. */
export const responsiveSrcSet = (url: string) =>
  hasVariants(url)
    ? `${variantUrl(url, 640)} 640w, ${variantUrl(url, 1280)} 1280w, ${url} 1920w`
    : undefined;

/** La variante que conviene al ancho de esta pantalla. */
export function resolvePreferredCatalogUrl(url: string): string {
  const normalized = url.trim();
  if (!hasVariants(normalized)) {
    return normalized;
  }

  const hasViewportWidth =
    typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0;
  const dpr = typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number'
    ? window.devicePixelRatio
    : 1;
  const effectiveWidth = hasViewportWidth ? window.innerWidth * dpr : 1920;

  if (effectiveWidth <= 640) return variantUrl(normalized, 640);
  if (effectiveWidth <= 1280) return variantUrl(normalized, 1280);
  return normalized;
}
