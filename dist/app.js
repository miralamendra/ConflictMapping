import { matchesSelection, countBy, csv, levelLabels, pluralLabels, levelKeys } from './analytics.js';
import { SpatialMap, binsFor, countPalettes } from './map.js';

const $ = id => document.getElementById(id);
const number = value => new Intl.NumberFormat('en').format(value);
const percent = value => `${value.toFixed(1)}%`;
const state = { p: '', d: '', s: '', g: '', outside: false, level: 3, view: 'areas', display: 'counts', shading: true, palette: 'custom', tableQuery: '', sort: 'count', page: 0, comparison: new Set(), focusedArea: '', focusedRecord: null, recordSelection: new Set(), panel: '' };
try { const saved = localStorage.getItem('hec-map-palette-v2'); if (Object.hasOwn(countPalettes, saved)) state.palette = saved; } catch { /* The default palette also works without browser storage. */ }
const cache = new Map();
const pending = new Map();
let data, incidents = [], incidentLookup = new Map(), lookup = new Map(), featureLookup = new Map(), geometries = {}, countryGeometry, spatialMap, visiblePoints = [], visibleAreas = [], currentCounts = new Map(), renderId = 0;
const perPage = 50;

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url.split('/').at(-1)} (${response.status}).`);
  return response.json();
}

function announce(text) { $('announcement').textContent = text; }
function scope() { return lookup.get(state.g || state.s || state.d || state.p); }
function scopeName() { return state.outside ? 'Unmatched records' : scope()?.name || 'Sri Lanka'; }
function areaCount(id) { return lookup.get(id)?.level === state.level ? currentCounts.get(id) || 0 : lookup.get(id)?.count || 0; }

function clearSelections() {
  state.comparison.clear(); state.recordSelection.clear(); state.focusedArea = ''; state.focusedRecord = null;
}

function highlightedAreas() {
  const ids = new Set(state.comparison);
  if (state.focusedArea) ids.add(state.focusedArea);
  return ids;
}

function highlightedRecords() {
  const ids = new Set(state.recordSelection);
  if (state.focusedRecord !== null) ids.add(state.focusedRecord);
  return ids;
}

function highlightedBounds() {
  const bounds = [...highlightedAreas()].map(id => lookup.get(id)?.bbox).filter(Boolean);
  for (const id of highlightedRecords()) {
    const point = incidentLookup.get(id);
    if (point) bounds.push([point.x, point.y, point.x, point.y]);
  }
  if (!bounds.length) return null;
  return [Math.min(...bounds.map(b => b[0])), Math.min(...bounds.map(b => b[1])), Math.max(...bounds.map(b => b[2])), Math.max(...bounds.map(b => b[3]))];
}

function updateHighlights({ fit = false } = {}) {
  if (!spatialMap) return;
  spatialMap.map.closePopup();
  const areaIds = highlightedAreas(), recordIds = highlightedRecords();
  spatialMap.highlight({ areaIds, recordIds, incidentLookup, featureLookup, scopeFeature: featureLookup.get(scope()?.id) });
  $('map-focus').hidden = areaIds.size + recordIds.size === 0;
  $('inspect-area').hidden = areaIds.size !== 1 || recordIds.size > 0;
  if (areaIds.size === 1) {
    const area = lookup.get([...areaIds][0]);
    $('inspect-area').textContent = area.level < 4 ? `View ${pluralLabels[area.level + 1].toLowerCase().replace('ds', 'DS').replace('gn', 'GN')}` : 'Use area filter';
  }
  if (areaIds.size) {
    $('focus-name').textContent = areaIds.size === 1 ? lookup.get([...areaIds][0]).name : `${areaIds.size} areas highlighted`;
    const count = [...areaIds].reduce((sum, id) => sum + areaCount(id), 0);
    $('focus-detail').textContent = `${number(count)} recorded incidents${areaIds.size === 1 ? ` · ${levelLabels[lookup.get([...areaIds][0]).level]}` : ''}`;
  } else if (recordIds.size) {
    $('focus-name').textContent = recordIds.size === 1 ? `Record ${[...recordIds][0]}` : `${recordIds.size} records highlighted`;
    $('focus-detail').textContent = recordIds.size === 1 ? incidentLookup.get([...recordIds][0])?.n || 'Outside supplied boundaries' : 'Selected incident locations';
  }
  requestAnimationFrame(() => { spatialMap.resize(); if (fit) fitExtent({ automatic: true }); });
}

function focusArea(area) {
  state.comparison.clear();
  state.focusedArea = area.id; state.focusedRecord = null; state.recordSelection.clear();
  renderTable(); updateHighlights({ fit: false });
  announce(`${area.name} highlighted on the map, ${areaCount(area.id)} recorded incidents.`);
}

function focusRecord(point) {
  state.recordSelection.clear();
  state.focusedRecord = point.id; state.focusedArea = ''; state.comparison.clear();
  renderTable(); updateHighlights();
  requestAnimationFrame(() => {
    spatialMap.resize(); spatialMap.openRecord(point, lookup);
  });
  announce(`Record ${point.id} highlighted on the map.`);
}

function updateLayout() {
  const workspace = $('workspace');
  workspace.classList.toggle('table-mode', state.view !== 'map');
  workspace.classList.toggle('panel-open', !!state.panel);
  $('area-sidebar').hidden = state.panel !== 'filters';
  $('filters-toggle').setAttribute('aria-expanded', String(state.panel === 'filters'));
  $('view-toggle').setAttribute('aria-expanded', String(state.view !== 'map'));
  requestAnimationFrame(() => {
    const popupVisible = !!document.querySelector('.leaflet-popup');
    spatialMap?.resize();
    const point = popupVisible && incidentLookup.get(state.focusedRecord);
    if (point) spatialMap.openRecord(point, lookup);
  });
}

function togglePanel(panel) {
  if (!data || !spatialMap) return;
  const opening = state.panel !== panel;
  state.panel = opening ? panel : '';
  $('export-menu').open = false;
  if (state.view !== 'map') changeView('map');
  else updateLayout();
  if (opening) requestAnimationFrame(() => $('area-search').focus());
}

function closePanel() {
  const previous = state.panel;
  state.panel = '';
  updateLayout();
  if (previous) $(previous + '-toggle').focus();
}

async function gnData(ds) {
  if (cache.has(ds)) return cache.get(ds);
  if (pending.has(ds)) return pending.get(ds);
  const request = json(`./data/gn/${ds}.json`).then(collection => {
    cache.set(ds, collection);
    collection.features.forEach(feature => { lookup.set(feature.properties.id, feature.properties); featureLookup.set(feature.properties.id, feature); });
    return collection;
  }).finally(() => pending.delete(ds));
  pending.set(ds, request);
  return request;
}

function options(select, rows, allLabel, selected) {
  select.replaceChildren(new Option(allLabel, ''));
  rows.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(area => select.add(new Option(area.name, area.id)));
  select.value = selected;
}

function updateSelectors() {
  options($('province-select'), data.areas.filter(a => a.level === 1), 'All provinces', state.p);
  options($('district-select'), data.areas.filter(a => a.level === 2 && (!state.p || a.province === state.p)), 'All districts', state.d);
  options($('ds-select'), data.areas.filter(a => a.level === 3 && (!state.p || a.province === state.p) && (!state.d || a.district === state.d)), 'All DS divisions', state.s);
  $('gn-field').hidden = !state.s;
  if (state.s && cache.has(state.s)) options($('gn-select'), cache.get(state.s).features.map(f => f.properties), 'All GN divisions', state.g);
  const gnOption = $('boundary-level').querySelector('option[value="4"]');
  gnOption.disabled = !state.s;
  gnOption.textContent = state.s ? 'GN divisions' : 'GN divisions (select a DS)';
  $('boundary-level').value = String(state.level);
}

function areaMatches(area) {
  if (state.outside) return false;
  if (state.p && area.province !== state.p) return false;
  if (state.d && area.level >= 2 && area.district !== state.d) return false;
  if (state.s && area.level >= 3 && area.ds !== state.s) return false;
  if (state.g && area.level === 4 && area.id !== state.g) return false;
  return true;
}

function refreshSummary() {
  const selected = scope();
  $('scope-name').textContent = scopeName();
  $('scope-name').title = scopeName();
  const parents = selected ? [lookup.get(selected.province)?.name, selected.level > 2 ? lookup.get(selected.district)?.name : null, selected.level > 3 ? lookup.get(selected.ds)?.name : null].filter((v, i, arr) => v && v !== selected.name && arr.indexOf(v) === i) : [];
  $('scope-breadcrumb').textContent = state.outside ? 'Outside the supplied administrative boundaries' : selected ? [...parents, levelLabels[selected.level]].join(' / ') : 'National overview';
  $('scope-breadcrumb').title = $('scope-breadcrumb').textContent;
  $('scope-count').textContent = number(visiblePoints.length);
  $('summary-count').textContent = number(visiblePoints.length);
  $('summary-share').textContent = percent(visiblePoints.length / data.total * 100);
  const key = state.s ? 'g' : 's';
  $('summary-coverage-label').textContent = state.s ? 'GN divisions with records' : 'DS divisions with records';
  $('summary-coverage').textContent = number(new Set(visiblePoints.map(p => p[key]).filter(Boolean)).size);
  $('zero-note').hidden = visiblePoints.length > 0;
  $('dataset-status').textContent = `${number(data.total)} records · ${number(data.assigned)} assigned · ${data.unassigned} unmatched`;
  $('outside-button').textContent = state.outside ? 'Return to Sri Lanka' : `${data.unassigned} unmatched`;
  $('outside-button').setAttribute('aria-label', state.outside ? 'Return to national view' : `View ${data.unassigned} unmatched records`);
  document.querySelector('.filter-indicator').hidden = !(state.p || state.d || state.s || state.g || state.outside);
}

function refreshRanking() {
  const level = state.s ? 4 : 3;
  const counts = countBy(visiblePoints, levelKeys[level]);
  const areas = [...lookup.values()].filter(a => a.level === level && areaMatches(a)).map(a => ({ ...a, scopedCount: counts.get(a.id) || 0 })).sort((a, b) => b.scopedCount - a.scopedCount || a.name.localeCompare(b.name)).slice(0, 5);
  $('ranking-heading').textContent = `${pluralLabels[level]} by count`;
  $('ranking-list').replaceChildren();
  if (!areas.length || !visiblePoints.length) {
    $('ranking-list').append(element('li', state.outside ? 'These records have no assigned area.' : 'No incident records in this selection.', 'small-note'));
    return;
  }
  for (const area of areas) {
    const li = element('li'), button = element('button');
    button.append(element('span', area.name, 'rank-name'), element('span', number(area.scopedCount), 'rank-count'));
    const meter = element('span', undefined, 'rank-meter'), fill = element('i');
    meter.setAttribute('aria-hidden', 'true'); fill.style.setProperty('--width', `${area.scopedCount / Math.max(areas[0].scopedCount, 1) * 100}%`); meter.append(fill); button.append(meter);
    button.setAttribute('aria-label', `${area.name}, ${area.scopedCount} incidents. Preview ${levelLabels[area.level]} on map.`);
    button.addEventListener('click', () => focusArea(area)); li.append(button); $('ranking-list').append(li);
  }
}

function refreshLegend() {
  const density = state.display === 'density';
  $('shading-toggle').disabled = density || state.display === 'counts';
  $('shading-toggle').closest('label').hidden = state.display !== 'points';
  $('shading-toggle').checked = state.shading;
  $('legend-title').textContent = density ? 'Estimated records per km²' : `Incidents per ${{ 1: 'province', 2: 'district', 3: 'DS division', 4: 'GN division' }[state.level]}`;
  $('legend-scale').hidden = density || !state.shading || state.outside;
  $('point-key').hidden = state.display !== 'points';
  $('density-note').hidden = !density;
  $('density-scale').hidden = !density;
  $('density-readout').hidden = !density;
  if (density && spatialMap.densityData) {
    const meta = spatialMap.densityData.metadata;
    $('density-ramp').style.background = `linear-gradient(to right in srgb, ${countPalettes[state.palette].colours.slice(1).join(', ')})`;
    $('density-ticks').replaceChildren(...[0, 1, 2, 3, 4].map(index => element('span', (meta.nationalScaleMaximum * index / 4).toFixed(meta.nationalScaleMaximum < .1 ? 4 : 3))));
    $('density-note').textContent = `Gaussian KDE · ${(meta.bandwidthMetres / 1000).toFixed(1)} km bandwidth · ${meta.gridCellMetres} m grid. National surface, clipped to this area.`;
    $('density-location').textContent = 'At cursor';
    $('density-value').textContent = 'Move over the map';
  }
  $('map-palette').value = state.palette;
  $('legend-scale').replaceChildren(...binsFor(state.level, state.palette).map(bin => {
    const item = element('div', undefined, 'legend-bin'), swatch = element('i');
    swatch.style.backgroundColor = bin.colour; item.append(swatch, element('span', bin.label)); return item;
  }));
  for (const mode of ['counts', 'points', 'density']) $('display-' + mode).setAttribute('aria-pressed', String(state.display === mode));
}

async function render({ fit = false, overview = false } = {}) {
  if (!data) return;
  const token = ++renderId;
  visiblePoints = incidents.filter(point => matchesSelection(point, state));
  $('load-title').textContent = 'Loading GN boundaries';
  $('load-description').textContent = 'Preparing division detail.';
  $('retry-load').hidden = true;
  try {
    if (state.display === 'density' && !spatialMap.densityData) {
      $('load-title').textContent = 'Loading density estimate';
      $('load-description').textContent = 'Preparing the metric Gaussian KDE surface.';
      $('load-state').hidden = false;
      await spatialMap.ensureDensity();
    }
    if (state.s && !cache.has(state.s)) {
      $('load-state').hidden = false;
      await gnData(state.s);
    }
    if (token !== renderId) return;
    const geometry = state.level === 4 ? cache.get(state.s) : geometries[state.level];
    visibleAreas = [...lookup.values()].filter(a => a.level === state.level && areaMatches(a));
    const ids = new Set(visibleAreas.map(a => a.id));
    const visibleGeometry = { type: 'FeatureCollection', features: geometry.features.filter(f => ids.has(f.properties.id)) };
    currentCounts = countBy(visiblePoints, levelKeys[state.level]);
    updateSelectors(); refreshSummary(); refreshRanking(); refreshLegend(); renderTable();
    spatialMap.draw({ geometry: visibleGeometry, lookup, counts: currentCounts, level: state.level, points: visiblePoints, shading: state.shading, mode: state.display, scopeFeature: featureLookup.get(scope()?.id), palette: state.palette });
    updateHighlights();
    $('load-state').hidden = true;
    if (fit) fitExtent({ automatic: true, overview });
    announce(`${scopeName()}: ${number(visiblePoints.length)} recorded incidents.`);
  } catch (error) {
    if (token !== renderId) return;
    showError(state.display === 'density' ? 'Density data could not be loaded' : 'Boundary data could not be loaded', 'Check your connection and retry. Your selection has been preserved.');
    console.error(error);
  }
}

function fitExtent({ automatic = false, overview = false } = {}) {
  if (!spatialMap || !data) return;
  if (overview) { spatialMap.fit(data.bounds); return; }
  const highlighted = highlightedBounds();
  if (highlighted) {
    if (automatic) spatialMap.focus(highlighted);
    else spatialMap.fit(highlighted, { context: .15 });
  }
  else if (state.outside) {
    const bounds = [Math.min(...visiblePoints.map(p => p.x)), Math.min(...visiblePoints.map(p => p.y)), Math.max(...visiblePoints.map(p => p.x)), Math.max(...visiblePoints.map(p => p.y))];
    if (automatic) spatialMap.focus(bounds); else spatialMap.fit(bounds);
  } else if (scope()) {
    if (automatic) spatialMap.focus(scope().bbox); else spatialMap.fit(scope().bbox, { context: .15 });
  } else if (!automatic) spatialMap.fit(data.bounds);
}

async function selectArea(area, { drill = false } = {}) {
  state.p = area.province; state.d = area.level >= 2 ? area.district : ''; state.s = area.level >= 3 ? area.ds : ''; state.g = area.level === 4 ? area.id : ''; state.outside = false;
  state.level = drill ? Math.min(area.level + 1, 4) : Math.max(state.level, area.level);
  if (state.level === 4 && !state.s) state.level = 3;
  state.page = 0; clearSelections(); state.tableQuery = ''; $('table-search').value = '';
  closeSearch();
  await render({ fit: true });
}

function reset() {
  if (!data) return;
  Object.assign(state, { p: '', d: '', s: '', g: '', outside: false, level: 3, page: 0, tableQuery: '' });
  clearSelections(); $('table-search').value = ''; $('area-search').value = ''; closeSearch();
  render({ fit: true, overview: true });
}

function areaRows() {
  const q = state.view === 'areas' ? state.tableQuery.trim().toLocaleLowerCase() : '';
  return visibleAreas.filter(a => !q || `${a.name} ${lookup.get(a.parent)?.name || ''}`.toLocaleLowerCase().includes(q)).map(a => ({ ...a, scopedCount: currentCounts.get(a.id) || 0 })).sort((a, b) => state.sort === 'name' ? a.name.localeCompare(b.name) : b.scopedCount - a.scopedCount || a.name.localeCompare(b.name));
}

function recordRows() {
  const q = state.view === 'records' ? state.tableQuery.trim().toLocaleLowerCase() : '';
  return visiblePoints.filter(p => !q || `${p.id} ${lookup.get(p.p)?.name || ''} ${lookup.get(p.d)?.name || ''} ${lookup.get(p.s)?.name || ''} ${p.n || ''} ${p.g || ''}`.toLocaleLowerCase().includes(q)).sort((a, b) => state.sort === 'name' ? (lookup.get(a.s)?.name || '').localeCompare(lookup.get(b.s)?.name || '') || a.id - b.id : a.id - b.id);
}

function tableCell(row, content, className) {
  const td = element('td', undefined, className);
  if (content instanceof Node) td.append(content); else td.textContent = content;
  row.append(td); return td;
}

function renderTable() {
  const records = state.view === 'records';
  const rows = records ? recordRows() : areaRows();
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
  state.page = Math.max(0, Math.min(state.page, pageCount - 1));
  $('table-title').textContent = records ? 'Incident records' : pluralLabels[state.level];
  $('table-description').textContent = records ? 'Click a record to view its location and details.' : 'Click a name to preview. Tick areas to compare.';
  $('compare-button').hidden = records || state.comparison.size < 2;
  $('compare-button').disabled = state.comparison.size < 2;
  $('compare-button').textContent = `Compare (${state.comparison.size})`;
  $('table-sort').options[0].textContent = records ? 'Record ID' : 'Most incidents';
  $('table-sort').options[1].textContent = records ? 'DS division A–Z' : 'Name A–Z';
  const headers = records ? ['Select', 'Record', 'Location'] : ['Select', levelLabels[state.level], 'Incidents', 'Share'];
  const tr = element('tr');
  headers.forEach((name, index) => { const th = element('th', name, !records && index >= 2 ? 'number' : ''); th.scope = 'col'; tr.append(th); });
  $('table-head').replaceChildren(tr); $('table-body').replaceChildren();
  const maximum = Math.max(1, ...rows.map(a => a.scopedCount || 0));
  for (const item of rows.slice(state.page * perPage, (state.page + 1) * perPage)) {
    const row = element('tr');
    if (records) {
      row.classList.toggle('is-highlighted', state.recordSelection.has(item.id));
      row.classList.toggle('is-focused', state.focusedRecord === item.id);
      const check = element('input'); check.type = 'checkbox'; check.id = `record-select-${item.id}`; check.checked = state.recordSelection.has(item.id); check.setAttribute('aria-label', `Select record ${item.id}`);
      check.addEventListener('change', () => { if (check.checked) state.recordSelection.add(item.id); else state.recordSelection.delete(item.id); state.focusedRecord = null; state.focusedArea = ''; state.comparison.clear(); renderTable(); updateHighlights({ fit: false }); $(check.id)?.focus(); });
      const checkLabel = element('label', undefined, 'compare-check'); checkLabel.append(check); tableCell(row, checkLabel);
      const button = element('button', String(item.id), 'area-link');
      button.setAttribute('aria-label', `Show record ${item.id} on map`);
      button.setAttribute('aria-pressed', String(state.focusedRecord === item.id));
      button.addEventListener('click', () => focusRecord(item));
      tableCell(row, button);
      const location = element('button', undefined, 'area-link stacked-label');
      location.append(element('span', item.n || 'Unassigned'), element('span', item.s ? `${lookup.get(item.s)?.name} / ${lookup.get(item.d)?.name}` : 'Outside supplied boundaries', 'parent-name'));
      location.setAttribute('aria-label', `Show location of record ${item.id}`); location.addEventListener('click', () => focusRecord(item)); tableCell(row, location);
    } else {
      row.classList.toggle('is-highlighted', state.comparison.has(item.id));
      row.classList.toggle('is-focused', state.focusedArea === item.id);
      const check = element('input'); check.type = 'checkbox'; check.id = `compare-${item.id}`; check.checked = state.comparison.has(item.id); check.setAttribute('aria-label', `Compare ${item.name}`);
      check.addEventListener('change', () => { if (check.checked) state.comparison.add(item.id); else state.comparison.delete(item.id); state.focusedArea = ''; state.focusedRecord = null; state.recordSelection.clear(); renderTable(); updateHighlights({ fit: false }); $(check.id)?.focus(); });
      const checkLabel = element('label', undefined, 'compare-check'); checkLabel.append(check); tableCell(row, checkLabel);
      const button = element('button', undefined, 'area-link stacked-label');
      button.append(element('span', item.name));
      if (item.parent) button.append(element('span', lookup.get(item.parent)?.name || '', 'parent-name'));
      button.setAttribute('aria-label', `Preview ${item.name} on map`); button.setAttribute('aria-pressed', String(state.focusedArea === item.id)); button.addEventListener('click', () => focusArea(item));
      tableCell(row, button);
      const bar = element('span', undefined, 'count-bar'), track = element('i'), fill = element('b');
      fill.style.setProperty('--width', `${item.scopedCount / maximum * 100}%`); track.setAttribute('aria-hidden', 'true'); track.append(fill); bar.append(track, element('span', number(item.scopedCount)));
      tableCell(row, bar, 'number'); tableCell(row, visiblePoints.length ? percent(item.scopedCount / visiblePoints.length * 100) : '0.0%', 'number');
    }
    $('table-body').append(row);
  }
  $('data-table').hidden = !rows.length; $('table-empty').hidden = !!rows.length;
  $('table-total').textContent = `${number(rows.length)} ${records ? rows.length === 1 ? 'record' : 'records' : rows.length === 1 ? 'area' : 'areas'}`;
  $('page-status').textContent = `${state.page + 1} / ${pageCount}`;
  $('page-previous').disabled = state.page === 0; $('page-next').disabled = state.page >= pageCount - 1;
}

function changeView(view) {
  if (!data || !spatialMap) return;
  if (view !== 'map') state.panel = '';
  $('map-options').open = false;
  state.view = view; state.page = 0; state.tableQuery = ''; $('table-search').value = '';
  document.querySelectorAll('[data-view]').forEach(button => { const active = button.dataset.view === view; button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1; });
  $('map-view').hidden = false; $('table-view').hidden = view === 'map';
  $('table-content').setAttribute('aria-labelledby', view === 'records' ? 'tab-records' : 'tab-areas');
  $('table-view').setAttribute('aria-label', view === 'records' ? 'Incident records table' : 'Area table');
  if (view === 'areas') { state.recordSelection.clear(); state.focusedRecord = null; }
  if (view === 'records') { state.comparison.clear(); state.focusedArea = ''; }
  renderTable(); updateHighlights(); updateLayout();
}

function closeSearch() { $('search-results').hidden = true; $('area-search').setAttribute('aria-expanded', 'false'); }
function searchAreas() {
  const query = $('area-search').value.trim().toLocaleLowerCase();
  if (!query) { closeSearch(); return; }
  const matches = [...lookup.values()].filter(a => a.name.toLocaleLowerCase().includes(query) && (a.level < 4 || a.ds === state.s)).sort((a, b) => Number(b.name.toLocaleLowerCase().startsWith(query)) - Number(a.name.toLocaleLowerCase().startsWith(query)) || a.level - b.level || a.name.localeCompare(b.name)).slice(0, 8);
  $('search-results').replaceChildren();
  for (const area of matches) {
    const button = element('button'); button.append(element('strong', area.name), element('span', `${levelLabels[area.level]}${area.level > 1 ? ` · ${lookup.get(area.parent)?.name || ''}` : ''}`));
    button.addEventListener('click', () => { $('area-search').value = ''; selectArea(area); $('scope-name').scrollIntoView({ block: 'nearest' }); }); $('search-results').append(button);
  }
  if (!matches.length) $('search-results').append(element('p', 'No matching area. Try another name.'));
  $('search-results').hidden = false; $('area-search').setAttribute('aria-expanded', 'true');
}

function exportCsv(type) {
  if (!data) return;
  let rows;
  if (type === 'records') {
    const selectedRecords = state.view === 'records' ? recordRows() : visiblePoints;
    rows = [['record_id', 'latitude_wgs84', 'longitude_wgs84', 'province', 'district', 'ds_division', 'gn_division_code', 'gn_division', 'boundary_assignment'], ...selectedRecords.map(p => [p.id, p.y, p.x, lookup.get(p.p)?.name || '', lookup.get(p.d)?.name || '', lookup.get(p.s)?.name || '', p.g || '', p.n || '', p.s ? 'Assigned' : 'Outside supplied boundaries'])];
  } else {
    rows = [['area_code', 'area_name', 'boundary_type', 'parent_area', 'recorded_incidents', 'selection_share_percent', 'dataset_share_percent'], ...areaRows().map(a => [a.id, a.name, levelLabels[a.level], lookup.get(a.parent)?.name || 'Sri Lanka', a.scopedCount, visiblePoints.length ? (a.scopedCount / visiblePoints.length * 100).toFixed(3) : '0', (a.scopedCount / data.total * 100).toFixed(3)])];
  }
  const blob = new Blob([csv(rows)], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob);
  const anchor = element('a'); anchor.href = url; anchor.download = `hec-${type}-${scopeName().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`; document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('export-menu').open = false; announce(`Exported ${rows.length - 1} ${type === 'records' ? 'incident records' : 'area summaries'}.`);
}

function showError(title, description) {
  $('load-title').textContent = title; $('load-description').textContent = description; $('load-state').hidden = false; $('retry-load').hidden = false;
}

function bindControls() {
  $('map-reset').addEventListener('click', reset);
  $('filters-toggle').addEventListener('click', () => togglePanel('filters'));
  $('close-filters').addEventListener('click', closePanel);
  $('view-toggle').addEventListener('click', () => { changeView(state.view === 'map' ? 'areas' : 'map'); if (state.view !== 'map') $('tab-areas').focus(); });
  $('close-table').addEventListener('click', () => { changeView('map'); $('view-toggle').focus(); });
  $('clear-highlights').addEventListener('click', () => { clearSelections(); spatialMap.map.closePopup(); renderTable(); updateHighlights({ fit: false }); });
  $('inspect-area').addEventListener('click', () => { const area = lookup.get([...highlightedAreas()][0]); if (area) selectArea(area, { drill: true }); });
  for (const [id, key] of [['province-select', 'p'], ['district-select', 'd'], ['ds-select', 's'], ['gn-select', 'g']]) {
    $(id).addEventListener('change', event => {
      const value = event.target.value;
      if (value) { selectArea(lookup.get(value)); return; }
      const order = ['p', 'd', 's', 'g']; const index = order.indexOf(key);
      order.slice(index).forEach(k => state[k] = ''); state.outside = false; if (state.level === 4 && !state.s) state.level = 3; state.page = 0; clearSelections(); render({ fit: true });
    });
  }
  $('boundary-level').addEventListener('change', event => {
    state.level = Number(event.target.value);
    if (state.level < 4) state.g = '';
    if (state.level < 3) state.s = '';
    if (state.level < 2) state.d = '';
    state.page = 0; clearSelections(); render({ fit: true });
  });
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => changeView(button.dataset.view)));
  document.querySelector('.view-tabs').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault(); const tabs = [...document.querySelectorAll('[data-view]')]; const index = tabs.indexOf(document.activeElement);
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[target].click(); tabs[target].focus();
  });
  $('all-areas').addEventListener('click', () => { state.level = state.s ? 4 : 3; render(); changeView('areas'); });
  $('area-search').addEventListener('input', searchAreas);
  $('area-search').addEventListener('keydown', event => { if (event.key === 'Escape') closeSearch(); if (event.key === 'ArrowDown') { event.preventDefault(); $('search-results').querySelector('button')?.focus(); } if (event.key === 'Enter') { event.preventDefault(); $('search-results').querySelector('button')?.click(); } });
  $('search-results').addEventListener('keydown', event => { const buttons = [...$('search-results').querySelectorAll('button')]; const i = buttons.indexOf(document.activeElement); if (event.key === 'ArrowDown') { event.preventDefault(); buttons[(i + 1) % buttons.length]?.focus(); } if (event.key === 'ArrowUp') { event.preventDefault(); if (i === 0) $('area-search').focus(); else buttons[i - 1]?.focus(); } if (event.key === 'Escape') { closeSearch(); $('area-search').focus(); } });
  document.addEventListener('click', event => { if (!event.target.closest('.search-field')) closeSearch(); if (!event.target.closest('.export-menu')) $('export-menu').open = false; if (!event.target.closest('.map-options')) $('map-options').open = false; });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { $('export-menu').open = false; if ($('map-options').open) { $('map-options').open = false; $('map-options').querySelector('summary').focus(); } else if ($('search-results').hidden && !document.querySelector('dialog[open]') && state.panel) closePanel(); closeSearch(); } });
  for (const mode of ['counts', 'points', 'density']) $('display-' + mode).addEventListener('click', () => { state.display = mode; if (mode === 'counts') state.shading = true; render(); });
  $('shading-toggle').addEventListener('change', event => { state.shading = event.target.checked; render(); });
  $('basemap-toggle').addEventListener('change', event => spatialMap.setBasemap(event.target.checked));
  $('map-palette').addEventListener('change', event => { state.palette = event.target.value; try { localStorage.setItem('hec-map-palette-v2', state.palette); } catch { /* Keep the selected palette for this visit. */ } render(); });
  $('zoom-in').addEventListener('click', () => spatialMap?.map.zoomIn()); $('zoom-out').addEventListener('click', () => spatialMap?.map.zoomOut()); $('fit-extent').addEventListener('click', () => fitExtent());
  $('method-button').addEventListener('click', async () => {
    $('method-dialog').showModal();
    try {
      const meta = spatialMap?.densityData?.metadata || await json('./data/density/metadata.json');
      $('density-method-summary').textContent = `Selected bandwidth: ${(meta.bandwidthMetres / 1000).toFixed(2)} km. Analysis grid: ${meta.gridCellMetres} m. Unit: estimated records/km². The colour scale stays fixed across zoom levels and geographic selections.`;
    } catch { $('density-method-summary').textContent = 'Density model details could not be loaded. Check the connection and retry.'; }
  }); $('close-method').addEventListener('click', () => $('method-dialog').close());
  $('close-compare').addEventListener('click', () => $('compare-dialog').close());
  $('compare-button').addEventListener('click', () => {
    $('comparison-body').replaceChildren();
    [...state.comparison].map(id => lookup.get(id)).sort((a, b) => b.count - a.count).forEach(a => { const row = element('tr'); tableCell(row, a.name); tableCell(row, number(a.count)); tableCell(row, percent(a.count / data.total * 100)); $('comparison-body').append(row); });
    $('compare-dialog').showModal();
  });
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  $('table-search').addEventListener('input', event => { state.tableQuery = event.target.value; state.page = 0; renderTable(); });
  $('table-sort').addEventListener('change', event => { state.sort = event.target.value; state.page = 0; renderTable(); });
  $('page-previous').addEventListener('click', () => { state.page--; renderTable(); $('table-scroll').scrollTop = 0; }); $('page-next').addEventListener('click', () => { state.page++; renderTable(); $('table-scroll').scrollTop = 0; });
  $('export-records').addEventListener('click', () => exportCsv('records')); $('export-areas').addEventListener('click', () => exportCsv('areas'));
  $('export-density').addEventListener('click', () => { $('export-menu').open = false; });
  $('outside-button').addEventListener('click', () => { if (!data) return; if (state.outside) { reset(); return; } Object.assign(state, { p: '', d: '', s: '', g: '', outside: true, level: 3, page: 0, tableQuery: '', display: 'points' }); clearSelections(); $('table-search').value = ''; render({ fit: true }); });
  $('retry-load').addEventListener('click', () => data ? render({ fit: true }) : boot());
  window.addEventListener('resize', updateLayout);
}

async function boot() {
  $('load-state').hidden = false; $('retry-load').hidden = true;
  $('load-title').textContent = 'Loading spatial data'; $('load-description').textContent = 'Preparing boundaries and incident records.';
  try {
    const [index, pointData, provinces, districts, divisions, country] = await Promise.all([json('./data/index.json'), json('./data/incidents.json'), json('./data/admin1.json'), json('./data/admin2.json'), json('./data/admin3.json'), json('./data/country.json')]);
    if (!window.L) throw new Error('Mapping library unavailable');
    data = index; incidents = pointData; incidentLookup = new Map(incidents.map(point => [point.id, point])); lookup = new Map(data.areas.map(a => [a.id, a])); geometries = { 1: provinces, 2: districts, 3: divisions }; countryGeometry = country;
    featureLookup = new Map([provinces, districts, divisions].flatMap(collection => collection.features.map(feature => [feature.properties.id, feature])));
    spatialMap = new SpatialMap({ country: countryGeometry, onArea: focusArea, onRecord: focusRecord, onDensityHover: (value, latlng) => { $('density-location').textContent = latlng && Number.isFinite(value) ? `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}` : 'At cursor'; $('density-value').textContent = Number.isFinite(value) ? value > 0 && value < .0001 ? '<0.0001 records/km²' : `${value.toFixed(4)} records/km²` : 'Move over the map'; }, onBasemapError: () => { $('map-notice').textContent = 'Background map unavailable. Supplied boundaries and incident records remain available.'; $('map-notice').hidden = false; } });
    updateLayout();
    await render({ fit: true, overview: true });
    const params = new URLSearchParams(location.search); const area = lookup.get(params.get('area')); if (area) await selectArea(area);
  } catch (error) { showError('Spatial data could not be loaded', 'Check your connection, then retry.'); console.error(error); }
}

bindControls();
boot();
