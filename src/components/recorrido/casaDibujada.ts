import { lerp, segment, smooth } from '../../utils/scroll';

/**
 * Casa en líneas que se levanta sobre una terraza real de Casa Blanca Galipán. Las coordenadas son
 * píxeles de la fotografía original (3840 × 2160), medidos sobre los muros que la delimitan.
 */
type Point = readonly [number, number];
type Quad = readonly [Point, Point, Point, Point];

/** Borde de la terraza: fondo izquierdo, fondo derecho, frente derecho, frente izquierdo. */
const PLOT: Quad = [[2946, 680], [3524, 724], [3478, 842], [2932, 800]];
/** Huella de la casa dentro de la terraza, en el mismo orden. */
const HOUSE: Quad = [[3030, 706], [3424, 736], [3404, 818], [3014, 789]];
/** Alto de cada planta y canto de las losas. */
const FLOOR = 82;
const SLAB = 13;

/** Punto que queda en el centro del encuadre final. */
export const HOUSE_CENTER: Point = [3220, 690];

const AMBER = '#ffb52e';

/** u: de izquierda a derecha; v: de fondo a frente; h: altura. */
const at = (u: number, v: number, h: number): Point => {
  const [a, b, c, d] = HOUSE;
  const x = lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v);
  const y = lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v);
  return [x, y - h];
};

/** Losas (u0, u1, v0, v1): planta baja, terraza de la planta alta y cubierta. */
const SLABS = [
  [-0.03, 1.0, -0.05, 1.14],
  [-0.12, 0.96, -0.05, 1.34],
  [-0.08, 0.92, -0.12, 1.22],
];
/** Fachadas de cada planta: tramos de vidrio y de lamas azules, como en la maqueta. */
const FACADES = [
  { from: 0.04, to: 0.94, louvers: [0.7, 0.94], mullions: [0.26, 0.48] },
  { from: -0.02, to: 0.84, louvers: [-0.02, 0.18], mullions: [0.4, 0.62] },
];
const POOL: Quad = [[3440, 746], [3496, 752], [3470, 824], [3416, 818]];

