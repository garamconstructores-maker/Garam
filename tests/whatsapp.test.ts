import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whatsAppMessage } from '../src/utils/whatsappMessage';

test('cada punto de entrada abre WhatsApp con un texto distinto', () => {
  const messages = [
    { origin: 'hero' },
    { origin: 'header' },
    { origin: 'footer' },
    { origin: 'asesor' },
    { origin: 'concierge' },
    { origin: 'ficha:fendi', subject: 'Fendi' },
    { origin: 'servicio:gerencia', subject: 'Gerencia' },
    { origin: 'hero', reference: 'GARAM-1A2B3C4D' },
  ].map(whatsAppMessage);
  assert.equal(new Set(messages).size, messages.length);
});

test('el mensaje solo afirma lo que la persona indicó', () => {
  assert.equal(whatsAppMessage({ origin: 'hero' }), 'Hola. Quisiera solicitar un estudio de factibilidad para mi proyecto.');
  assert.equal(
    whatsAppMessage({ origin: 'ficha:fendi', subject: 'Fendi', name: ' Ana ', area: '300 m²' }),
    'Hola, soy Ana. Vi el proyecto Fendi en su web y me interesa una obra similar. Superficie: 300 m².',
  );
});

test('tras enviar la solicitud, el mensaje lleva su referencia', () => {
  assert.match(whatsAppMessage({ origin: 'hero', name: 'Ana', reference: 'GARAM-1A2B3C4D' }), /soy Ana\..*GARAM-1A2B3C4D/);
});
