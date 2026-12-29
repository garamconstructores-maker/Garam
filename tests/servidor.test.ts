// Piezas del servidor que no necesitan levantar cf dev: CSV, correo de aviso e historial del chat.
import { afterEach, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from '../src/server/csv.ts';
import { buildLeadEmail } from '../src/server/leadEmail.ts';
import { isHuman } from '../src/server/turnstile.ts';
import { chatSchema } from '../src/shared/apiContracts.ts';
import { recentChatHistory } from '../src/shared/chatHistory.ts';

const LEAD = {
  referenceId: 'GARAM-1234ABCD',
  name: 'Ana Núñez',
  email: 'ana@example.com',
  phone: '+58 412 000-0000',
  service: 'Residencial',
  area: '500 m²',
  location: 'Altamira',
  timeline: '6 meses',
};

describe('Exportación CSV', () => {
  test('neutraliza lo que Excel ejecutaría como fórmula', () => {
    for (const text of ['=HYPERLINK("http://x")', '+cmd|calc', '-2+SUM(A1)', '@SUM(A1)', '\t=1+1', ' =1+1']) {
      assert.ok(csvCell(text).startsWith(`"'`), text);
    }
  });

  test('respeta teléfonos, texto normal, comillas y vacíos', () => {
    assert.equal(csvCell('+58 412 000-0000'), '"+58 412 000-0000"');
    assert.equal(csvCell('Casa "Los Pinos"'), '"Casa ""Los Pinos"""');
    assert.equal(csvCell(null), '""');
    assert.equal(csvCell(new Date(0)), '"1970-01-01T00:00:00.000Z"');
  });

  test('lleva BOM para que Excel muestre las tildes', () => {
    assert.equal(toCsv(['name'], [{ name: 'Núñez' }]), '\uFEFFname\r\n"Núñez"');
  });
});

describe('Correo de aviso', () => {
  test('incluye los datos y permite responder al cliente', () => {
    const mail = buildLeadEmail(LEAD);
    assert.equal(mail.to, 'contacto@garam.com.co');
    assert.equal(mail.replyTo, 'ana@example.com');
    for (const value of Object.values(LEAD)) assert.ok(mail.text.includes(value), value);
  });

  test('escapa HTML y no deja saltos de línea en el asunto', () => {
    const mail = buildLeadEmail({ ...LEAD, name: 'Ana\r\nBcc: x@example.com', comments: '<img src=x onerror=alert(1)>' });
    assert.ok(!/[\r\n]/.test(mail.subject));
    assert.ok(!mail.html.includes('<img'));
  });

  test('sin correo del cliente no pone dirección de respuesta', () => {
    const mail = buildLeadEmail({ ...LEAD, email: '' });
    assert.ok(!('replyTo' in mail));
    assert.ok(mail.text.includes('contáctelo por teléfono'));
  });
});

describe('Verificación antibots', () => {
  const SECRET = 'clave-de-prueba';
  const reply = (body: object) => mock.method(globalThis, 'fetch', async () => Response.json(body));
  const VALID = { success: true, action: 'cotizacion', hostname: 'www.garamconstructores.com' };
  afterEach(() => mock.restoreAll());

  test('acepta una verificación válida de este formulario y dominio', async () => {
    reply(VALID);
    assert.equal(await isHuman(SECRET, 'token', '203.0.113.1'), true);
  });

  test('rechaza la ausencia de verificación sin consultar a Cloudflare', async () => {
    const fetchMock = reply(VALID);
    assert.equal(await isHuman(SECRET, undefined, null), false);
    assert.equal(fetchMock.mock.callCount(), 0);
  });

  test('rechaza verificaciones fallidas, de otro dominio o de otra acción', async () => {
    for (const change of [{ success: false }, { hostname: 'otro.example' }, { action: 'otra' }]) {
      reply({ ...VALID, ...change });
      assert.equal(await isHuman(SECRET, 'token', null), false, JSON.stringify(change));
      mock.restoreAll();
    }
  });

  test('no pierde solicitudes si Cloudflare no responde o falta la clave', async () => {
    mock.method(globalThis, 'fetch', async () => { throw new Error('sin red'); });
    assert.equal(await isHuman(SECRET, 'token', null), true);
    assert.equal(await isHuman('', undefined, null), true);
  });
});

describe('Historial del chat', () => {
  test('una conversación larga con respuestas extensas sigue siendo válida', () => {
    const messages = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), text: `${i} `.repeat(4_000) }));
    const conversationHistory = recentChatHistory(messages);
    assert.ok(chatSchema.safeParse({ message: 'hola', conversationHistory }).success);
    assert.ok(conversationHistory.at(-1)!.text.startsWith('39 '), 'conserva los mensajes más recientes');
  });
});
