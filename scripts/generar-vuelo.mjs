// Genera las tomas de dron que la portada recorre con el scroll (public/recorrido/<versión>/).
// Uso: node scripts/generar-vuelo.mjs <carpeta de versión, p. ej. v2>   (requiere ffmpeg)
//
// Cada toma es un archivo .clip: video H.264 (o VP9, en móvil) cortado en grupos de GROUP fotogramas que se decodifican por
// separado (src/components/recorrido/clip.ts), así se puede avanzar y retroceder sin bajar una foto
// por fotograma. Cabecera, en little endian: fotogramas, tamaño de grupo, ancho y alto (uint16) y los
// bytes de cada fotograma (uint32); después, los fotogramas seguidos.
//
// Los originales están en fotos-fuente/, que no va a git. Los fotogramas sueltos de v1 salen de los
// mismos tramos y son el respaldo para navegadores sin WebCodecs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCES = path.join(ROOT, 'fotos-fuente');
const GROUP = 10;

/** start y duration en segundos; every: uno de cada N fotogramas; left: recorte móvil sobre 1920 px. */
const TAKES = [
  { name: 'a', file: 'fendi.mp4', start: 34.9, duration: 6.6, every: 2, left: 726 },
  { name: 'b', file: 'DJI_0977.MP4', start: 17, duration: 11.8, every: 4, left: 780 },
  { name: 'd', file: 'PH FENDI (1).mp4', start: 26.2, duration: 5, every: 2, left: 630 },
  { name: 'g', file: 'galipaj.mp4', start: 0, duration: 8.4, every: 4, left: 830 },
];
const SIZES = [
  { dir: 'd', width: 1280, height: 720, crf: 29, codecs: ['h264'], crop: () => '' },
  { dir: 'm', width: 440, height: 720, crf: 29, codecs: ['h264', 'vp9'], crop: (left) => `crop=660:1080:${left}:0,` },
];

const version = process.argv[2];
if (!/^v\d+$/.test(version ?? '')) {
  console.error('Indica la carpeta de versión, por ejemplo: node scripts/generar-vuelo.mjs v2');
  process.exit(1);
}

const sourceFiles = fs.readdirSync(SOURCES, { recursive: true, encoding: 'utf8' });
const findSource = (name) => {
  const found = sourceFiles.find((file) => path.basename(file) === name);
  if (!found) throw new Error(`No está el video original ${name} en fotos-fuente/`);
  return path.join(SOURCES, found);
};

/** Separa el H.264 por fotogramas: cada uno empieza con un delimitador (NAL de tipo 9). */
const splitH264 = (stream) => {
  const starts = [];
  for (let i = stream.indexOf('00000001', 0, 'hex'); i >= 0; i = stream.indexOf('00000001', i + 4, 'hex')) {
    if ((stream[i + 4] & 31) === 9) starts.push(i);
  }
  return starts.map((start, i) => stream.subarray(start, starts[i + 1] ?? stream.length));
};

/** El VP9 sale en IVF: cabecera de 32 bytes y, ante cada fotograma, 12 bytes que empiezan por su tamaño. */
const splitIvf = (stream) => {
  const frames = [];
  for (let at = 32; at < stream.length; ) {
    const size = stream.readUInt32LE(at);
    frames.push(stream.subarray(at + 12, at + 12 + size));
    at += 12 + size;
  }
  return frames;
};

const ENCODERS = {
  h264: {
    split: splitH264,
    args: (crf) => ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '3.1', '-crf', String(crf), '-bf', '0', '-refs', '2',
      '-sc_threshold', '0', '-x264-params', 'aud=1', '-f', 'h264'],
  },
  // Sin fotogramas ocultos (alt-ref): cada paquete es una imagen visible.
  vp9: {
    split: splitIvf,
    args: (crf) => ['-c:v', 'libvpx-vp9', '-crf', String(crf + 11), '-b:v', '0', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1',
      '-auto-alt-ref', '0', '-lag-in-frames', '0', '-f', 'ivf'],
  },
};

for (const { name, file, start, duration, every, left } of TAKES) {
  const input = findSource(file);
  for (const { dir, width, height, crf, codecs, crop } of SIZES) {
    const filter = `select=not(mod(n\\,${every})),${crop(left)}scale=${width}:${height}:flags=lanczos,unsharp=5:5:0.4,format=yuv420p`;
    for (const codec of codecs) {
      const { split, args } = ENCODERS[codec];
      const result = spawnSync(
        'ffmpeg',
        ['-v', 'error', '-ss', String(start), '-t', String(duration), '-i', input, '-an', '-vf', filter, '-fps_mode', 'passthrough',
          '-g', String(GROUP), '-keyint_min', String(GROUP), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
          ...args(crf), '-'],
        { maxBuffer: 64 * 1024 * 1024 },
      );
      if (result.status !== 0) throw new Error(`ffmpeg falló con ${name}: ${result.stderr}`);
      const frames = split(result.stdout);
      const header = Buffer.alloc(8 + frames.length * 4);
      [frames.length, GROUP, width, height].forEach((value, i) => header.writeUInt16LE(value, i * 2));
      frames.forEach((frame, i) => header.writeUInt32LE(frame.length, 8 + i * 4));
      const output = path.join(ROOT, 'public', 'recorrido', version, dir, `${name}.${codec}.clip`);
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, Buffer.concat([header, ...frames]));
      console.log(`${dir}/${name}.${codec}.clip: ${frames.length} fotogramas, ${Math.round(fs.statSync(output).size / 1024)} KB`);
    }
  }
}
