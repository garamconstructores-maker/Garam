// Worker de Cloudflare: las rutas /api/* las atiende la aplicación Express;
// el resto lo sirven los assets estáticos (ver runWorkerFirst en cloudflare.config.ts).
// El cron diario borra las solicitudes antiguas.
import type { Server } from 'node:http';
import { httpServerHandler } from 'cloudflare:node';
import { app } from './server/app.ts';
import { deleteExpiredLeads } from './server/retention.ts';

const PORT = 3000;

// En desarrollo, cambiar un archivo que usa el servidor vuelve a evaluar este módulo dentro
// del mismo isolate, donde el servidor anterior sigue ocupando el puerto. Un segundo
// app.listen(PORT) fallaba con EADDRINUSE y toda la API respondía 500. Por eso el servidor
// se guarda en globalThis: si ya existe, se conserva y solo pasa a atender la app nueva.
const holder = globalThis as typeof globalThis & { __garamHttpServer?: Server };

if (holder.__garamHttpServer) {
  holder.__garamHttpServer.removeAllListeners('request');
  holder.__garamHttpServer.on('request', app);
} else {
  holder.__garamHttpServer = app.listen(PORT);
}

const http = httpServerHandler({ port: PORT });

export default {
  fetch: (request: Request, env: unknown, ctx: unknown) => http.fetch(request, env, ctx),
  scheduled: () => deleteExpiredLeads(),
};
