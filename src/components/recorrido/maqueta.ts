import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { variantUrl } from '../../utils/responsiveImage';
import { clamp, damp, lerp, nearViewport, prefersReducedMotion, sectionProgress, segment, smooth } from '../../utils/scroll';

/*
 * Escena 3D de la portada, en un solo lienzo: la maqueta de un edificio que se construye con el
 * desplazamiento (de noche a noche, pasando por el día) y una sala circular con fotos de obras.
 * La maqueta es ilustrativa: no representa ninguna obra de GARAM.
 */

interface ModelSceneOptions {
  canvas: HTMLCanvasElement;
  services: HTMLElement;
  room: HTMLElement;
  caption: HTMLElement;
  phases: HTMLElement[];
  levels: HTMLElement[];
  /** Una foto por panel de la sala. */
  images: string[];
  onActive: (index: number) => void;
  onPick: (index: number) => void;
}

export interface ModelScene {
  /** `idle`: la página está quieta y se puede trabajar sin que se note. */
  frame: (dt: number, t: number, idle: boolean) => void;
  dispose: () => void;
}

/** Cómo entra una pieza: baja a su sitio, crece desde su base o aparece creciendo. */
type Entrance = 'drop' | 'rise' | 'grow';
interface Piece { object: T.Object3D; from: number; to: number; entrance: Entrance; y: number; scale: T.Vector3 }

const FLOORS = 5;
const FLOOR_HEIGHT = 3.3;
const GROUND = 0.5;
const CENTER_Z = 4;
/** Tramos del recorrido (0–1) en que se levantan la estructura y la fachada. */
const STRUCTURE = [0.25, 0.47] as const;
const FACADE = [0.49, 0.71] as const;
/** Tramo en que se lee cada texto y tramo que llena cada etapa. */
const PHASE_RANGES = [[0, 0.075], [0.085, 0.262], [0.272, 0.485], [0.495, 0.745], [0.78, 1.01]];
const LEVEL_RANGES = [[0.06, 0.24], [0.25, 0.47], [0.49, 0.73], [0.74, 0.96]];

const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** Cámara: avance, posición y punto al que mira. */
const CAMERA_PATH: [number, T.Vector3, T.Vector3][] = [
  [0, vec(40, 21, 58), vec(6, 7, 0)],
  [0.13, vec(-34, 24, 44), vec(4, 3, -4)],
  [0.3, vec(-30, 9, 40), vec(4, 7, 2)],
  [0.46, vec(20, 16, 46), vec(-3, 9, 3)],
  [0.6, vec(34, 7, 36), vec(-1, 9, 4)],
  [0.74, vec(20, 5, 40), vec(-4, 9.5, 4)],
  [0.88, vec(-16, 5, 45), vec(4, 8.5, 3)],
  [1, vec(-26, 8, 52), vec(5, 9, 2)],
];

const ROOM_Y = -60;
const ROOM_RADIUS = 15;
const PANEL_HEIGHT = 7.4;
/** La primera obra de la sala espera un poco antes de empezar a girar. */
const ROOM_START = 0.06;
/** Punto del recorrido (0–1) en que una obra de la sala queda de frente. */
export const roomStop = (index: number, count: number) => (index ? lerp(ROOM_START, 1, index / (count - 1)) : 0);

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Azar con semilla: la maqueta sale igual en cada visita. */
const seededRandom = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const createMaterials = () => {
  const standard = (color: number, roughness = 0.85, extra: T.MeshStandardMaterialParameters = {}) =>
    new T.MeshStandardMaterial({ color, roughness, ...extra });
  return {
    card: standard(0xd9d5cb, 0.95),
    cardAlt: standard(0xcfcabf, 0.95),
    concrete: standard(0xeceae5, 0.8),
    core: standard(0xd2d0ca, 0.9),
    wood: standard(0x9c5a35, 0.7),
    louver: standard(0x1f4a8a, 0.6),
    leaf: standard(0x5b7c46, 0.95),
    leafAlt: standard(0x7a9656, 0.95),
    trunk: standard(0x7a5f48, 0.9),
    crane: standard(0xf0a21b, 0.5),
    water: standard(0x3c8fb0, 0.08, { metalness: 0.1 }),
    figure: standard(0xffffff, 0.7),
    glass: new T.MeshPhysicalMaterial({ color: 0x9fc2c6, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.42, envMapIntensity: 1.4 }),
    lamp: standard(0xf4efe6, 0.9, { emissive: 0xffb866, emissiveIntensity: 0 }),
  };
};

