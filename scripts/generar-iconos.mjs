// Genera los favicons rasterizados desde public/favicon.svg (isotipo sobre azul marino).
// Google muestra en los resultados un favicon de al menos 48 px y suele pedir /favicon.ico;
// sin ellos inventa un ícono con la inicial. Ejecutar tras cambiar favicon.svg:
//   node scripts/generar-iconos.mjs
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const png = (size) => sharp(svg, { density: 72 * (size / 64) * 4 }).resize(size, size).png().toBuffer();

for (const size of [48, 96]) {
  await writeFile(new URL(`../public/favicon-${size}x${size}.png`, import.meta.url), await png(size));
}

// ICO con imágenes PNG embebidas (formato admitido por navegadores y buscadores).
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(png));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); // reservado
header.writeUInt16LE(1, 2); // tipo: ícono
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  header.writeUInt8(size, entry); // ancho
  header.writeUInt8(size, entry + 1); // alto
  header.writeUInt16LE(1, entry + 4); // planos
  header.writeUInt16LE(32, entry + 6); // bits por píxel
  header.writeUInt32LE(images[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += images[i].length;
});
await writeFile(new URL('../public/favicon.ico', import.meta.url), Buffer.concat([header, ...images]));

console.log('Íconos generados: favicon.ico (16, 32, 48), favicon-48x48.png, favicon-96x96.png');
