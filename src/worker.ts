// Worker de Cloudflare: las rutas /api/* las atiende la aplicación Express;
// el resto lo sirven los assets estáticos (ver runWorkerFirst en cloudflare.config.ts) y,
// si no existe, llega aquí para responder 404.
// El cron diario borra las solicitudes antiguas.
import type { Server } from 'node:http';
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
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

/**
 * Un 404 nunca se guarda. Servido como asset llevaba la caché de un año de /assets/*: quien pedía un archivo
 * en pleno cambio de versión se quedaba sin él hasta la publicación siguiente.
 */
const notFound = async (request: Request) => {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith('/assets/')) {
    return new Response('No existe', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  const page = await env.ASSETS.fetch(new URL('/404', request.url));
  const headers = new Headers(page.headers);
  headers.set('Cache-Control', 'no-store');
  headers.delete('ETag');
  return new Response(request.method === 'HEAD' ? null : page.body, { status: 404, headers });
};

export default {
  fetch: (request: Request, bindings: unknown, ctx: unknown) =>
    new URL(request.url).pathname.startsWith('/api/') ? http.fetch(request, bindings, ctx) : notFound(request),
  scheduled: () => deleteExpiredLeads(),
};
