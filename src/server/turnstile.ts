// Comprueba en Cloudflare la verificación antibots que el navegador adjunta al formulario.
// Recibe la clave como argumento para poder probarse fuera del Worker.
import { TURNSTILE_ACTION } from '../shared/turnstile.ts';

// Los demás dominios redirigen al canónico, así que el formulario solo se envía desde este.
const EXPECTED_HOSTNAME = 'www.garamconstructores.com';
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
// Claves públicas de prueba de Cloudflare: devuelven un dominio y una acción ficticios.
const TEST_SECRET = /^[123]x0{20,}/;

interface SiteverifyResult {
  success: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
}

export async function isHuman(secret: string, token: string | undefined, clientIp: string | null): Promise<boolean> {
  if (!secret) {
    console.error('[ANTIBOTS] Falta TURNSTILE_SECRET_KEY: el formulario funciona sin protección');
    return true;
  }
  if (!token) return false;

  let result: SiteverifyResult;
  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, ...(clientIp ? { remoteip: clientIp } : {}) }),
      signal: AbortSignal.timeout(5_000),
    });
    result = await response.json();
  } catch (error) {
    // Si el servicio de Cloudflare no responde, se acepta: el visitante no puede provocarlo
    // y perder la solicitud de un cliente es peor que dejar pasar un envío no deseado.
    console.error('[ANTIBOTS] Turnstile no respondió; se acepta la solicitud:', error);
    return true;
  }

  const valid =
    result.success &&
    (TEST_SECRET.test(secret) || (result.action === TURNSTILE_ACTION && result.hostname === EXPECTED_HOSTNAME));
  if (!valid) {
    console.warn(`[ANTIBOTS] Rechazada: ${(result['error-codes'] ?? []).join(', ') || `${result.hostname} ${result.action}`}`);
  }
  return valid;
}