/** Dibuja con avance t (0–1). `project` lleva los píxeles de la foto al lienzo. */
export const drawHouse = (
  context: CanvasRenderingContext2D,
  t: number,
  project: (point: Point) => Point,
  line: number,
) => {
  if (t <= 0) return;
  const path = (points: readonly Point[], close = true) => {
    context.beginPath();
    points.forEach((point, i) => {
      const [x, y] = project(point);
      if (i) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
    if (close) context.closePath();
  };
  context.lineJoin = 'round';
  context.lineCap = 'round';

  // 1. El lindero se recorre como quien lo mide.
  const outline = segment(t, 0, 0.32) * 4;
  const corners = [...PLOT, PLOT[0]];
  const walked: Point[] = [PLOT[0]];
  for (let i = 0; i < 4 && outline > i; i++) {
    const k = Math.min(1, outline - i);
    walked.push([lerp(corners[i][0], corners[i + 1][0], k), lerp(corners[i][1], corners[i + 1][1], k)]);
  }
  context.strokeStyle = AMBER;
  context.lineWidth = line * 1.6;
  context.globalAlpha = 1;
  path(walked, false);
  context.stroke();
  context.fillStyle = AMBER;
  context.globalAlpha = 0.2 * segment(t, 0.26, 0.4);
  path(PLOT);
  context.fill();

  // 2. Las losas suben una a una y estiran las plantas.
  const lights = smooth(segment(t, 0.84, 1));
  let below = 0;
  const shadow = segment(t, 0.4, 0.8);
  path([at(-0.06, 0, 0), at(1.0, 0, 0), at(1.12, 1.34, 0), at(0, 1.34, 0)]);
  context.fillStyle = '#0a101e';
  context.globalAlpha = 0.45 * shadow;
  context.fill();
  path(POOL);
  context.globalAlpha = segment(t, 0.6, 0.75);
  context.fillStyle = '#4fa9cf';
  context.fill();
  context.strokeStyle = '#f3f6fb';
  context.lineWidth = line * 1.4;
  context.stroke();

  SLABS.forEach(([u0, u1, v0, v1], level) => {
    const rise = smooth(segment(t, 0.34 + level * 0.15, 0.52 + level * 0.15));
    if (rise <= 0) return;
    const height = level ? below + FLOOR * rise : 0;

    if (level) {
      const { from, to, louvers, mullions } = FACADES[level - 1];
      const top = height - SLAB;
      const wall = (a: number, b: number) => [at(a, 1, below), at(b, 1, below), at(b, 1, top), at(a, 1, top)];
      // Costado derecho, en sombra.
      path([at(to, 1, below), at(to, 0, below), at(to, 0, top), at(to, 1, top)]);
      context.globalAlpha = rise;
      context.fillStyle = '#6f7f99';
      context.fill();

      // Vidrio: de noche por dentro hasta que se encienden las luces.
      const glass = wall(from, to);
      path(glass);
      context.fillStyle = '#22344f';
      context.fill();
      if (lights > 0) {
        const glow = context.createLinearGradient(0, project(glass[3])[1], 0, project(glass[0])[1]);
        glow.addColorStop(0, '#ffe9c2');
        glow.addColorStop(0.45, '#ffc866');
        glow.addColorStop(1, '#d98a1c');
        context.globalAlpha = lights * rise;
        context.fillStyle = glow;
        context.fill();
        context.globalAlpha = rise;
      }
      context.strokeStyle = '#0d1527';
      context.lineWidth = line;
      for (const u of mullions) {
        path([at(u, 1, below), at(u, 1, top)], false);
        context.stroke();
      }

      // Lamas azules.
      path(wall(louvers[0], louvers[1]));
      context.fillStyle = '#1f4a8a';
      context.fill();
      context.strokeStyle = '#132038';
      context.lineWidth = line * 0.7;
      const slats = 7;
      for (let i = 1; i < slats; i++) {
        const u = lerp(louvers[0], louvers[1], i / slats);
        path([at(u, 1, below), at(u, 1, top)], false);
        context.stroke();
      }

      // Sombra que la losa de arriba deja sobre la fachada.
      path([at(from, 1, top - 12), at(to, 1, top - 12), at(to, 1, top), at(from, 1, top)]);
      context.fillStyle = '#0a101e';
      context.globalAlpha = 0.35 * rise;
      context.fill();
    }

    if (level === 2) {
      // Baranda de vidrio de la terraza.
      const [a, b, , v] = SLABS[1];
      path([at(a, v, below), at(b, v, below), at(b, v, below + 20), at(a, v, below + 20)]);
      context.fillStyle = '#d0deef';
      context.globalAlpha = 0.3 * rise;
      context.fill();
      path([at(a, v, below + 20), at(b, v, below + 20)], false);
      context.strokeStyle = '#fff';
      context.lineWidth = line * 0.8;
      context.globalAlpha = 0.9 * rise;
      context.stroke();
    }

    const slab = [at(u0, v0, height), at(u1, v0, height), at(u1, v1, height), at(u0, v1, height)];
    const sun = context.createLinearGradient(project(slab[3])[0], 0, project(slab[1])[0], 0);
    sun.addColorStop(0, '#ffffff');
    sun.addColorStop(1, '#d9e1ec');
    path(slab);
    context.fillStyle = sun;
    context.globalAlpha = rise;
    context.fill();
    path([slab[2], slab[1], at(u1, v0, height - SLAB), at(u1, v1, height - SLAB)]);
    context.fillStyle = '#8d9bb3';
    context.fill();
    path([at(u0, v1, height - SLAB), at(u1, v1, height - SLAB), slab[2], slab[3]]);
    context.fillStyle = '#b9c7dc';
    context.fill();
    below = height;
  });
  context.globalAlpha = 1;
};