const box = (w: number, h: number, d: number, material: T.Material, x: number, y: number, z: number, radius = 0) => {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 3, radius) : new T.BoxGeometry(w, h, d);
  geometry.translate(0, h / 2, 0);
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
};

/** Losa de borde orgánico. Devuelve la geometría y su contorno, que también usan las jardineras. */
const slab = (w: number, d: number) => {
  const r = 1.5;
  const thickness = 0.42;
  const skew = 1.4;
  const x = w / 2;
  const z = d / 2;
  const shape = new T.Shape();
  shape.moveTo(-x + r, -z);
  shape.lineTo(x - r - skew, -z);
  shape.quadraticCurveTo(x - skew, -z, x - skew * 0.5, -z + r);
  shape.lineTo(x, z - r * 1.6);
  shape.quadraticCurveTo(x, z, x - r * 1.6, z);
  shape.lineTo(1.5, z);
  shape.quadraticCurveTo(-0.5, z, -2.2, z - 1.3);
  shape.lineTo(-x + r, z - 1.6);
  shape.quadraticCurveTo(-x, z - 1.6, -x, z - 1.6 - r);
  shape.lineTo(-x, -z + r);
  shape.quadraticCurveTo(-x, -z, -x + r, -z);
  const geometry = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 12 });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, thickness, 0);
  return { geometry, shape };
};

/** Borde de cada curva de nivel del terreno. */
const contour = (level: number, x: number) =>
  -5 - level * 1.75 + Math.sin(x * 0.13 + level * 0.35) * 1.9 + Math.sin(x * 0.29 - level * 0.5) * 0.8 + Math.abs(x) * 0.1 * (1 + level * 0.05);

