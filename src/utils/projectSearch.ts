import { getZoneLabel } from '../data/projectZones';
import type { Project } from '../types/portfolio';

/** Minúsculas y sin tildes: «galipan» encuentra «Galipán». */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** true si cada palabra buscada aparece en el nombre, el lema, la ubicación o la tipología. */
export function matchesProject(project: Project, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    [project.title, project.subtitle, project.slogan, project.location, getZoneLabel(project), project.category].join(' ')
  );
  return words.every((word) => haystack.includes(word));
}
