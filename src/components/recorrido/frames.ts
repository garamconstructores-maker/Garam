/** Fotogramas de las tomas de dron que avanzan con el desplazamiento. */

/** Si cambian los fotogramas, publicar en otra carpeta: se guardan en caché un año (public/_headers). */
export const FRAMES = '/recorrido/v1';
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
