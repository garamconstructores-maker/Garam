import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

import { cloudflare } from "@cloudflare/vite-plugin";

const rootDir = typeof import.meta.dirname !== 'undefined' 
  ? import.meta.dirname 
  : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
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