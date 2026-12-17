// SVG Fallback for Architectural Images
export const ARCHITECTURAL_FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1d1c2b" />
          <stop offset="50%" stop-color="#312e5f" />
          <stop offset="100%" stop-color="#0d1527" />
        </linearGradient>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <rect width="100%" height="100%" fill="url(#grid)" />
      
      <!-- Architectural Framing Lines -->
      <line x1="80" y1="80" x2="720" y2="80" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />
      <line x1="80" y1="420" x2="720" y2="420" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />
      <line x1="80" y1="80" x2="80" y2="420" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />
      <line x1="720" y1="80" x2="720" y2="420" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />

      <!-- Official Isotipo Emblem -->
      <g transform="translate(400 222) scale(1.05) translate(-379.8 -67.0)">
        <g fill="none" stroke="#ffffff" stroke-width="3.0" stroke-linejoin="miter" stroke-linecap="butt">
          <polyline points="368.1,72.6 368.1,38.6 381.6,28.6 401.6,43.9 401.6,105.4" />
          <line x1="381.6" y1="28.6" x2="381.6" y2="103" />
        </g>
        <rect x="358" y="101.8" width="31.6" height="3.6" fill="#ffffff" />
      </g>
      <text x="400" y="320" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="500" fill="rgba(255,255,255,0.68)" text-anchor="middle" letter-spacing="2.2">GARAM CONSTRUCTORES · REGISTRO OFICIAL</text>
    </svg>
  `);

export function handleImageError(
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  fallbackSrc?: string
) {
  const target = e.currentTarget;
  if (fallbackSrc && target.src !== fallbackSrc && !target.src.endsWith(fallbackSrc)) {
    target.src = fallbackSrc;
  } else if (target.src !== ARCHITECTURAL_FALLBACK_SVG) {
    target.src = ARCHITECTURAL_FALLBACK_SVG;
  }
}
