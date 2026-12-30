import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Project } from '../src/types/portfolio';
import { matchesProject } from '../src/utils/projectSearch';

// portfolioData.ts depende de variables de Vite y no se puede importar aquí.
const PROJECTS = [
  { id: 'galipan', title: 'Casa Blanca Galipán', location: 'Galipán · Caracas', category: 'Urbanismo' },
  { id: 'caroni', title: 'Residencias Caroní', location: 'Urb. Altamira', category: 'Residencial' },
  { id: 'rosal', title: 'Torre El Rosal — Piso 10', location: 'El Rosal', category: 'Corporativo' },
  { id: 'urgencias', title: 'Urgencias 9·11', location: 'La Candelaria', category: 'Salud / Especializada' },
].map((p) => ({ subtitle: '', slogan: '', ...p })) as unknown as Project[];

const search = (query: string) => PROJECTS.filter((p) => matchesProject(p, query)).map((p) => p.id);

test('buscar con o sin tildes y mayúsculas da el mismo resultado', () => {
  for (const [plain, accented] of [['galipan', 'Galipán'], ['caroni', 'CARONÍ']]) {
    assert.ok(search(plain).length > 0, plain);
    assert.deepEqual(search(plain), search(accented));
  }
});

test('se puede buscar por tipo de obra y combinar palabras', () => {
  assert.ok(search('salud').length > 0);
  assert.ok(search('torre rosal').length > 0);
  assert.deepEqual(search('zzz'), []);
  assert.equal(search('  ').length, PROJECTS.length);
});