/** Maqueta completa: terreno de cartón, edificio, grúa y jardín. */
const createBuilding = () => {
  const M = createMaterials();
  const random = seededRandom(7);
  const group = new T.Group();
  const pieces: Piece[] = [];
  const add = (object: T.Object3D, from: number, to: number, entrance: Entrance) => {
    object.traverse((child) => {
      if (!(child instanceof T.Mesh)) return;
      child.castShadow = child.material !== M.glass;
      child.receiveShadow = true;
    });
    group.add(object);
    pieces.push({ object, from, to, entrance, y: object.position.y, scale: object.scale.clone() });
  };

  const base = box(64, 1.6, 52, M.card, 0, -1.6, -4);
  base.receiveShadow = true;
  group.add(base);
  for (let k = 0; k < 13; k++) {
    const shape = new T.Shape();
    shape.moveTo(-32, 30);
    for (let x = -32; x <= 32; x += 1) shape.lineTo(x, -Math.max(-30, contour(k, x)));
    shape.lineTo(32, 30);
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, { depth: 0.78, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geometry, k % 2 ? M.card : M.cardAlt);
    mesh.position.y = k * 0.78;
    add(mesh, -0.05 + k * 0.014, 0.012 + k * 0.014, 'drop');
  }

  add(box(24, 0.5, 17, M.concrete, 0, 0, CENTER_Z, 0.1), STRUCTURE[0] - 0.04, STRUCTURE[0], 'drop');
  const matrix = new T.Matrix4();
  const noRotation = new T.Quaternion();
  const structureStep = (STRUCTURE[1] - STRUCTURE[0]) / FLOORS;
  const facadeStep = (FACADE[1] - FACADE[0]) / FLOORS;

  for (let i = 0; i < FLOORS; i++) {
    const y = GROUND + i * FLOOR_HEIGHT;
    const from = STRUCTURE[0] + structureStep * i;
    const width = 19 + Math.sin((i + 1) * 1.7) * 1.6;
    const depth = 12 + Math.cos((i + 1) * 1.3) * 1.1;
    const offset = (i + 1) % 2 ? 0.8 : -0.7;

    // Estructura: columnas, núcleo y losa
    for (const cx of [-7.2, -2.5, 2.5, 7]) {
      for (const cz of [-3.6, 3]) {
        const h = FLOOR_HEIGHT - 0.45;
        const column = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, h, 14).translate(0, h / 2, 0), M.concrete);
        column.position.set(cx, y, CENTER_Z + cz);
        add(column, from, from + structureStep * 0.55, 'rise');
      }
    }
    add(box(4.4, FLOOR_HEIGHT, 4, M.core, -0.4, y, CENTER_Z - 2.4), from, from + structureStep * 0.7, 'rise');
    const { geometry, shape } = slab(width, depth);
    const floor = new T.Mesh(geometry, M.concrete);
    floor.position.set(offset, y + FLOOR_HEIGHT - 0.42, CENTER_Z);
    add(floor, from + structureStep * 0.45, from + structureStep * 1.1, 'drop');

    // Fachada: techo que se encenderá, vidrio retranqueado y celosías de madera
    const facade = FACADE[0] + facadeStep * i;
    const h = FLOOR_HEIGHT - 0.46;
    add(box(15.6, 0.06, 7.6, M.lamp, offset * 0.4, y + FLOOR_HEIGHT - 0.54, CENTER_Z - 0.3), facade, facade + facadeStep, 'grow');
    const glazing = new T.Group();
    glazing.add(box(16, h, 0.08, M.glass, 0, 0, 3.7), box(0.08, h, 7.6, M.glass, 8, 0, 0), box(0.08, h, 7.6, M.glass, -8, 0, 0));
    for (let k = -8; k <= 8; k += 2) glazing.add(box(0.07, h, 0.14, M.core, k, 0, 3.72));
    glazing.position.set(offset * 0.4, y, CENTER_Z - 0.2);
    add(glazing, facade, facade + facadeStep, 'rise');

    const slats = 13;
    const screens = new T.InstancedMesh(new T.BoxGeometry(0.13, h, 0.34).translate(0, h / 2, 0), M.louver, slats * 2);
    for (let k = 0; k < slats; k++) {
      screens.setMatrixAt(k, matrix.makeTranslation((i % 2 ? -7.6 : -3.2) + k * 0.3, 0, 3.95));
      screens.setMatrixAt(slats + k, matrix.makeTranslation((i % 2 ? 3.2 : 4.2) + k * 0.3, 0, 3.95));
    }
    screens.position.set(offset * 0.4, y, CENTER_Z - 0.2);
    add(screens, facade + facadeStep * 0.5, facade + facadeStep * 1.4, 'rise');

    // Jardineras en el borde de la losa
    if (i < FLOORS - 1) {
      const edge = shape.getSpacedPoints(120).filter((q) => q.y > depth / 2 - 3.2 || q.x > width / 2 - 1.8);
      const bushes = [...edge, ...edge];
      const planters = new T.InstancedMesh(new T.IcosahedronGeometry(0.42, 1), i % 2 ? M.leaf : M.leafAlt, bushes.length);
      bushes.forEach((q, k) => {
        const s = 0.5 + random() * 0.8;
        const position = vec(q.x * 0.965 + (random() - 0.5) * 0.3, random() * 0.22, q.y * 0.965 + (random() - 0.5) * 0.3);
        planters.setMatrixAt(k, matrix.compose(position, noRotation, vec(s, s * (0.6 + random() * 0.6), s)));
      });
      planters.position.set(offset, y + FLOOR_HEIGHT + 0.12, CENTER_Z);
      add(planters, FACADE[1] + 0.01 + i * 0.012, FACADE[1] + 0.07 + i * 0.012, 'grow');
    }
  }

  // Ático y cubierta en vuelo
  const roofY = GROUND + FLOORS * FLOOR_HEIGHT;
  add(box(11, 2.2, 6, M.glass, 0, roofY, CENTER_Z - 0.6), FACADE[0] + 0.16, FACADE[0] + 0.2, 'rise');
  add(box(3.8, 2.4, 3.4, M.core, -0.4, roofY, CENTER_Z - 2.2), STRUCTURE[1] - 0.02, STRUCTURE[1] + 0.01, 'rise');
  const roofShape = new T.Shape([[-12.5, -6], [10, -8], [14.5, 3], [4, 8.6], [-12, 6.6]].map(([x, y]) => new T.Vector2(x, y)));
  const roofGeometry = new T.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.16, bevelSegments: 1 });
  roofGeometry.rotateX(Math.PI / 2);
  roofGeometry.translate(0, 0.5, 0);
  const roof = new T.Mesh(roofGeometry, M.concrete);
  roof.position.set(0.4, roofY + 2.2, CENTER_Z);
  roof.rotation.z = 0.055;
  add(roof, FACADE[0] + 0.19, FACADE[1] + 0.01, 'drop');

  // Entrega: piscina, árboles y gente
  add(box(9, 0.12, 3.4, M.water, 6, 0.02, 16.2), 0.72, 0.76, 'grow');
  add(box(10.6, 0.08, 5, M.wood, 6, -0.02, 16.2), 0.71, 0.75, 'grow');
  for (let i = 0; i < 46; i++) {
    const side = i % 3;
    const x = side === 0 ? -14 - random() * 15 : side === 1 ? 14 + random() * 15 : -29 + random() * 58;
    const z = side === 2 ? -7 - random() * 20 : -2 + random() * 22;
    // Delante de la maqueta taparían el texto.
    if ((side === 0 && z > -1) || (side === 1 && z > 7)) continue;
    let level = -1;
    while (level < 12 && z < contour(level + 1, x)) level++;
    const tree = new T.Group();
    const h = 2.2 + random() * 2.8;
    tree.add(new T.Mesh(new T.CylinderGeometry(0.1, 0.16, h, 6).translate(0, h / 2, 0), M.trunk));
    for (let c = 0; c < 3; c++) {
      const crown = new T.Mesh(new T.IcosahedronGeometry(1 + random() * 0.9, 1), random() > 0.5 ? M.leaf : M.leafAlt);
      crown.position.set((random() - 0.5) * 1.5, h + random() * 1.1, (random() - 0.5) * 1.5);
      tree.add(crown);
    }
    tree.position.set(x, (level + 1) * 0.78, z);
    const from = 0.73 + random() * 0.1;
    add(tree, from, from + 0.06, 'grow');
  }
  for (let i = 0; i < 12; i++) {
    const person = new T.Mesh(new T.CapsuleGeometry(0.2, 1.05, 4, 8).translate(0, 0.75, 0), M.figure);
    person.position.set(-9 + random() * 22, 0.02, 13.3 + random() * 6.5);
    add(person, 0.82 + i * 0.004, 0.86 + i * 0.004, 'drop');
  }

  // Grúa torre: llega con la estructura y se retira antes de la entrega
  const crane = new T.Group();
  const jib = new T.Group();
  for (let y = 0; y < 26; y += 1.3) {
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) crane.add(box(0.12, 1.3, 0.12, M.crane, x, y, z));
    crane.add(box(1.1, 0.08, 1.1, M.crane, 0, y, 0));
    const brace = box(0.08, 1.65, 0.08, M.crane, -0.5, y, 0.5);
    brace.rotation.z = -0.65;
    crane.add(brace);
  }
  for (let x = -7; x < 22; x += 1.4) {
    jib.add(box(1.4, 0.1, 0.1, M.crane, x, 0, -0.45), box(1.4, 0.1, 0.1, M.crane, x, 0, 0.45), box(1.4, 0.1, 0.1, M.crane, x, 0.95, 0));
    const brace = box(0.07, 1.1, 0.07, M.crane, x, 0, 0);
    brace.rotation.z = 0.5;
    jib.add(brace);
  }
  jib.add(box(2, 1.6, 1.6, M.core, -6.4, -1.4, 0), box(1.2, 1.4, 1.2, M.figure, 0.9, -1.4, 0.6));
  jib.add(box(0.05, 9, 0.05, M.core, 14, -9, 0), box(1.6, 0.3, 0.9, M.wood, 14, -9.3, 0));
  jib.position.y = 26;
  crane.add(jib);
  crane.position.set(-15, 0, 1);
  crane.traverse((child) => { child.castShadow = child instanceof T.Mesh; });
  group.add(crane);

  // Luz cálida de cada planta, solo al anochecer
  const lights: T.PointLight[] = [];
  for (let i = 0; i < FLOORS; i++) {
    for (const x of [-4.8, 4.8]) {
      const light = new T.PointLight(0xffb060, 0, 11, 1.6);
      light.position.set(x, GROUND + i * FLOOR_HEIGHT + 2, CENTER_Z + 1.4);
      group.add(light);
      lights.push(light);
    }
  }
  return { group, pieces, crane, jib, lights, materials: M };
};

