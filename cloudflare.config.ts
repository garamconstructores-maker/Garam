import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "garam-web",
    compatibilityDate: "2026-09-21",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
    // Dominio canónico: www.garamconstructores.com. Los demás hostnames existen para que las
    // reglas de redirección de cada zona los envíen con 301 al canónico (ver docs/decisiones/0003).
    domains: ["www.garamconstructores.com", "garamconstructores.com", "www.garam.com.co", "garam.com.co"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      // Publicada, una dirección inexistente llega al Worker, que responde 404 (src/worker.ts).
      // En desarrollo no hay páginas prerenderizadas: todas salen de index.html.
      notFoundHandling: mode === "production" ? "none" : "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    // Borrado diario de solicitudes antiguas (src/server/retention.ts), a las 06:17 UTC.
    triggers: [triggers.scheduled({ schedule: "17 6 * * *" })],
    env: {
      ASSETS: bindings.assets(),
      GEMINI_API_KEY: bindings.secret(),
      ADMIN_API_KEY: bindings.secret(),
      // Verificación antibots del formulario (src/server/turnstile.ts).
      TURNSTILE_SECRET_KEY: bindings.secret(),
      // Base D1 de prospectos; migraciones en migrations/.
      DB: bindings.d1({ id: "b453f836-8bd6-4031-a2e1-57be9db6e27b", name: "garam-leads" }),
      // Aviso de cada solicitud (src/server/leadEmail.ts). El binding solo puede escribir de
      // avisos@ a contacto@, que debe estar verificado como destino en Email Routing.
      EMAIL: bindings.sendEmail({
        allowedSenderAddresses: ["avisos@garam.com.co"],
        allowedDestinationAddresses: ["contacto@garam.com.co"],
      }),
      // Límites por IP de visitante (src/server/app.ts). Cloudflare los cuenta en cada
      // ubicación de su red, no en memoria de cada instancia. Ventanas de 60 s (10 o 60).
      RL_ASESOR: bindings.rateLimit({ namespace: "1001", simple: { limit: 6, period: 60 } }),
      RL_COTIZACION: bindings.rateLimit({ namespace: "1002", simple: { limit: 5, period: 60 } }),
      RL_ADMIN: bindings.rateLimit({ namespace: "1003", simple: { limit: 10, period: 60 } }),
      RL_EMBUDO: bindings.rateLimit({ namespace: "1004", simple: { limit: 30, period: 60 } }),
    },
  },
}));
