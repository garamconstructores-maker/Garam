// Las páginas que genera npm run build, tal como se publican. Sin build previo se omiten,
// salvo en la integración continua, donde el build va antes y su ausencia es un error.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS = path.join(ROOT, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');
const SITE = 'https://www.garamconstructores.com';
const built = fs.existsSync(path.join(ASSETS, '404.html'));
const skip = !built && !process.env.CI ? 'ejecuta antes npm run build' : false;

const read = (file: string) => fs.readFileSync(path.join(ASSETS, file), 'utf8');
const pick = (html: string, pattern: RegExp) => html.match(pattern)?.[1] ?? '';

describe('Páginas publicadas', { skip }, () => {
  const projects = built ? fs.readdirSync(path.join(ASSETS, 'proyectos')) : [];
  const indexed = ['/', '/privacidad/', ...projects.map((id) => `/proyectos/${id}/`)];
  const pages = new Map(built ? indexed.map((url) => [url, read(path.join(url, 'index.html'))]) : []);

  test('están la portada, la privacidad y las 13 obras', () => {
    assert.equal(projects.length, 13);
  });

  test('cada página tiene un titular, y título y descripción propios', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [url, html] of pages) {
      assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `titulares en ${url}`);
      titles.add(pick(html, /<title>([^<]+)/));
      descriptions.add(pick(html, /<meta name="description" content="([^"]+)/));
    }
    assert.equal(titles.size, pages.size, 'títulos repetidos o vacíos');
    assert.equal(descriptions.size, pages.size, 'descripciones repetidas o vacías');
  });

  test('cada página declara su propia dirección y datos estructurados válidos', () => {
    for (const [url, html] of pages) {
      assert.equal(pick(html, /<link rel="canonical" href="([^"]+)/), SITE + url);
      assert.doesNotMatch(html, /name="robots" content="noindex/, url);
      const data = JSON.parse(pick(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
      assert.equal(data['@context'], 'https://schema.org', url);
    }
  });

  test('el sitemap contiene exactamente esas páginas', () => {
    const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)/g)].map((m) => m[1]);
    assert.deepEqual(listed.sort(), indexed.map((url) => SITE + url).sort());
  });

  test('los archivos propios que enlazan existen', () => {
    const missing = new Set<string>();
    for (const [url, html] of [...pages, ['404', read('404.html')] as const]) {
      const urls = [...html.matchAll(/(?:src|href|poster)="(\/[^"#?]*)/g)].map((m) => m[1]);
      const sets = [...html.matchAll(/srcset="([^"]+)/gi)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(' ')[0]));
      for (const link of new Set([...urls, ...sets])) {
        const file = path.join(ASSETS, decodeURI(link), link.endsWith('/') ? 'index.html' : '');
        if (link.startsWith('/') && !fs.existsSync(file)) missing.add(`${url} → ${link}`);
      }
    }
    assert.deepEqual([...missing], []);
  });

  test('la página de error queda fuera de los buscadores', () => {
    const html = read('404.html');
    assert.match(html, /<meta name="robots" content="noindex"/);
    assert.doesNotMatch(html, /rel="canonical"/);
  });

  test('los estilos van dentro del HTML y las visitas se cuentan una sola vez', () => {
    for (const [url, html] of pages) {
      assert.doesNotMatch(html, /<link rel="stylesheet"/, url);
      // Cloudflare añade su contador al servir la página: con otro aquí, no se cuenta la visita.
      assert.doesNotMatch(html, /cloudflareinsights\.com\/beacon/, url);
    }
  });
});
