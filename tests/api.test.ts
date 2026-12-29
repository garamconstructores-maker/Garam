import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { recentChatHistory } from '../src/shared/chatHistory.ts';
import { buildAdvisorPrompt } from '../src/server/advisorPrompt.ts';
import { LEAD_RETENTION_MONTHS } from '../src/shared/privacy.ts';
import { openTestDatabase, startTestServer, TEST_ADMIN_KEY, type TestServer } from './servidor-prueba.ts';

// Sin BASE_URL, las pruebas levantan su propio cf dev con una base D1 temporal.
// Con BASE_URL (por ejemplo, la URL publicada) se prueban contra ese servidor.
let BASE_URL = process.env.BASE_URL ?? '';
const ADMIN_KEY = process.env.BASE_URL ? (process.env.ADMIN_API_KEY ?? '') : TEST_ADMIN_KEY;
let server: TestServer | undefined;

before(async () => {
  if (BASE_URL) return;
  server = await startTestServer();
  BASE_URL = server.baseUrl;
}, { timeout: 480_000 });

after(async () => {
  await server?.stop();
});

describe('GARAM Constructores - API & Security Hardening Tests', () => {

  test('GET /api/health should return status healthy and server metrics', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.equal(data.status, 'healthy');
    assert.equal(data.service, 'GARAM Constructores API');
    assert.ok(typeof data.uptimeSeconds === 'number');
    assert.ok(typeof data.metrics?.memoryRssMb === 'number');
    assert.ok(typeof data.metrics?.persistedLeadsCount === 'number');
  });

  test('HTTP Response Headers must contain security headers', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(res.headers.get('strict-transport-security'));
    assert.ok(res.headers.get('permissions-policy'));
    assert.ok(res.headers.get('content-security-policy'));
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('GET /api/portfolio/data must return all 13 curated projects', async () => {
    const res = await fetch(`${BASE_URL}/api/portfolio/data`);
    assert.equal(res.status, 200);

    const data = await res.json();
    assert.ok(Array.isArray(data.projects));
    assert.equal(data.projects.length, 13);
    
    // Check Project 01 (Casa 33) and Project 02 (Casa AM)
    const casa33 = data.projects.find((p: any) => p.id === 'casa-33');
    const casaAm = data.projects.find((p: any) => p.id === 'casa-am');

    assert.ok(casa33, 'Casa 33 must exist');
    assert.ok(casaAm, 'Casa AM must exist');
    assert.equal(casaAm.number, '02');
    assert.ok(casaAm.gallery.length >= 4, 'Casa AM must have photos in gallery');
  });

  test('POST /api/estimate must reject requests without contact info', async () => {
    const res = await fetch(`${BASE_URL}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Sin Contacto' }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('canal de contacto') || data.error.includes('datos de la solicitud'));
  });

  test('POST /api/estimate should register valid inquiry with reference ticket', async () => {
    const res = await fetch(`${BASE_URL}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Arq. Valentina Mendoza',
        email: 'vmendoza@estudio-vm.com',
        phone: '+584120001122',
        service: 'Construcción Residencial de Lujo',
        area: '1.500 m²',
        location: 'La Castellana',
        timeline: '6 meses',
        consent: true,
      }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.referenceId.startsWith('GARAM-'));
  });

  test('cada solicitud envía un aviso por correo', { skip: !!process.env.BASE_URL }, async () => {
    const res = await fetch(`${BASE_URL}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Prueba Aviso', phone: '+584120001144', service: 'Residencial', area: '200 m²', location: 'Caracas', timeline: 'Por definir', consent: true }),
    });
    assert.equal(res.status, 201);
    const { referenceId } = await res.json();
    await new Promise((r) => setTimeout(r, 500));
    // En local, cf dev simula el envío y nuestro código deja constancia del resultado.
    assert.ok(server!.log().includes(`[AVISO ENVIADO] ${referenceId}`), server!.log().slice(-1_500));
  });

  test('el borrado diario elimina solo las solicitudes que superan el plazo', { skip: !!process.env.BASE_URL }, async () => {
    const DAY = 86_400_000;
    const limit = new Date();
    limit.setUTCMonth(limit.getUTCMonth() - LEAD_RETENTION_MONTHS);
    const database = openTestDatabase(server!.stateDir);
    const insert = database.prepare(
      "INSERT INTO leads (id, reference_id, created_at, name, service, area, location, timeline, consent_at) VALUES (?1, ?1, ?2, 'Prueba', 'Residencial', '1 m2', 'Caracas', 'Sin indicar', ?2)",
    );
    insert.run('CADUCADA', limit.getTime() - DAY);
    insert.run('VIGENTE', limit.getTime() + DAY);
    database.close();

    const cron = await fetch(`${BASE_URL}/cdn-cgi/local/scheduled`);
    assert.equal((await cron.text()).trim(), 'ok');
    const { leads } = await (await fetch(`${BASE_URL}/api/leads/export?format=json`, { headers: { 'x-admin-key': ADMIN_KEY } })).json();
    const references = leads.map((lead: any) => lead.referenceId);
    assert.ok(references.includes('VIGENTE'));
    assert.ok(!references.includes('CADUCADA'));
  });

  test('el asesor acepta una conversación larga ya recortada', { skip: !!process.env.BASE_URL }, async () => {
    const messages = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), text: 'x'.repeat(6_000) }));
    const res = await fetch(`${BASE_URL}/api/chat/consultant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hola', conversationHistory: recentChatHistory(messages) }),
    });
    // Sin clave de Gemini en las pruebas: 503 significa que la validación aceptó el mensaje.
    assert.equal(res.status, 503);
  });

  test('las instrucciones del asesor incluyen todas las obras publicadas', async () => {
    const data = await (await fetch(`${BASE_URL}/api/portfolio/data`)).json();
    const prompt = buildAdvisorPrompt(data.companyInfo, data.services, data.projects);
    for (const p of data.projects) assert.ok(prompt.includes(p.title), `falta ${p.title}`);
  });

  test('GET /api/leads/export must reject unauthenticated access', async () => {
    const res = await fetch(`${BASE_URL}/api/leads/export?format=json`);
    assert.ok([401, 503].includes(res.status));
  });

  test('Legacy filesystem endpoint POST /api/save-slide-image must be removed', async () => {
    const res = await fetch(`${BASE_URL}/api/save-slide-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideNumber: 1, dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }),
    });
    assert.equal(res.status, 404);
  });

  test('GET /api/leads/export returns the registered leads with the admin key', { skip: !ADMIN_KEY }, async () => {
    const jsonRes = await fetch(`${BASE_URL}/api/leads/export?format=json`, { headers: { 'x-admin-key': ADMIN_KEY } });
    assert.equal(jsonRes.status, 200);
    const data = await jsonRes.json();
    assert.ok(data.leads.some((lead: any) => lead.name === 'Arq. Valentina Mendoza'));

    const csvRes = await fetch(`${BASE_URL}/api/leads/export?format=csv`, { headers: { 'x-admin-key': ADMIN_KEY } });
    assert.equal(csvRes.status, 200);
    assert.ok((await csvRes.text()).startsWith('referenceId,createdAt,name'));
  });

  test('POST /api/estimate stores the origin and the export returns it', { skip: !ADMIN_KEY }, async () => {
    const res = await fetch(`${BASE_URL}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prueba Origen',
        phone: '+584120001133',
        service: 'Residencial',
        area: '500 - 1.500 m²',
        location: 'Galipán / El Ávila',
        timeline: 'Por definir',
        origin: 'ficha:casa-am',
        consent: true,
      }),
    });
    assert.equal(res.status, 201);
    const exported = await (await fetch(`${BASE_URL}/api/leads/export?format=json`, { headers: { 'x-admin-key': ADMIN_KEY } })).json();
    const lead = exported.leads.find((l: any) => l.name === 'Prueba Origen');
    assert.equal(lead?.origin, 'ficha:casa-am');
  });

  test('POST /api/estimate rejects an origin with invalid characters', async () => {
    const res = await fetch(`${BASE_URL}/api/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'X', phone: '+584120001133', service: 'Residencial', area: '1', location: 'Caracas', timeline: 'Ya', origin: '<script>', consent: true }),
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/eventos counts funnel events and rejects unknown ones', async () => {
    const ok = await fetch(`${BASE_URL}/api/eventos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'ficha_abierta', origin: 'ficha:fendi' }),
    });
    assert.equal(ok.status, 204);
    const bad = await fetch(`${BASE_URL}/api/eventos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'clic_cualquiera' }),
    });
    assert.equal(bad.status, 400);
  });

  test('GET /api/eventos/resumen is protected and sums the events', { skip: !ADMIN_KEY }, async () => {
    const anonymous = await fetch(`${BASE_URL}/api/eventos/resumen`);
    assert.ok([401, 503].includes(anonymous.status));
    await fetch(`${BASE_URL}/api/eventos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'ficha_abierta', origin: 'ficha:fendi' }),
    });
    const res = await fetch(`${BASE_URL}/api/eventos/resumen?dias=7`, { headers: { 'x-admin-key': ADMIN_KEY } });
    assert.equal(res.status, 200);
    const data = await res.json();
    const row = data.eventos.find((e: any) => e.event === 'ficha_abierta' && e.origin === 'ficha:fendi');
    assert.ok(row && Number(row.total) >= 2, 'el embudo debe sumar los dos eventos');
  });

  test('GET /api/leads/export must remain protected for both formats', async () => {
    const jsonRes = await fetch(`${BASE_URL}/api/leads/export?format=json`);
    const csvRes = await fetch(`${BASE_URL}/api/leads/export?format=csv`);
    assert.ok([401, 503].includes(jsonRes.status));
    assert.ok([401, 503].includes(csvRes.status));
  });
});
