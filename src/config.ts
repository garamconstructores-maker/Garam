// Public site configuration, read from VITE_* environment variables at build time.
// Los números de ejemplo solo sirven en desarrollo: vite.config.ts detiene el build de
// producción si faltan VITE_WHATSAPP_NUMBER o VITE_CONTACT_PHONE, o si traen estos valores.
export const PLACEHOLDER_WHATSAPP_NUMBER = '584141234567';
export const PLACEHOLDER_CONTACT_PHONE = '+58 (212) 999-8800';

export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER || PLACEHOLDER_WHATSAPP_NUMBER).replace(/\D/g, '');

/** Teléfono fijo tal como se muestra en el pie (el enlace tel: se deriva de él). */
export const CONTACT_PHONE = (import.meta.env.VITE_CONTACT_PHONE || PLACEHOLDER_CONTACT_PHONE).trim();

export const buildWhatsAppUrl = (encodedText: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedText}`;

// Optional external media CDN origin (e.g. https://media.garamconstructores.com on Cloudflare R2).
// In local dev without VITE_MEDIA_BASE_URL, relative /obras/... paths load from public/.
export const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL || '').replace(/\/+$/, '');

export const resolveMediaUrl = (mediaPath: string) => {
  if (!mediaPath) return '';
  if (/^https?:\/\//i.test(mediaPath)) return mediaPath;
  return MEDIA_BASE_URL ? `${MEDIA_BASE_URL}${mediaPath}` : mediaPath;
};
