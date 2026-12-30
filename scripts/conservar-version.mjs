// Último paso antes de publicar (npm run deploy): añade al build los archivos con hash de las versiones
// anteriores. Cada publicación los retiraba, y quien tenía la web abierta, o entraba justo en el cambio,
// se quedaba sin animaciones, botones o formulario. La lista de versiones se publica en /versiones.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://www.garamconstructores.com';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, '.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');
const DAYS = 30;
const MAX_VERSIONS = 10;

/** Versiones anteriores que se conservan: la última siempre, y las demás durante 30 días. */
export const versionsToKeep = (previous, now = Date.now()) =>
  previous.slice(0, MAX_VERSIONS).filter(({ fecha }, i) => i === 0 || now - Date.parse(fecha) < DAYS * 86_400_000);

/** Copia en el build lo que le falte de las versiones anteriores y escribe la lista nueva. */
export async function keepPreviousVersions({ output = OUTPUT, site = SITE, now = Date.now() } = {}) {
  const listPath = path.join(output, 'versiones.json');
  if (fs.existsSync(listPath)) return 'Este build ya tiene los archivos de las versiones anteriores.';
  const folder = path.join(output, 'assets');
  const current = fs.readdirSync(folder).sort();

  const response = await fetch(`${site}/versiones.json`, { cache: 'no-store' });
  if (!response.ok && response.status !== 404) throw new Error(`${site}/versiones.json respondió ${response.status}`);
  const kept = response.ok ? versionsToKeep(await response.json(), now) : [];

  const missing = [...new Set(kept.flatMap(({ archivos }) => archivos))].filter((name) => !current.includes(name));
  const lost = new Set();
  await Promise.all(missing.map(async (name) => {
    if (!/^[\w-][\w.-]*$/.test(name)) throw new Error(`Nombre de archivo no válido en versiones.json: ${name}`);
    const file = await fetch(`${site}/assets/${name}`);
    if (file.ok) fs.writeFileSync(path.join(folder, name), Buffer.from(await file.arrayBuffer()));
    else if (file.status === 404) lost.add(name);
    else throw new Error(`${name} respondió ${file.status}`);
  }));

  const versions = [
    { fecha: new Date(now).toISOString(), archivos: current },
    ...kept.map(({ fecha, archivos }) => ({ fecha, archivos: archivos.filter((name) => !lost.has(name)) })),
  ];
  fs.writeFileSync(listPath, JSON.stringify(versions));
  return `Versiones anteriores conservadas: ${kept.length} (${missing.length - lost.size} archivos añadidos${lost.size ? `, ${lost.size} ya no estaban` : ''}).`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(await keepPreviousVersions());
}
