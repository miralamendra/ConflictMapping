import assert from 'node:assert/strict';
import { SpatialMap } from '../dist/map.js';

globalThis.L = {
  latLngBounds: ([southwest, northeast]) => ({
    getCenter: () => ({ lat: (southwest[0] + northeast[0]) / 2, lng: (southwest[1] + northeast[1]) / 2 }),
  }),
};

let zoom = 7;
const movements = [];
const view = Object.create(SpatialMap.prototype);
view.map = {
  stop() {}, invalidateSize() {}, getZoom: () => zoom, getMaxZoom: () => 17,
  setView(center, nextZoom) { movements.push({ center, zoom: nextZoom }); zoom = nextZoom; },
};

view.focus([79, 6, 82, 10]);
view.focus([80.9, 7.9, 80.91, 7.91]);
view.focus([80.9, 7.9, 80.91, 7.91]);
view.focus([80.4, 6.5, 80.4, 6.5]);
assert.deepEqual(movements.map(move => move.zoom), [7.5, 7.5, 7.5, 7.5]);
assert.deepEqual(movements.at(-1).center, { lat: 6.5, lng: 80.4 });
view.selectionBaseZoom = 9.5;
view.focus([80, 7, 81, 8]);
assert.equal(movements.at(-1).zoom, 10);
view.selectionBaseZoom = 17;
view.focus([80, 7, 81, 8]);
assert.equal(movements.at(-1).zoom, 17);
assert.equal(view.programmaticZoom, false);
console.log('PASS: area size, repeated clicks and record selection keep one non-cumulative half-step; manual baseline and map limit respected.');