/** La foto ya descodificada: el navegador lo hace fuera del hilo de la página. */
const loadPhoto = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return createImageBitmap(await response.blob());
};

/** Sala: anillo de fotografías con su reflejo en el suelo. */
const createRoom = (images: string[], small: boolean, onTexture: (texture: T.Texture) => void) => {
  const group = new T.Group();
  group.position.y = ROOM_Y;
  const step = (Math.PI * 2) / images.length;
  const arc = step * 0.86;
  const aspect = (ROOM_RADIUS * arc) / PANEL_HEIGHT;
  const panels = images.map((url, i) => {
    const material = new T.MeshBasicMaterial({ side: T.BackSide, toneMapped: false, fog: false, color: 0x24385c });
    const panel = new T.Mesh(new T.CylinderGeometry(ROOM_RADIUS, ROOM_RADIUS, PANEL_HEIGHT, 32, 1, true, -arc / 2, arc), material);
    panel.rotation.y = Math.PI - i * step;
    const reflection = panel.clone();
    const reflectionMaterial = material.clone();
    Object.assign(reflectionMaterial, { transparent: true, opacity: 0.13, side: T.FrontSide });
    reflection.material = reflectionMaterial;
    reflection.scale.y = -1;
    reflection.position.y = -PANEL_HEIGHT - 0.12;
    group.add(panel, reflection);
    void loadPhoto(small ? variantUrl(url, 1280) : url).then((photo) => {
      const texture = new T.Texture(photo);
      texture.needsUpdate = true;
      texture.onUpdate = () => photo.close(); // Ya está en la gráfica: libera la copia.
      // Recorte centrado (como object-fit: cover) y espejado, porque el panel se ve desde dentro. En
      // vertical va del revés porque un ImageBitmap no se puede voltear al subirlo a la gráfica.
      const ratio = photo.width / photo.height;
      const width = Math.min(1, aspect / ratio);
      const height = Math.min(1, ratio / aspect);
      texture.flipY = false;
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.repeat.set(-width, -height);
      texture.offset.set((1 + width) / 2, (1 + height) / 2);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 8;
      onTexture(texture);
      for (const m of [material, reflectionMaterial]) {
        m.map = texture;
        m.color.set(0xffffff);
        m.needsUpdate = true;
      }
    }).catch(() => {}); // Sin foto, el panel se queda en azul.
    return panel;
  });
  return { group, panels, step };
};

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(resolve); });

