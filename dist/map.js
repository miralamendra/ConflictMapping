import { loadDensitySurface, createDensityLayer, densityAt, geometryMask } from './kde.js';

export const countPalettes = {
  custom: { name: 'Green / red', colours: ['#e9f5e2', '#9fed72', '#ffeccb', '#ffa97b', '#f0553e', '#e00000'] },
  muted: { name: 'Muted', colours: ['#edf4e8', '#b7d7a8', '#f3e8c9', '#e8b291', '#cf755f', '#a43332'] },
  contrast: { name: 'High contrast', colours: ['#edf5e8', '#1a9641', '#a6d96a', '#ffffbf', '#fdae61', '#d7191c'] },
};
const limits = {
  1: [0, 25, 100, 200, 400], 2: [0, 10, 30, 75, 150],
  3: [0, 5, 10, 20, 30], 4: [0, 1, 2, 4, 7],
};

export function binsFor(level, palette = 'custom') {
  const edges = limits[level];
  const colours = countPalettes[palette].colours;
  return edges.map((edge, i) => ({ colour: colours[i], label: i === 0 ? '0' : edges[i - 1] + 1 === edge ? String(edge) : `${edges[i - 1] + 1}–${edge}` })).concat({ colour: colours[5], label: `${edges[4] + 1}+` });
}

export function colourFor(count, level, palette = 'custom') {
  const colours = countPalettes[palette].colours;
  const index = limits[level].findIndex(limit => count <= limit);
  return colours[index < 0 ? 5 : index];
}

export class SpatialMap {
  constructor({ country, onArea, onRecord, onDensityHover, onBasemapError }) {
    this.country = country;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ScopedCanvas = L.Canvas.extend({
      _fillStroke(ctx, layer) {
        ctx.save();
        if (this.scopeFeature && layer.options.clipToScope) {
          const origin = this._map.getPixelOrigin();
          const key = `${this._map.getZoom()}:${origin.x}:${origin.y}`;
          if (!this.scopePath || this.scopeKey !== key) {
            this.scopePath = new Path2D(); this.scopeKey = key;
            const shape = this.scopeFeature.geometry;
            const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
            for (const polygon of polygons) for (const ring of polygon) {
              ring.forEach(([longitude, latitude], index) => {
                const point = this._map.latLngToLayerPoint([latitude, longitude]);
                if (index === 0) this.scopePath.moveTo(point.x, point.y); else this.scopePath.lineTo(point.x, point.y);
              });
              this.scopePath.closePath();
            }
          }
          ctx.clip(this.scopePath, 'evenodd');
        }
        L.Canvas.prototype._fillStroke.call(this, ctx, layer);
        ctx.restore();
      },
    });
    this.areaRenderer = new ScopedCanvas();
    this.map = L.map('map', { renderer: this.areaRenderer, preferCanvas: true, zoomControl: false, minZoom: 5, maxZoom: 17, zoomSnap: .25, zoomDelta: .5, attributionControl: true, zoomAnimation: !this.reducedMotion, fadeAnimation: !this.reducedMotion });
    this.map.attributionControl.setPrefix(false);
    this.map.createPane('boundaryContext');
    this.map.getPane('boundaryContext').style.zIndex = 350;
    this.map.createPane('density');
    this.map.getPane('density').style.zIndex = 380;
    this.map.getPane('density').style.pointerEvents = 'none';
    this.map.createPane('hover');
    this.map.getPane('hover').style.zIndex = 610;
    this.map.getPane('hover').style.pointerEvents = 'none';
    this.hoverRenderer = L.svg({ pane: 'hover' });
    this.map.createPane('selection');
    this.map.getPane('selection').style.zIndex = 625;
    this.map.getPane('selection').style.pointerEvents = 'none';
    this.selectionRenderer = L.svg({ pane: 'selection' });
    this.basemap = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, opacity: .18, className: 'basemap-tiles', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(this.map);
    let failedTiles = 0;
    this.basemap.on('tileerror', () => { failedTiles++; if (failedTiles === 3) onBasemapError(); });
    this.context = L.geoJSON(country, { smoothFactor: 0, pane: 'boundaryContext', interactive: false, style: { color: '#a0a89c', weight: .7, fillColor: '#f4f6f1', fillOpacity: .7 } }).addTo(this.map);
    this.onArea = onArea;
    this.onRecord = onRecord;
    this.map.on('mousemove click', event => { if (this.mode === 'density') onDensityHover(this.densityLayer?.valueAt(event.latlng), event.latlng); });
    this.map.on('mouseout', () => { this.clearHover(); if (this.mode === 'density') onDensityHover(null); });
    this.map.on('dragstart zoomstart', () => this.clearHover());
    this.map.on('moveend zoomend viewreset resize', () => this.updateOverlayClip());
    L.control.scale({ position: 'bottomright', imperial: false, maxWidth: 90 }).addTo(this.map);
    this.map.on('zoomend', () => {
      if (!this.programmaticZoom) this.selectionBaseZoom = this.map.getZoom();
      this.points?.eachLayer(marker => marker.setRadius(this.radius()));
    });
  }

