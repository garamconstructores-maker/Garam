import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

import { cloudflare } from "@cloudflare/vite-plugin";

const rootDir = typeof import.meta.dirname !== 'undefined' 
  ? import.meta.dirname 
  : path.dirname(fileURLToPath(import.meta.url));

// Valores de ejemplo de src/config.ts: nunca deben llegar a producción.
const PLACEHOLDERS: Record<string, string> = {
  VITE_WHATSAPP_NUMBER: '584141234567',
  VITE_CONTACT_PHONE: '+58 (212) 999-8800',
};

/** Detiene el build de producción si falta un dato de contacto o trae el valor de ejemplo. */
function assertContactEnv(mode: string) {
  const env = { ...loadEnv(mode, rootDir, 'VITE_'), ...process.env };
  const digits = (value = '') => value.replace(/\D/g, '');
  const problems = Object.entries(PLACEHOLDERS).flatMap(([key, placeholder]) => {
    const value = env[key]?.trim();
    if (!value) return [`${key} no está definida`];
    if (digits(value) === digits(placeholder)) return [`${key} tiene el número de ejemplo (${placeholder})`];
    return [];
  });
  if (problems.length) {
    throw new Error(
      `Datos de contacto sin configurar:\n- ${problems.join('\n- ')}\n` +
        'Defínelos en .env.production (son públicos) antes de construir para producción.'
    );
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') assertContactEnv(mode);
  return {
    // El build SSR del prerenderizado (scripts/prerender.mjs) no usa el plugin de Cloudflare.
    plugins: [react(), tailwindcss(), ...(process.env.GARAM_PRERENDER
      ? []
      : [
          cloudflare({
            // Las pruebas (tests/servidor-prueba.ts) usan una base D1 local temporal.
            persistState: process.env.GARAM_STATE_DIR ? { path: process.env.GARAM_STATE_DIR } : true,
          }),
        ])],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            // Solo React va aparte (cacheable entre despliegues). El resto lo reparte Rolldown:
            // así framer-motion y zod quedan en el chunk lazy del formulario y no en la entrada.
            if (/node_modules[\/](react|react-dom|scheduler)[\/]/.test(id)) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});