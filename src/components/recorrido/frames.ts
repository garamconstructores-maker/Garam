/** Tomas de dron que avanzan con el desplazamiento. */
import { canPlayClips, openClip, type Clip, type ClipCodec } from './clip';

/** Si cambian, publicar en otra carpeta: se guardan en caché un año (public/_headers). */
export const FRAMES = '/recorrido/v1';
const CLIPS = '/recorrido/v2';
/** Android no trae H.264 por procesador y Safari puede no admitir VP9: en móvil hay de los dos. */
const MOBILE_CODECS: readonly ClipCodec[] = ['vp9', 'h264'];
const DESKTOP_CODECS: readonly ClipCodec[] = ['h264'];
export const MOBILE_QUERY = '(max-width: 759.98px)';

export type Frame = HTMLImageElement | null;
const isReady = (img: Frame) => Boolean(img && img.complete && img.naturalWidth);

/** El fotograma pedido o, mientras baja, el más próximo que ya esté descargado. */
export const nearestFrame = (frames: Frame[], index: number) => {
  for (let k = 0; k < frames.length; k++) {
    if (isReady(frames[index - k])) return frames[index - k];
    if (isReady(frames[index + k])) return frames[index + k];
  }
  return null;
};

/** Con el ahorro de datos activado se baja solo una parte de los fotogramas. */
export const prefersSaveData = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

export interface Picture {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface Footage {
  /** Empieza a descargar la toma; las llamadas siguientes no hacen nada. */
  load(): void;
  /** Imagen de la posición 0–1 de la toma, o la más próxima disponible. */
  at(position: number): Picture | null;
  /** Fuera de la vista: suelta la memoria que no necesita. */
  rest(): void;
  close(): void;
}

interface FootageOptions {
  name: string;
  /** Fotogramas sueltos de la toma; con uno solo, es una foto. */
  stills: number;
  mobile: boolean;
  /** Hay una imagen nueva que dibujar. */
  onImage: () => void;
}

/**
 * Una toma: en video si el navegador permite decodificarlo fotograma a fotograma; si no puede, si
 * falla o con el ahorro de datos, en fotogramas sueltos.
 */
export function openFootage({ name, stills, mobile, onImage }: FootageOptions): Footage {
  const size = mobile ? 'm' : 'd';
  const saveData = prefersSaveData();
  const frames: Frame[] = Array.from({ length: stills }, () => null);
  let clip: Clip | null = null;
  let started = false;
  let closed = false;

  /** De menos a más detalle: primero un fotograma de cada ocho. */
  const loadStills = async () => {
    for (const step of saveData ? [8] : [8, 4, 2, 1]) {
      const batch: Promise<void>[] = [];
      for (let i = 0; i < stills; i += step) {
        if (frames[i] || closed) continue;
        const img = new Image();
        img.decoding = 'async';
        img.src = `${FRAMES}/${size}/${stills > 1 ? `${name}_${String(i + 1).padStart(3, '0')}` : name}.webp`;
        frames[i] = img;
        batch.push(img.decode().then(onImage, () => {}));
      }
      await Promise.all(batch);
      if (closed) return;
    }
  };

  return {
    load() {
      if (started) return;
      started = true;
      if (stills > 1 && !saveData && canPlayClips()) {
        clip = openClip(
          mobile ? MOBILE_CODECS : DESKTOP_CODECS,
          (codec) => `${CLIPS}/${size}/${name}.${codec}.clip`,
          onImage,
          () => {
            clip = null;
            void loadStills();
          },
        );
      } else {
        void loadStills();
      }
    },
    at(position) {
      if (clip) {
        const image = clip.at(position);
        return image && { image, width: image.displayWidth, height: image.displayHeight };
      }
      const image = nearestFrame(frames, Math.round(position * (stills - 1)));
      return image && { image, width: image.naturalWidth, height: image.naturalHeight };
    },
    rest() {
      clip?.rest();
    },
    close() {
      closed = true;
      clip?.close();
    },
  };
}
