import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { matchesSelection, countBy, csv } from '../dist/analytics.js';
import { binsFor, colourFor, countPalettes } from '../dist/map.js';
import { densityAt } from '../dist/kde.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = async name => JSON.parse(await readFile(path.join(root, 'dist', 'data', name), 'utf8'));
const index = await load('index.json'), incidents = await load('incidents.json');
assert.equal(incidents.length, 1754);
assert.equal(new Set(incidents.map(p => p.id)).size, 1754);
assert.ok(incidents.filter(p => p.g).every(p => p.n));
assert.equal(incidents.filter(p => matchesSelection(p, { outside: true })).length, 4);
assert.equal(incidents.filter(p => matchesSelection(p, {})).length, 1754);
for (const level of [1, 2, 3]) {
  const key = { 1: 'p', 2: 'd', 3: 's' }[level];
  const counts = countBy(incidents, key);
  for (const area of index.areas.filter(a => a.level === level)) {
    assert.equal(counts.get(area.id) || 0, area.count, `Count mismatch: ${area.id}`);
    const selection = { [key]: area.id };
    assert.equal(incidents.filter(p => matchesSelection(p, selection)).length, area.count);
    if (level === 3) {
      const gn = await load(`gn/${area.id}.json`);
      assert.equal(gn.features.reduce((sum, f) => sum + f.properties.count, 0), area.count, `GN count mismatch: ${area.id}`);
      for (const feature of gn.features) {
        assert.equal(feature.properties.ds, area.id);
        assert.equal(incidents.filter(p => matchesSelection(p, { ...selection, g: feature.properties.id })).length, feature.properties.count);
      }
    }
  }
  assert.equal([...counts.values()].reduce((a, b) => a + b, 0), 1750);
}
assert.ok(incidents.every(p => p.x > 79 && p.x < 83 && p.y > 5 && p.y < 10.5));
assert.equal(csv([['Name', 'Count'], ['A,"B"', 2]]), '\uFEFFName,Count\r\n"A,""B""",2');
assert.equal(csv([['=1+1']]), "\uFEFF'=1+1");
assert.equal(colourFor(0, 3), '#e9f5e2');
for (const [count, colour] of [[1, '#9fed72'], [5, '#9fed72'], [6, '#ffeccb'], [10, '#ffeccb'], [11, '#ffa97b'], [20, '#ffa97b'], [21, '#f0553e'], [30, '#f0553e'], [31, '#e00000'], [39, '#e00000']]) {
  assert.equal(colourFor(count, 3), colour, `DS colour classification failed at ${count}`);
}
assert.deepEqual(binsFor(3).map(bin => bin.label), ['0', '1–5', '6–10', '11–20', '21–30', '31+']);
assert.equal(new Set(binsFor(3).map(bin => bin.colour)).size, 6);
for (const key of Object.keys(countPalettes)) {
  const bins = binsFor(3, key);
  assert.deepEqual(bins.map(bin => bin.label), ['0', '1–5', '6–10', '11–20', '21–30', '31+']);
  const rgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
  const low = rgb(bins[1].colour), high = rgb(bins[5].colour);
  assert.ok(low[1] > low[0] && low[1] > low[2], `Palette ${key} must use green for lower counts`);
  assert.ok(high[0] > high[1] && high[0] > high[2], `Palette ${key} must use red for higher counts`);
}
const metadata = await load('density/metadata.json');
const densityBuffer = await readFile(path.join(root, 'dist', 'data', 'density', 'surface.f32'));
assert.equal(metadata.inputCount, incidents.length);
assert.equal(metadata.analysisCrs, 'EPSG:32644');
assert.equal(metadata.units, 'records/km²');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(metadata.sourceIncidentSha256, index.source.incidentSha256);
assert.equal(metadata.sourceIncidentSha256, hash(await readFile(path.join(root, '..', 'HecIncidents.gpkg'))));
assert.equal(metadata.gridFileSha256, hash(densityBuffer));
assert.ok(metadata.bandwidthMetres > 0 && metadata.gridCellMetres <= metadata.bandwidthMetres / 8);
assert.ok(metadata.validation.maximumAbsoluteError < 1e-8);
assert.equal(densityBuffer.byteLength, metadata.grid.width * metadata.grid.height * 4);
const densityValues = new Float32Array(densityBuffer.buffer, densityBuffer.byteOffset, densityBuffer.byteLength / 4);
let finiteCount = 0, maximum = 0;
for (const value of densityValues) if (Number.isFinite(value)) { assert.ok(value >= 0); finiteCount++; maximum = Math.max(maximum, value); }
assert.ok(finiteCount > 1000);
assert.ok(Math.abs(maximum - metadata.maximum) < 1e-8);
const densitySurface = { metadata, values: densityValues };
const sample = densityAt(densitySurface, incidents[0].x, incidents[0].y);
assert.ok(Number.isFinite(sample) && sample >= 0);
assert.equal(densityAt(densitySurface, incidents[0].x, incidents[0].y), sample);
assert.equal(densityAt(densitySurface, 0, 0), null);
let comparisonCount = 0, maximumDisplayError = 0;
for (const reference of metadata.validation.displayReferenceSamples) {
  const value = densityAt(densitySurface, reference.longitude, reference.latitude);
  if (value === null) continue;
  comparisonCount++;
  maximumDisplayError = Math.max(maximumDisplayError, Math.abs(value - reference.exactDensity));
}
assert.ok(comparisonCount >= 45, 'Display grid must cover the independent reference locations');
assert.ok(maximumDisplayError < .001, 'Projection/interpolation must agree with the independent continuous model');
console.log('PASS: 1,754 records; all province/district/DS/GN counts reconcile; 4 unmatched; coordinate bounds and CSV escaping verified.');
console.log('PASS: fixed DS colour ranges, all class boundaries and distinct legend colours verified.');
console.log(`PASS: metric KDE (${(metadata.bandwidthMetres/1000).toFixed(2)} km bandwidth), nonnegative grid, independent oracle agreement and coordinate-based sampling verified.`);
console.log(`PASS: ${comparisonCount} display samples checked against direct Gaussian sums; maximum interpolation error ${maximumDisplayError.toExponential(3)} records/km².`);
