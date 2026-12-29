import { useCallback, useEffect, useRef } from 'react';
import { TURNSTILE_SITE_KEY } from '../config';

// Verificación antibots de Cloudflare. Se carga al abrir el formulario y solo se muestra
// si Cloudflare necesita que la persona intervenga.
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TOKEN_TIMEOUT_MS = 10_000;

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      // Permite reintentarlo al volver a abrir el formulario.
      loading = null;
      script.remove();
      reject(new Error('No se pudo cargar Turnstile'));
    };
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

export function useTurnstile(action: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const token = useRef('');
  const waiting = useRef<((token: string) => void) | null>(null);
  // Cloudflare ha mostrado la casilla y espera a que la persona la marque.
  const needsInteraction = useRef(false);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetId.current = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          language: 'es',
          appearance: 'interaction-only',
          theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
          'before-interactive-callback': () => {
            needsInteraction.current = true;
            waiting.current?.('');
          },
          'error-callback': (code: string) => {
            console.error(`Turnstile: error ${code}`);
            needsInteraction.current = false;
            return true;
          },
          callback: (value: string) => {
            needsInteraction.current = false;
            token.current = value;
            waiting.current?.(value);
          },
          'expired-callback': () => {
            token.current = '';
          },
        });
      })
      .catch((error) => console.error(error));
    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
      token.current = '';
      needsInteraction.current = false;
    };
  }, [action]);

  /** Espera la verificación; devuelve '' si no llega a tiempo o si hay que marcar la casilla. */
  const getToken = useCallback(
    () =>
      new Promise<string>((resolve) => {
        if (token.current || needsInteraction.current) return resolve(token.current);
        const timer = window.setTimeout(() => finish(''), TOKEN_TIMEOUT_MS);
        const finish = (value: string) => {
          window.clearTimeout(timer);
          waiting.current = null;
          resolve(value);
        };
        waiting.current = finish;
      }),
    [],
  );

  /** Cada verificación sirve para un solo envío: tras un error hay que pedir otra. */
  const reset = useCallback(() => {
    token.current = '';
    needsInteraction.current = false;
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  }, []);

  return { enabled: Boolean(TURNSTILE_SITE_KEY), containerRef, needsInteraction, getToken, reset };
}
