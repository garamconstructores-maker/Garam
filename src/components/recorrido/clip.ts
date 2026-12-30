/**
 * Toma de dron en un archivo .clip (scripts/generar-vuelo.mjs): video en grupos de pocos fotogramas
 * que se decodifican por separado. Solo se guardan ya decodificados los grupos cercanos a la
 * posición, para poder avanzar y retroceder sin llenar la memoria.
 */
interface Header {
  count: number;
  group: number;
  width: number;
  height: number;
  /** Dónde empieza cada fotograma en el archivo, más el final del último. */
  offsets: number[];
}

/** Lee la cabecera, o null si aún no ha llegado entera. */
export const readClipHeader = (bytes: Uint8Array): Header | null => {
  if (bytes.byteLength < 8) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const [count, group, width, height] = [0, 2, 4, 6].map((at) => view.getUint16(at, true));
  const start = 8 + count * 4;
  if (bytes.byteLength < start) return null;
  const offsets = [start];
  for (let i = 0; i < count; i++) offsets.push(offsets[i] + view.getUint32(8 + i * 4, true));
  return { count, group, width, height, offsets };
};

/** Grupos que deben estar listos en una posición: el actual, los dos siguientes y el anterior. */
export const groupsAround = (group: number, direction: number, total: number) =>
  [group, group + direction, group + 2 * direction, group - direction].filter((g) => g >= 0 && g < total);

export type ClipCodec = 'h264' | 'vp9';
const CODECS: Record<ClipCodec, string> = { h264: 'avc1.64001f', vp9: 'vp09.00.31.08' };
/** Si un grupo tarda más que esto en decodificarse, el equipo no puede seguir el desplazamiento. */
const GROUP_TIMEOUT_MS = 2500;
const SLOW_GROUP_MS = 350;
/** Grupos lentos seguidos que se toleran antes de pasar a las fotos. */
const MAX_SLOW_GROUPS = 3;

/**
 * Se decodifica con el procesador cuando se puede: los fotogramas quedan en memoria normal y se
 * dibujan sin atascar la tarjeta gráfica, que además tiene muy pocos para repartir.
 */
const decoderConfig = async (codec: ClipCodec, { width, height }: Header) => {
  const base = { codec: CODECS[codec], codedWidth: width, codedHeight: height, optimizeForLatency: true };
  for (const hardwareAcceleration of ['prefer-software', 'no-preference'] as const) {
    const config = { ...base, hardwareAcceleration };
    const { supported } = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
    if (supported) return config;
  }
  return null;
};

/** El primero de los formatos que este navegador decodifica con el procesador; si no, el último. */
export const pickCodec = async (options: readonly ClipCodec[]): Promise<ClipCodec> => {
  for (const codec of options) {
    const { supported } = await VideoDecoder.isConfigSupported({
      codec: CODECS[codec],
      hardwareAcceleration: 'prefer-software',
    }).catch(() => ({ supported: false }));
    if (supported) return codec;
  }
  return options[options.length - 1];
};

export const canPlayClips = () =>
  typeof VideoDecoder === 'function' && typeof EncodedVideoChunk === 'function';

export interface Clip {
  /** Imagen de la posición 0–1 o la más próxima ya decodificada. */
  at(position: number): VideoFrame | null;
  /** La toma no está a la vista: conserva solo el grupo en el que se quedó. */
  rest(): void;
  close(): void;
}

/** urlFor recibe el formato elegido entre los disponibles, por orden de preferencia. */
export function openClip(
  codecs: readonly ClipCodec[],
  urlFor: (codec: ClipCodec) => string,
  onImage: () => void,
  onError: () => void,
): Clip {
  const abort = new AbortController();
  const images = new Map<number, VideoFrame>();
  const decoded = new Set<number>();
  let header: Header | null = null;
  let bytes = new Uint8Array(0);
  let received = 0;
  let decoder: VideoDecoder | null = null;
  let busy = false;
  let closed = false;
  let target = 0;
  let direction = 1;
  let inView = false;
  let slowGroups = 0;
  let codec = codecs[0];
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    closed = true;
    clearTimeout(watchdog);
    abort.abort();
    if (decoder && decoder.state !== 'closed') decoder.close();
    images.forEach((image) => image.close());
    images.clear();
  };
  const fail = () => {
    if (closed) return;
    close();
    onError();
  };

  const createDecoder = async (clip: Header) => {
    const config = await decoderConfig(codec, clip);
    if (!config) throw new Error(`Formato no admitido: ${codec}`);
    const created = new VideoDecoder({
      output: (frame) => {
        if (closed) return frame.close();
        images.get(frame.timestamp)?.close();
        images.set(frame.timestamp, frame);
        onImage();
      },
      error: fail,
    });
    created.configure(config);
    return created;
  };

  const decodeNext = async () => {
    if (busy || closed || !header) return;
    const { count, group, offsets } = header;
    const current = Math.floor(target / group);
    const wanted = inView ? groupsAround(current, direction, Math.ceil(count / group)) : [current];
    decoded.forEach((g) => {
      if (wanted.includes(g)) return;
      decoded.delete(g);
      for (let i = g * group; i < (g + 1) * group; i++) {
        images.get(i)?.close();
        images.delete(i);
      }
    });
    const lastOf = (g: number) => Math.min(count, (g + 1) * group);
    const next = wanted.find((g) => !decoded.has(g) && received >= offsets[lastOf(g)]);
    if (next === undefined) return;

    busy = true;
    decoded.add(next);
    try {
      decoder ??= await createDecoder(header);
      if (closed) return decoder.close();
      watchdog = setTimeout(fail, GROUP_TIMEOUT_MS);
      const started = performance.now();
      for (let i = next * group; i < lastOf(next); i++) {
        decoder.decode(
          new EncodedVideoChunk({ type: i % group ? 'delta' : 'key', timestamp: i, data: bytes.subarray(offsets[i], offsets[i + 1]) }),
        );
      }
      await decoder.flush();
      slowGroups = performance.now() - started > SLOW_GROUP_MS ? slowGroups + 1 : 0;
      if (slowGroups >= MAX_SLOW_GROUPS) return fail();
    } catch {
      return fail();
    } finally {
      clearTimeout(watchdog);
      busy = false;
    }
    void decodeNext();
  };

  const download = async () => {
    codec = await pickCodec(codecs);
    if (closed) return;
    const url = urlFor(codec);
    const response = await fetch(url, { signal: abort.signal, priority: 'low' });
    if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done || closed) break;
      if (received + value.length > bytes.length) {
        // Con la cabecera leída ya se sabe el tamaño total y no hace falta volver a copiar.
        const grown = new Uint8Array(Math.max(header?.offsets.at(-1) ?? 0, received + value.length));
        grown.set(bytes.subarray(0, received));
        bytes = grown;
      }
      bytes.set(value, received);
      received += value.length;
      header ??= readClipHeader(bytes.subarray(0, received));
      void decodeNext();
    }
    if (!closed && (!header || received < header.offsets[header.count])) throw new Error(`${url}: incompleto`);
  };
  download().catch(fail);

  return {
    at(position) {
      if (!header || closed) return null;
      const index = Math.round(position * (header.count - 1));
      if (index !== target || !inView) {
        if (index !== target) direction = index > target ? 1 : -1;
        target = index;
        inView = true;
        void decodeNext();
      }
      for (let k = 0; k < header.count; k++) {
        const image = images.get(index - k) ?? images.get(index + k);
        if (image) return image;
      }
      return null;
    },
    rest() {
      if (!inView) return;
      inView = false;
      void decodeNext();
    },
    close,
  };
}
