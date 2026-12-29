// Exportación CSV que se abre en Excel sin riesgo.
// Los datos los escribe el visitante: una celda que empieza por = + - @ (o tabulador) se
// ejecutaría como fórmula al abrir el archivo. Se le antepone un apóstrofo, que Excel trata
// como texto. Los teléfonos (+58 …) solo llevan dígitos y separadores: se dejan como están.
const FORMULA_START = /^[\s\u0000]*[=+\-@\t\r]/;
const ONLY_NUMBER = /^\+?[\d\s().-]+$/;

export function csvCell(value: unknown): string {
  const text = value instanceof Date ? value.toISOString() : String(value ?? '');
  const safe = FORMULA_START.test(text) && !ONLY_NUMBER.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Con BOM UTF-8: sin él, Excel muestra mal las tildes y la ñ. */
export function toCsv<K extends string>(columns: readonly K[], rows: ReadonlyArray<Record<K, unknown>>): string {
  return '\uFEFF' + [columns.join(','), ...rows.map((row) => columns.map((c) => csvCell(row[c])).join(','))].join('\r\n');
}
