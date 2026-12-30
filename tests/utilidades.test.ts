// Funciones del navegador que no necesitan página: direcciones, scroll, fotos y formulario.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { keepPreviousVersions, versionsToKeep } from '../scripts/conservar-version.mjs';
import { groupsAround, readClipHeader } from '../src/components/recorrido/clip.ts';
import { nearestFrame, type Frame } from '../src/components/recorrido/frames.ts';
import { isHomePath, isPrivacyPath, projectIdFromPath, projectPath } from '../src/data/routes.ts';
import { leadSchema } from '../src/shared/apiContracts.ts';
import { responsiveSrcSet, variantUrl } from '../src/utils/responsiveImage.ts';
import { clamp, damp, segment, smooth } from '../src/utils/scroll.ts';
import { slugify } from '../src/utils/track.ts';

describe('Direcciones', () => {
  test('la dirección de una obra lleva de vuelta a esa obra', () => {
    for (const id of ['casa-33', 'fendi', 'torre-el-rosal-p10']) {
      assert.equal(projectIdFromPath(projectPath(id)), id);
      assert.equal(projectIdFromPath(`/proyectos/${id}`), id);
    }
  });

  test('las demás direcciones no se confunden con una obra ni con la portada', () => {
    for (const path of ['/', '/proyectos/', '/proyectos/fendi/fotos/', '/proyectos/FENDI/', '/otra/']) {
      assert.equal(projectIdFromPath(path), null, path);
    }
    assert.ok(isHomePath('/') && isHomePath('/index.html'));
    assert.ok(!isHomePath('/no-existe'));
    assert.ok(isPrivacyPath('/privacidad') && isPrivacyPath('/privacidad/'));
    assert.ok(!isPrivacyPath('/privacidad/otra/'));
  });
});

describe('Avance del scroll', () => {
  test('se queda entre 0 y 1 fuera del tramo', () => {
    assert.equal(clamp(-3), 0);
    assert.equal(clamp(7), 1);
    assert.equal(segment(0.1, 0.2, 0.6), 0);
    assert.equal(segment(0.9, 0.2, 0.6), 1);
    assert.equal(segment(0.5, 0, 1), 0.5);
    assert.deepEqual([smooth(0), smooth(0.5), smooth(1)], [0, 0.5, 1]);
  });

  test('el suavizado avanza lo mismo a 30 que a 60 fps, y llega', () => {
    const run = (fps: number, seconds: number) => {
      let value = 0;
      for (let i = 0; i < fps * seconds; i++) value = damp(value, 1, 1 / fps, 6, false);
      return value;
    };
    assert.ok(Math.abs(run(30, 0.2) - run(60, 0.2)) < 1e-9);
    assert.equal(run(60, 5), 1);
  });

  test('con movimiento reducido no hay suavizado', () => {
    assert.equal(damp(0, 1, 0.016, 6, true), 1);
  });
});

describe('Fotogramas del vuelo', () => {
  const frame = (ready: boolean) => ({ complete: ready, naturalWidth: ready ? 1600 : 0 }) as Frame;

  test('muestra el fotograma pedido o el descargado más próximo', () => {
    const frames = [frame(true), null, frame(false), null, frame(true), null];
    assert.equal(nearestFrame(frames, 4), frames[4]);
    assert.equal(nearestFrame(frames, 3), frames[4]);
    assert.equal(nearestFrame(frames, 1), frames[0]);
    assert.equal(nearestFrame(frames, 5), frames[4]);
  });

  test('sin nada descargado no muestra nada', () => {
    assert.equal(nearestFrame([null, frame(false)], 0), null);
  });
});

