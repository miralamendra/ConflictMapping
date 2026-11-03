export const levelLabels = { 1: 'Province', 2: 'District', 3: 'DS division', 4: 'GN division' };
export const pluralLabels = { 1: 'Provinces', 2: 'Districts', 3: 'DS divisions', 4: 'GN divisions' };
export const levelKeys = { 1: 'p', 2: 'd', 3: 's', 4: 'g' };

export function matchesSelection(point, selection) {
  if (selection.outside) return point.s === null;
  return (!selection.p || point.p === selection.p) && (!selection.d || point.d === selection.d) && (!selection.s || point.s === selection.s) && (!selection.g || point.g === selection.g);
}

export function countBy(points, key) {
  const counts = new Map();
  for (const p of points) if (p[key]) counts.set(p[key], (counts.get(p[key]) || 0) + 1);
  return counts;
}

export function csv(rows) {
  const escape = value => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return '\uFEFF' + rows.map(row => row.map(escape).join(',')).join('\r\n');
}
