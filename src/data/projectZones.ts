import { Project, ProjectCategory } from '../types/portfolio';

/** Punto exacto en el mapa. Solo para obras comerciales, corporativas o de salud. */
interface MapPoint {
  lat: number;
  lng: number;
  zoom: number;
}

const PROJECT_POINTS: Record<string, MapPoint> = {
  'tienda-restaurante': { lat: 10.4986, lng: -66.8511, zoom: 16 },
  'torre-el-rosal-p10': { lat: 10.4912, lng: -66.8618, zoom: 16 },
  'torre-el-rosal-p6': { lat: 10.4916, lng: -66.8612, zoom: 16 },
  'urgencias-la-candelaria': { lat: 10.5048, lng: -66.9035, zoom: 16 },
  'urgencias-torre-europa': { lat: 10.4915, lng: -66.8602, zoom: 17 },
};

/** Categorías que admiten un punto exacto (nunca viviendas). */
const PUBLIC_CATEGORIES: readonly ProjectCategory[] = ['Comercial', 'Corporativo', 'Salud / Especializada'];

/** Vista general de Caracas. */
const DEFAULT_CENTER: MapPoint = { lat: 10.496, lng: -66.858, zoom: 13 };

const CITY_LABEL = 'Caracas';

/** Orden de lectura de las zonas (las que no estén aquí van al final). */
export const ZONE_ORDER = ['Altamira', 'La Castellana', 'El Rosal', 'La Candelaria', 'Caracas', 'Galipán'] as const;

/** Segmentos de la ubicación sin el prefijo «Urb. ». */
const locationParts = (location: string): string[] =>
  location
    .split(' · ')
    .map((s) => s.trim().replace(/^Urb\.\s+/, ''))
    .filter(Boolean);

/** Zona de la obra: primer segmento de project.location; nunca dice más que la ubicación. */
export const getZoneLabel = (project: Pick<Project, 'location'>): string =>
  locationParts(project.location)[0] ?? CITY_LABEL;

export interface ZoneGroup {
  zone: string;
  projects: Project[];
}

/** Agrupa obras por zona, en ZONE_ORDER; conserva el orden del portafolio dentro de cada zona. */
export const groupProjectsByZone = (projects: Project[]): ZoneGroup[] => {
  const groups = new Map<string, Project[]>();
  for (const p of projects) {
    const zone = getZoneLabel(p);
    groups.set(zone, [...(groups.get(zone) ?? []), p]);
  }
  const rank = (z: string) => {
    const i = (ZONE_ORDER as readonly string[]).indexOf(z);
    return i === -1 ? ZONE_ORDER.length : i;
  };
  return [...groups.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([zone, list]) => ({ zone, projects: list }));
};

/**
 * URL del mapa de Google (solo capa de calles). Viviendas y obras sin barrio: nivel de zona,
 * nunca un punto exacto. Punto exacto solo para obras comerciales, corporativas o de salud.
 */
export const mapEmbedUrl = (project: Project): string => {
  const zone = getZoneLabel(project);
  const point = PROJECT_POINTS[project.id];
  const base = 'https://maps.google.com/maps';
  const tail = '&hl=es&t=m&output=embed';

  if (zone !== CITY_LABEL && point && PUBLIC_CATEGORIES.includes(project.category)) {
    return `${base}?q=${point.lat},${point.lng}&z=${point.zoom}${tail}`;
  }
  if (zone === CITY_LABEL) {
    // Solo la ciudad: vista general centrada, sin barrio.
    const { lat, lng, zoom } = DEFAULT_CENTER;
    return `${base}?q=${encodeURIComponent(CITY_LABEL)}&ll=${lat},${lng}&z=${zoom}${tail}`;
  }
  // Consulta de texto a nivel de zona, construida a partir de la ubicación.
  const query = locationParts(project.location).join(', ');
  return `${base}?q=${encodeURIComponent(query)}&z=14${tail}`;
};