  radius() { return this.map.getZoom() < 8 ? 1.8 : this.map.getZoom() < 10 ? 2.7 : 3.8; }

  async ensureDensity() {
    if (!this.densityData) this.densityData = await loadDensitySurface();
    return this.densityData;
  }

  draw({ geometry, lookup, counts, level, points, shading, mode, scopeFeature, palette = 'custom' }) {
    this.clearHover();
    this.geometry = geometry;
    this.scopeFeature = scopeFeature;
    this.scopeMask = scopeFeature ? geometryMask({ type: 'FeatureCollection', features: [scopeFeature] }) : null;
    this.areaRenderer.scopeFeature = scopeFeature;
    this.areaRenderer.scopePath = null;
    this.mode = mode;
    const colours = countPalettes[palette].colours;
    this.map.closePopup();
    this.boundaries?.remove();
    this.points?.remove();
    this.densityLayer?.remove();
    this.points = null;
    this.densityLayer = null;
    this.boundaries = L.geoJSON(geometry, {
      smoothFactor: 0,
      clipToScope: true,
      style: feature => ({ color: '#98a293', weight: .65, fillColor: colourFor(counts.get(feature.properties.id) || 0, level, palette), fillOpacity: mode === 'density' ? 0 : shading ? 1 : .035 }),
      onEachFeature: (feature, layer) => {
        const area = lookup.get(feature.properties.id);
        if (!area) return;
        const originalContains = layer._containsPoint;
        layer._containsPoint = (point, ...rest) => originalContains.call(layer, point, ...rest) && (!this.scopeMask || this.scopeMask(this.map.layerPointToLatLng(point)));
        layer.on('mouseover mousemove', () => this.showHover(area.id, area.name, `${(counts.get(area.id) || 0).toLocaleString()} recorded incidents`, feature));
        layer.on('mouseout', () => this.clearHover(area.id));
        layer.on('click', () => this.onArea(area));
      },
    }).addTo(this.map);
    if (mode === 'density') {
      const clip = scopeFeature ? { type: 'FeatureCollection', features: [scopeFeature] } : this.country;
      this.densityLayer = createDensityLayer(this.densityData, colours.slice(1), clip).addTo(this.map);
    } else if (mode === 'points') {
      this.points = L.layerGroup(points.map(point => L.circleMarker([point.y, point.x], { radius: this.radius(), fillColor: '#233f55', color: '#fff', weight: .5, fillOpacity: .85 }).on('mouseover mousemove', () => this.showHover(`record-${point.id}`, `Record ${point.id}`, point.n || 'Incident location')).on('mouseout', () => this.clearHover(`record-${point.id}`)).on('click', () => this.onRecord(point)))).addTo(this.map);
    }
  }

  clearHover(id) {
    if (id !== undefined && id !== this.hoverId) return;
    this.hoverId = null;
    this.hoverHalo?.remove(); this.hoverOutline?.remove();
    this.hoverHalo = null; this.hoverOutline = null;
    document.getElementById('map-hover').hidden = true;
  }

  showHover(id, name, detail, feature) {
    if (!matchMedia('(any-hover: hover)').matches) return;
    if (id !== this.hoverId) {
      this.clearHover(); this.hoverId = id;
      document.getElementById('hover-name').textContent = name;
      document.getElementById('hover-detail').textContent = detail;
      document.getElementById('map-hover').hidden = false;
      if (feature && id !== this.scopeFeature?.properties.id && !this.selectedAreaIds?.has(id)) {
        const outline = { smoothFactor: 0, pane: 'hover', renderer: this.hoverRenderer, interactive: false, fill: false, lineJoin: 'round' };
        this.hoverHalo = L.geoJSON(feature, { ...outline, style: { color: '#fff', weight: 2.5, opacity: 1 } }).addTo(this.map);
        this.hoverOutline = L.geoJSON(feature, { ...outline, style: { color: '#244e69', weight: 1.2, opacity: 1, className: 'hover-outline' } }).addTo(this.map);
        this.hoverOutline.eachLayer(layer => layer.getElement()?.setAttribute('data-area-id', id));
        this.updateOverlayClip();
      }
    }
    const panel = document.getElementById('map-hover'), frame = this.map.getContainer().getBoundingClientRect();
    const navigation = document.querySelector('.map-navigation').getBoundingClientRect();
    const focus = document.getElementById('map-focus'), bounds = panel.getBoundingClientRect();
    let top = navigation.bottom - frame.top + 12;
    if (!focus.hidden && getComputedStyle(focus).display !== 'none') {
      const selected = focus.getBoundingClientRect();
      if (selected.right > bounds.left) top = Math.max(top, selected.bottom - frame.top + 12);
    }
    panel.style.top = `${Math.max(8, Math.min(top, frame.height - panel.offsetHeight - 12))}px`;
  }