/**
 * Luz ambiente de la maqueta. Calcularla estrena varios programas de la tarjeta gráfica y, si se usan sin
 * estar listos, la página se detiene hasta que lo estén (0,7 s medidos). Por eso hay un ensayo previo: los
 * mismos pasos, pero cada dibujo solo encarga su programa, que se compila en segundo plano.
 */
const createEnvironment = async (renderer: T.WebGLRenderer) => {
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const { render } = renderer;
  const programs: Promise<unknown>[] = [];
  try {
    renderer.render = (scene, camera) => { programs.push(renderer.compileAsync(scene, camera)); };
    pmrem.fromScene(room, 0.04).dispose();
  } finally {
    renderer.render = render;
  }
  await Promise.all(programs);
  await nextFrame();
  const environment = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  room.dispose();
  return environment;
};

export function createModelScene({ canvas, services, room, caption, phases, levels, images, onActive, onPick }: ModelSceneOptions): ModelScene {
  const reduced = prefersReducedMotion();
  const small = window.innerWidth < 760;

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, 0.5, 400);
  const background = new T.Color();
  const fog = new T.Fog(0xffffff, 70, 150);
  scene.background = background;
  scene.fog = fog;

  const sun = new T.DirectionalLight(0xfff3e2, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 130 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 5;
  const sky = new T.HemisphereLight(0xe6f0ff, 0xb8b2a6, 0.8);
  scene.add(sun, sun.target, sky);

  /** Trabajo pesado pendiente: se hace por partes, en las pausas del desplazamiento. */
  const pending: (() => void)[] = [];
  const building = createBuilding();
  const gallery = createRoom(images, small, (texture) => pending.push(() => renderer.initTexture(texture)));
  scene.add(building.group, gallery.group);

  const NIGHT = new T.Color(0x0d1527);
  const DAY = new T.Color(0xd0deef);
  const DUSK = new T.Color(0xf0c6a0);
  const EVENING = new T.Color(0x132038);
  const SUN_DAY = new T.Color(0xfff3e2);
  const SUN_DUSK = new T.Color(0xff9a55);

  /** Resolución del lienzo: baja sola si el equipo no llega a 45 fotogramas por segundo. */
  let quality = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
  let averageDt = 1 / 60;
  let measured = 0;
  let viewWidth = 1;
  let viewHeight = 1;
  const resize = () => {
    viewWidth = window.innerWidth;
    viewHeight = canvas.clientHeight;
    renderer.setPixelRatio(quality);
    renderer.setSize(viewWidth, viewHeight, false);
    camera.aspect = viewWidth / viewHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  let pointerX = 0;
  let pointerY = 0;
  const onPointerMove = (e: PointerEvent) => {
    pointerX = e.clientX / window.innerWidth - 0.5;
    pointerY = e.clientY / window.innerHeight - 0.5;
  };
  if (!reduced) window.addEventListener('pointermove', onPointerMove, { passive: true });

  const raycaster = new T.Raycaster();
  const onRoomClick = (e: MouseEvent) => {
    if ((e.target as Element).closest('a, button')) return;
    raycaster.setFromCamera(new T.Vector2((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2), camera);
    const hit = raycaster.intersectObjects(gallery.panels)[0];
    if (hit) onPick(gallery.panels.indexOf(hit.object as (typeof gallery.panels)[number]));
  };
  room.addEventListener('click', onRoomClick);

  let progress = sectionProgress(services);
  let roomProgress = sectionProgress(room);
  let lookX = 0;
  let lookY = 0;
  let activePanel = 0;
  let tone = '';
  const position = new T.Vector3();
  const target = new T.Vector3();

  const followPath = (p: number) => {
    let i = 0;
    while (i < CAMERA_PATH.length - 2 && p > CAMERA_PATH[i + 1][0]) i++;
    const [fromP, fromPosition, fromTarget] = CAMERA_PATH[i];
    const [toP, toPosition, toTarget] = CAMERA_PATH[i + 1];
    const t = smooth(segment(p, fromP, toP));
    position.lerpVectors(fromPosition, toPosition, t);
    target.lerpVectors(fromTarget, toTarget, t);
  };

  const updatePieces = (p: number) => {
    for (const { object, from, to, entrance, y, scale } of building.pieces) {
      const k = segment(p, from, to);
      const e = easeOut(k);
      object.visible = k > 0.001;
      if (!object.visible) continue;
      if (entrance === 'drop') {
        object.position.y = y + (1 - e) * 11;
        object.scale.copy(scale).multiplyScalar(0.7 + 0.3 * e);
      } else if (entrance === 'rise') {
        object.scale.set(scale.x, Math.max(0.001, scale.y * e), scale.z);
      } else {
        object.scale.copy(scale).multiplyScalar(Math.max(0.001, e));
      }
    }
  };

  const updateModel = (p: number, t: number) => {
    updatePieces(p);
    const craneIn = easeOut(segment(p, 0.2, 0.25)) * (1 - smooth(segment(p, 0.66, 0.74)));
    building.crane.visible = craneIn > 0.002;
    building.crane.scale.y = Math.max(0.001, craneIn);
    building.jib.rotation.y = -0.35 + p * 5 + (reduced ? 0 : Math.sin(t * 0.25) * 0.06);

    // Amanece al llegar, atardece con la entrega y termina de noche con las luces encendidas.
    const dawn = smooth(segment(p, 0, 0.07));
    const dusk = smooth(segment(p, 0.76, 0.87));
    const evening = smooth(segment(p, 0.86, 0.97));
    background.copy(NIGHT).lerp(DAY, dawn).lerp(DUSK, dusk).lerp(EVENING, evening);
    fog.color.copy(background);
    sun.color.copy(SUN_DAY).lerp(SUN_DUSK, dusk);
    sun.intensity = lerp(3, 2.6, dusk) * (1 - evening * 0.9) * lerp(0.12, 1, dawn);
    sky.intensity = lerp(0.8, 0.22, evening) * lerp(0.2, 1, dawn);
    scene.environmentIntensity = lerp(0.42, 0.13, evening) * lerp(0.2, 1, dawn);
    building.materials.lamp.emissiveIntensity = evening * 2.2;
    building.materials.glass.opacity = lerp(0.42, 0.26, evening);
    building.lights.forEach((light, i) => { light.intensity = 34 * segment(evening, i * 0.06, i * 0.06 + 0.4); });
    const angle = lerp(0.7, 2.5, segment(p, 0, 0.87));
    sun.position.set(Math.cos(angle) * 44, lerp(46, 13, dusk), 34);

    followPath(p);
    const portrait = camera.aspect < 1;
    const distance = portrait ? 1.75 : 1.14;
    fog.near = 70 * distance;
    fog.far = 150 * distance;
    if (portrait) target.x *= 0.1;
    camera.fov = 32;
    camera.position.copy(position).sub(target).multiplyScalar(distance).add(target);
    camera.position.x += lookX * 5;
    camera.position.y -= lookY * 2.5;
    camera.lookAt(target);
    // El edificio se corre para dejar sitio al texto: a la derecha en ancho, hacia arriba en vertical.
    if (camera.aspect > 1.2) camera.setViewOffset(viewWidth, viewHeight, -viewWidth * 0.07, 0, viewWidth, viewHeight);
    else camera.setViewOffset(viewWidth, viewHeight, 0, viewHeight * 0.1, viewWidth, viewHeight);
  };

  const updateRoom = (q: number, roomTop: number) => {
    background.copy(NIGHT);
    fog.color.copy(NIGHT);
    camera.clearViewOffset();
    camera.fov = viewWidth < 760 ? 62 : 44;
    const position = segment(q, ROOM_START, 1) * (images.length - 1);
    const from = Math.floor(position);
    const turn = from + smooth(segment(position - from, 0.31, 0.69));
    const between = Math.abs(turn - Math.round(turn));
    const angle = turn * gallery.step + lookX * 0.16;
    const back = 4 + between * 6;
    camera.position.set(-Math.sin(angle) * back, ROOM_Y + 0.5, Math.cos(angle) * back);
    // Mirar más abajo sube las fotos y deja sitio al texto; en móviles bajos hace falta más.
    const drop = viewWidth < 760 && viewHeight < 760 ? 3 : 1.15;
    camera.lookAt(Math.sin(angle) * ROOM_RADIUS, ROOM_Y - drop - lookY * 0.8, -Math.cos(angle) * ROOM_RADIUS);
    const index = Math.round(turn);
    if (index !== activePanel) {
      activePanel = index;
      onActive(index);
    }
    caption.style.setProperty('--o', String(clamp(1 - between * 3.4) * segment(roomTop, window.innerHeight * 0.3, 0)));
  };

  const updateTexts = (p: number) => {
    const exit = smooth(segment(services.getBoundingClientRect().bottom, window.innerHeight * 0.72, window.innerHeight));
    phases.forEach((el, i) => {
      const [from, to] = PHASE_RANGES[i];
      const last = i === phases.length - 1;
      let opacity = i === 0 ? 1 - smooth(segment(p, 0.055, 0.08)) : smooth(segment(p, from, from + 0.02)) * (last ? 1 : 1 - smooth(segment(p, to - 0.015, to)));
      if (last) opacity *= exit;
      el.style.opacity = String(opacity);
      el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
      el.style.transform = `translateY(${(1 - opacity) * 26}px)`;
    });
    levels.forEach((el, i) => el.style.setProperty('--p', String(segment(p, LEVEL_RANGES[i][0], LEVEL_RANGES[i][1]))));
    const bar = levels[0]?.parentElement;
    if (bar) {
      bar.style.opacity = String(exit);
      bar.style.visibility = exit < 0.01 ? 'hidden' : 'visible';
    }
  };

  // Materiales, geometrías y sombras se preparan aquí, con todo visible y antes de llegar a la
  // sección: si se dejara para cuando aparece cada pieza, el desplazamiento daría tirones.
  let compiled = false;
  let disposed = false;
  let shadowTurn = false;
  const warmUp = (part: T.Object3D) => {
    building.group.visible = part === building.group;
    gallery.group.visible = part === gallery.group;
    part.traverse((object) => { object.frustumCulled = false; });
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    part.traverse((object) => { object.frustumCulled = true; });
  };
  let warm = false;
  let environment: T.WebGLRenderTarget | undefined;
  const prepare = async () => {
    await nextFrame();
    environment = await createEnvironment(renderer);
    if (disposed) {
      environment.dispose();
      return;
    }
    scene.environment = environment.texture;
    await nextFrame();
    await renderer.compileAsync(scene, camera);
  };
  void prepare().catch(() => {}).finally(() => {
    if (disposed) return;
    compiled = true;
    pending.push(() => warmUp(building.group), () => { warmUp(gallery.group); warm = true; });
  });
  const adjustQuality = (dt: number) => {
    averageDt += (dt - averageDt) * 0.05;
    measured++;
    if (measured < 45 || averageDt < 1 / 45 || quality <= 1) return;
    quality = Math.max(1, quality - 0.25);
    measured = 0;
    averageDt = 1 / 60;
    resize();
  };

  return {
    frame(dt, t, idle) {
      if (disposed || !compiled) return;
      if (pending.length && (idle || nearViewport(services, window.innerHeight))) {
        pending.shift()!();
        return;
      }
      if (!warm) return;
      if (!nearViewport(services) && !nearViewport(room)) return;
      progress = damp(progress, sectionProgress(services), dt, 6, reduced);
      roomProgress = damp(roomProgress, sectionProgress(room), dt, 6, reduced);
      lookX = damp(lookX, pointerX, dt, 4, reduced);
      lookY = damp(lookY, pointerY, dt, 4, reduced);

      const roomTop = room.getBoundingClientRect().top;
      const inRoom = roomTop < window.innerHeight * 0.35;
      building.group.visible = !inRoom;
      gallery.group.visible = inRoom;
      if (inRoom) updateRoom(roomProgress, roomTop);
      else updateModel(progress, t);
      updateTexts(progress);

      // De día el texto y el encabezado van en tinta. El encabezado escucha este aviso.
      const nextTone = progress < 0.03 || progress > 0.85 ? 'dark' : 'light';
      if (nextTone !== tone) {
        tone = nextTone;
        services.dataset.tone = tone;
        window.dispatchEvent(new Event('garam:tone'));
      }
      camera.updateProjectionMatrix();
      // Las sombras, a la mitad de fotogramas: son lo más caro y no se aprecia.
      shadowTurn = !shadowTurn;
      renderer.shadowMap.needsUpdate = shadowTurn && !inRoom;
      renderer.render(scene, camera);
      adjustQuality(dt);
    },
    dispose() {
      disposed = true;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      room.removeEventListener('click', onRoomClick);
      scene.traverse((object) => {
        if (!(object instanceof T.Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat() as T.Material[]) {
          (material as T.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      environment?.dispose();
      renderer.dispose();
    },
  };
}
