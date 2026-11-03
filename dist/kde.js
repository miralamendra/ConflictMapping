const radius = 6378137;
let pendingSurface;

export async function loadDensitySurface() {
  if (!pendingSurface) {
    pendingSurface = Promise.all([
      fetch('./data/density/metadata.json').then(response => { if (!response.ok) throw new Error('Density metadata could not be loaded'); return response.json(); }),
      fetch('./data/density/surface.f32').then(response => { if (!response.ok) throw new Error('Density grid could not be loaded'); return response.arrayBuffer(); }),
    ]).then(async ([metadata, buffer]) => {
      if (buffer.byteLength !== metadata.grid.width * metadata.grid.height * 4) throw new Error('Density grid has an unexpected size');
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (hash !== metadata.gridFileSha256) throw new Error('Density grid does not match its model metadata');
      return { metadata, values: new Float32Array(buffer) };
    }).catch(error => { pendingSurface = null; throw error; });
  }
  return pendingSurface;
}

export function densityAt(surface, longitude, latitude) {
  const { metadata, values } = surface;
  const { width, height, bounds } = metadata.grid;
  const x = radius * longitude * Math.PI / 180;
  const y = radius * Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360));
  const column = (x - bounds[0]) / (bounds[2] - bounds[0]) * width - .5;
  const row = (bounds[3] - y) / (bounds[3] - bounds[1]) * height - .5;
  if (column < -.5 || row < -.5 || column >= width - .5 || row >= height - .5) return null;
  const left = Math.floor(column), top = Math.floor(row);
  let total = 0, weights = 0;
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const col = left + dx, r = top + dy;
    if (col < 0 || r < 0 || col >= width || r >= height) continue;
    const value = values[r * width + col];
    const weight = (dx ? column - left : 1 - column + left) * (dy ? row - top : 1 - row + top);
    if (Number.isFinite(value)) { total += value * weight; weights += weight; }
  }
  return weights > 0 ? total / weights : null;
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function preparePolygons(geometry) {
  const polygons = [];
  for (const feature of geometry.features) {
    const shape = feature.geometry;
    for (const rings of shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates) {
      const outer = rings[0];
      polygons.push({ rings, bounds: [Math.min(...outer.map(p => p[0])), Math.min(...outer.map(p => p[1])), Math.max(...outer.map(p => p[0])), Math.max(...outer.map(p => p[1]))] });
    }
  }
  return polygons;
}

export function geometryMask(geometry) {
  const polygons = preparePolygons(geometry);
  return latlng => {
    const x = latlng.lng, y = latlng.lat;
    return polygons.some(polygon => {
      const [west, south, east, north] = polygon.bounds;
      return x >= west && x <= east && y >= south && y <= north && inRing(x, y, polygon.rings[0]) && !polygon.rings.slice(1).some(ring => inRing(x, y, ring));
    });
  };
}

export function createDensityLayer(surface, colours, geometry) {
  const { metadata, values } = surface;
  const polygons = preparePolygons(geometry);
  const contains = geometryMask(geometry);
  const image = document.createElement('canvas');
  image.width = metadata.grid.width; image.height = metadata.grid.height;
  const context = image.getContext('2d');
  const pixels = context.createImageData(image.width, image.height);
  const rgb = colours.map(hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16)));
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) continue;
    const location = Math.min(1, Math.max(0, values[i] / metadata.nationalScaleMaximum)) * (rgb.length - 1);
    const lower = Math.min(rgb.length - 2, Math.floor(location)), weight = location - lower;
    for (let channel = 0; channel < 3; channel++) pixels.data[i * 4 + channel] = Math.round(rgb[lower][channel] * (1 - weight) + rgb[lower + 1][channel] * weight);
    pixels.data[i * 4 + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);

  const DensityLayer = L.Layer.extend({
    onAdd(map) {
      this._map = map;
      this.canvas = L.DomUtil.create('canvas', 'kde-surface leaflet-layer leaflet-zoom-hide');
      map.getPane('density').append(this.canvas);
      this.canvas.setAttribute('aria-hidden', 'true');
      map.on('move resize zoomend viewreset', this.scheduleDraw, this);
      this.draw();
    },
    onRemove(map) {
      map.off('move resize zoomend viewreset', this.scheduleDraw, this);
      if (this.frame) cancelAnimationFrame(this.frame);
      this.canvas.remove();
    },
    scheduleDraw() {
      if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = null; this.draw(); });
    },
    draw() {
      const size = this._map.getSize(), dpr = Math.min(devicePixelRatio || 1, 2);
      const origin = this._map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(this.canvas, origin);
      this.canvas.width = Math.round(size.x * dpr); this.canvas.height = Math.round(size.y * dpr);
      this.canvas.style.width = `${size.x}px`; this.canvas.style.height = `${size.y}px`;
      const ctx = this.canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.beginPath();
      for (const polygon of polygons) for (const ring of polygon.rings) {
        ring.forEach(([longitude, latitude], index) => {
          const point = this._map.latLngToLayerPoint([latitude, longitude]).subtract(origin);
          if (index === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
        });
        ctx.closePath();
      }
      ctx.clip('evenodd');
      const [west, south, east, north] = metadata.grid.wgs84Bounds;
      const upper = this._map.latLngToLayerPoint([north, west]).subtract(origin);
      const lower = this._map.latLngToLayerPoint([south, east]).subtract(origin);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, upper.x, upper.y, lower.x - upper.x, lower.y - upper.y);
    },
    valueAt(latlng) {
      return contains(latlng) ? densityAt(surface, latlng.lng, latlng.lat) : null;
    },
  });
  return new DensityLayer();
}