  updateOverlayClip() {
    let path = '';
    if (this.scopeFeature) {
      const shape = this.scopeFeature.geometry;
      const polygons = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
      for (const polygon of polygons) for (const ring of polygon) {
        path += ring.map(([longitude, latitude], index) => {
          const point = this.map.latLngToLayerPoint([latitude, longitude]);
          return `${index ? 'L' : 'M'}${point.x},${point.y}`;
        }).join('') + 'Z';
      }
    }
    const updated = new Set();
    for (const [group, key] of [[this.areaHalo, 'selection'], [this.areaOutline, 'selection'], [this.hoverHalo, 'hover'], [this.hoverOutline, 'hover']]) {
      group?.eachLayer(layer => {
        const element = layer.getElement?.();
        if (!element) return;
        if (!path) { element.removeAttribute('clip-path'); return; }
        const svg = element.ownerSVGElement, id = `hec-scope-clip-${key}`;
        if (!updated.has(svg)) {
          let clip = svg.querySelector(`#${id}`);
          if (!clip) {
            const namespace = 'http://www.w3.org/2000/svg';
            let definitions = svg.querySelector('defs');
            if (!definitions) { definitions = document.createElementNS(namespace, 'defs'); svg.prepend(definitions); }
            clip = document.createElementNS(namespace, 'clipPath'); clip.id = id;
            clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
            const boundary = document.createElementNS(namespace, 'path');
            boundary.setAttribute('clip-rule', 'evenodd'); boundary.setAttribute('fill-rule', 'evenodd');
            clip.append(boundary); definitions.append(clip);
          }
          clip.firstElementChild.setAttribute('d', path); updated.add(svg);
        }
        element.setAttribute('clip-path', `url(#${id})`);
      });
    }
  }

  highlight({ areaIds, recordIds, incidentLookup, featureLookup, scopeFeature }) {
    this.clearHover();
    this.selectedAreaIds = new Set(areaIds);
    this.scopeHalo?.remove();
    this.scopeOutline?.remove();
    this.areaHalo?.remove();
    this.areaOutline?.remove();
    this.recordOutline?.remove();
    const selected = { type: 'FeatureCollection', features: [...areaIds].filter(id => id !== scopeFeature?.properties.id).map(id => featureLookup.get(id)).filter(Boolean) };
    const outline = { smoothFactor: 0, pane: 'selection', renderer: this.selectionRenderer, interactive: false, fill: false, lineJoin: 'round' };
    if (scopeFeature) {
      this.scopeHalo = L.geoJSON(scopeFeature, { ...outline, style: { color: '#fff', weight: 3.5, opacity: 1 } }).addTo(this.map);
      this.scopeOutline = L.geoJSON(scopeFeature, { ...outline, style: { color: '#174760', weight: 1.6, opacity: 1, className: 'scope-outline' } }).addTo(this.map);
      this.scopeOutline.eachLayer(layer => layer.getElement()?.setAttribute('data-area-id', scopeFeature.properties.id));
    }
    this.areaHalo = L.geoJSON(selected, { ...outline, style: { color: '#fff', opacity: 1, weight: 3.5 } }).addTo(this.map);
    this.areaOutline = L.geoJSON(selected, { ...outline, style: { color: '#174760', opacity: 1, weight: 1.6, className: 'area-highlight' } }).addTo(this.map);
    this.areaHalo.bringToFront();
    this.areaOutline.bringToFront();
    this.areaOutline.eachLayer(layer => layer.getElement()?.setAttribute('data-area-id', layer.feature.properties.id));
    this.recordOutline = L.layerGroup();
    for (const id of recordIds) {
      const point = incidentLookup.get(id);
      if (!point) continue;
      L.circleMarker([point.y, point.x], { ...outline, color: '#fff', weight: 3.5, radius: 6 }).addTo(this.recordOutline);
      const marker = L.circleMarker([point.y, point.x], { ...outline, color: '#174760', weight: 1.6, radius: 6, className: 'record-highlight' }).addTo(this.recordOutline);
      marker.once('add', () => marker.getElement()?.setAttribute('data-record-id', id));
    }
    this.recordOutline.addTo(this.map);
    this.scopeHalo?.bringToFront();
    this.scopeOutline?.bringToFront();
    this.updateOverlayClip();
  }