describe('Tomas en video', () => {
  const DIR = path.resolve(import.meta.dirname, '..', 'public', 'recorrido', 'v2');
  const clips = fs.readdirSync(DIR, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.clip'));

  test('están las cuatro tomas: H.264 en escritorio, y VP9 y H.264 en móvil', () => {
    const expected = ['a', 'b', 'd', 'g'].flatMap((take) => [`d/${take}.h264.clip`, `m/${take}.h264.clip`, `m/${take}.vp9.clip`]);
    assert.deepEqual(clips.map((file) => file.split(path.sep).join('/')).sort(), expected.sort());
  });

  test('la cabecera de cada archivo describe exactamente su contenido', () => {
    for (const file of clips) {
      const bytes = fs.readFileSync(path.join(DIR, file));
      const header = readClipHeader(bytes)!;
      assert.equal(header.offsets.at(-1), bytes.length, file);
      assert.equal(header.offsets.length, header.count + 1, file);
      assert.ok(header.count > 50 && header.group === 10, file);
    }
  });

  test('espera a tener la cabecera entera', () => {
    const bytes = fs.readFileSync(path.join(DIR, clips[0]));
    assert.equal(readClipHeader(bytes.subarray(0, 4)), null);
    assert.equal(readClipHeader(bytes.subarray(0, 100)), null);
  });

  test('prepara los grupos hacia donde se mueve la persona, sin salirse de la toma', () => {
    assert.deepEqual(groupsAround(4, 1, 10), [4, 5, 6, 3]);
    assert.deepEqual(groupsAround(4, -1, 10), [4, 3, 2, 5]);
    assert.deepEqual(groupsAround(0, 1, 2), [0, 1]);
    assert.deepEqual(groupsAround(9, 1, 10), [9, 8]);
  });
});

describe('Versiones publicadas', () => {
  const now = Date.parse('2026-12-30T12:00:00Z');
  const version = (days: number, ...archivos: string[]) => ({ fecha: new Date(now - days * 86_400_000).toISOString(), archivos });

  test('conserva siempre la última y descarta las de más de 30 días', () => {
    assert.deepEqual(versionsToKeep([version(90, 'a.js'), version(100, 'b.js')], now).map((v: { archivos: string[] }) => v.archivos[0]), ['a.js']);
    assert.equal(versionsToKeep([version(0), version(5), version(29), version(31)], now).length, 3);
    assert.equal(versionsToKeep(Array.from({ length: 20 }, () => version(1)), now).length, 10);
  });

  test('añade al build los archivos que le faltan y no repite el paso', async () => {
    const output = fs.mkdtempSync(path.join(os.tmpdir(), 'garam-versiones-'));
    const files: Record<string, string> = {
      '/versiones.json': JSON.stringify([version(1, 'index-1.js', 'comun.js', 'perdido.js')]),
      '/assets/index-1.js': 'uno',
      '/assets/comun.js': 'común',
    };
    const site = http.createServer((req, res) => {
      const body = files[req.url!];
      res.writeHead(body === undefined ? 404 : 200).end(body);
    });
    await new Promise<void>((resolve) => { site.listen(0, '127.0.0.1', resolve); });
    try {
      fs.mkdirSync(path.join(output, 'assets'));
      fs.writeFileSync(path.join(output, 'assets', 'index-2.js'), 'dos');
      fs.writeFileSync(path.join(output, 'assets', 'comun.js'), 'común');
      const options = { output, now, site: `http://127.0.0.1:${(site.address() as AddressInfo).port}` };
      await keepPreviousVersions(options);
      await keepPreviousVersions(options);
      assert.deepEqual(fs.readdirSync(path.join(output, 'assets')).sort(), ['comun.js', 'index-1.js', 'index-2.js']);
      const list = JSON.parse(fs.readFileSync(path.join(output, 'versiones.json'), 'utf8'));
      assert.deepEqual(list.map((v: { archivos: string[] }) => v.archivos), [['comun.js', 'index-2.js'], ['index-1.js', 'comun.js']]);
    } finally {
      site.close();
      fs.rmSync(output, { recursive: true, force: true });
    }
  });
});

describe('Variantes de fotos', () => {
  test('solo las fotos de obra tienen variantes', () => {
    assert.equal(variantUrl('/obras/fendi/a.webp', 640), '/obras/fendi/a-640.webp');
    for (const url of ['/obras/fendi/a-8k.webp', '/obras/fendi/a-640.webp', '/og-image.jpg']) {
      assert.equal(variantUrl(url, 640), url);
      assert.equal(responsiveSrcSet(url), undefined);
    }
  });
});

describe('Origen de los eventos', () => {
  test('convierte el nombre de un servicio en un origen que la API acepta', () => {
    assert.equal(slugify('PROMOCIÓN Y GERENCIA DE PROYECTO'), 'promocion-y-gerencia-de-proyecto');
    assert.match(`servicio:${slugify('  Diseño / Señalética  ')}`, /^[a-z0-9:_-]{1,80}$/);
  });
});

describe('Validación del formulario', () => {
  const LEAD = {
    name: 'Ana Núñez',
    phone: '+58 412 000-0000',
    service: 'Residencial',
    area: '300 m²',
    location: 'Caracas',
    timeline: 'Por definir',
    consent: true,
  };
  const accepts = (change: object) => leadSchema.safeParse({ ...LEAD, ...change }).success;

  test('basta un teléfono o un correo', () => {
    assert.ok(accepts({}));
    assert.ok(accepts({ phone: '', email: 'ana@example.com' }));
    assert.ok(!accepts({ phone: '', email: '' }));
  });

  test('rechaza datos con los que no se podría responder', () => {
    assert.ok(!accepts({ phone: '(+58) ----' }), 'teléfono sin dígitos');
    assert.ok(!accepts({ phone: '', email: 'ana@' }), 'correo incompleto');
    assert.ok(!accepts({ name: ' A ' }), 'nombre de una letra');
  });

  test('exige la autorización de contacto', () => {
    assert.ok(!accepts({ consent: false }));
    assert.ok(!accepts({ consent: undefined }));
  });
});
