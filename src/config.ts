// Public site configuration, read from VITE_* environment variables at build time.
// The fallback number is a placeholder: set VITE_WHATSAPP_NUMBER in .env before deploying.
const PLACEHOLDER_WHATSAPP_NUMBER = '584141234567';

export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER || PLACEHOLDER_WHATSAPP_NUMBER).replace(/\D/g, '');

export const buildWhatsAppUrl = (encodedText: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedText}`;

// Optional external media CDN origin (e.g. https://media.garamconstructores.com on Cloudflare R2).
// In local dev without VITE_MEDIA_BASE_URL, relative /obras/... paths load from public/.
export const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL || '').replace(/\/+$/, '');

export const resolveMediaUrl = (mediaPath: string) => {
  if (!mediaPath) return '';
  if (/^https?:\/\//i.test(mediaPath)) return mediaPath;
  return MEDIA_BASE_URL ? `${MEDIA_BASE_URL}${mediaPath}` : mediaPath;
};