  openRecord(point, lookup) {
    const popup = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = `Record ${point.id}`;
    popup.append(title);
    const dl = document.createElement('dl');
    for (const [label, value] of [['Province', lookup.get(point.p)?.name || 'Unassigned'], ['District', lookup.get(point.d)?.name || 'Unassigned'], ['DS division', lookup.get(point.s)?.name || 'Unassigned'], ['GN division', point.n || lookup.get(point.g)?.name || point.g || 'Unassigned']]) {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; row.append(dt, dd); dl.append(row);
    }
    const coordinates = document.createElement('p');
    coordinates.textContent = `${point.y.toFixed(5)}° N, ${point.x.toFixed(5)}° E`;
    popup.append(dl, coordinates);
    if (this.mode === 'density' && this.densityData) {
      const value = densityAt(this.densityData, point.x, point.y);
      if (value !== null) {
        const density = document.createElement('p'); density.className = 'record-density';
        density.textContent = `Estimated density: ${value.toFixed(4)} records/km²`; popup.append(density);
      }
    }
    const frameHeight = this.map.getSize().y;
    const visible = L.popup({ maxWidth: 290, maxHeight: Math.max(70, frameHeight - 80), autoPan: false }).setLatLng([point.y, point.x]).setContent(popup).openOn(this.map);
    const bounds = visible.getElement().getBoundingClientRect(), frame = this.map.getContainer().getBoundingClientRect();
    const dx = bounds.left < frame.left + 12 ? bounds.left - frame.left - 12 : bounds.right > frame.right - 12 ? bounds.right - frame.right + 12 : 0;
    const dy = bounds.top < frame.top + 12 ? bounds.top - frame.top - 12 : bounds.bottom > frame.bottom - 12 ? bounds.bottom - frame.bottom + 12 : 0;
    if (dx || dy) this.map.panBy([dx, dy], { animate: false });
  }

  focus(bbox) {
    if (!bbox) return;
    this.map.stop(); this.map.invalidateSize();
    const center = L.latLngBounds([[bbox[1], bbox[0]], [bbox[3], bbox[2]]]).getCenter();
    const base = this.selectionBaseZoom ?? this.map.getZoom();
    if (!Number.isFinite(base)) return;
    this.selectionBaseZoom = base;
    const zoom = Math.min(base + .5, this.map.getMaxZoom());
    this.programmaticZoom = true;
    try { this.map.setView(center, zoom, { animate: false }); }
    finally { this.programmaticZoom = false; }
  }

  fit(bbox, { context = 0, maxZoom = 13 } = {}) {
    if (!bbox) return;
    this.map.stop();
    this.map.invalidateSize();
    const legend = document.getElementById('map-legend');
    const focus = document.getElementById('map-focus');
    const identity = document.querySelector('.site-header');
    const identityHeight = getComputedStyle(identity).visibility === 'hidden' ? 0 : identity.getBoundingClientRect().bottom - this.map.getContainer().getBoundingClientRect().top;
    const bottom = Math.min(legend.offsetHeight + 34, this.map.getSize().y * .4);
    const focusBottom = focus.hidden || getComputedStyle(focus).display === 'none' ? 0 : focus.getBoundingClientRect().bottom - this.map.getContainer().getBoundingClientRect().top;
    const top = Math.min(Math.max(24, identityHeight + 20, focusBottom + 20), this.map.getSize().y * .45);
    const bounds = L.latLngBounds([[bbox[1], bbox[0]], [bbox[3], bbox[2]]]).pad(context);
    this.programmaticZoom = true;
    try { this.map.fitBounds(bounds, { paddingTopLeft: [20, top], paddingBottomRight: [60, bottom], maxZoom, animate: false }); }
    finally { this.programmaticZoom = false; }
    this.selectionBaseZoom = this.map.getZoom();
  }

  setBasemap(visible) { if (visible) this.basemap.addTo(this.map); else this.basemap.remove(); }
  resize() { this.map.invalidateSize(); }
}

