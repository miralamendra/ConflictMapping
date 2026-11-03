"""Analytical checks for physical units and leave-one-out bandwidth scoring."""

import math
import json
from pathlib import Path

import numpy as np
import rasterio
from scipy.spatial.distance import cdist

from prepare_density import estimate, loo_score

single = estimate(np.array([[0., 0.]]), 1000., np.array([[0., 0.], [1000., 0.]]))
expected = np.array([1., math.exp(-.5)]) / (2 * math.pi)
assert np.allclose(single, expected, rtol=1e-12)
double = estimate(np.array([[0., 0.], [0., 0.]]), 1000., np.array([[0., 0.]]))
assert np.allclose(double, [1 / math.pi], rtol=1e-12)

coordinates = np.array([[0., 0.], [1000., 0.], [0., 1000.]])
distances = cdist(coordinates, coordinates, "sqeuclidean")
np.fill_diagonal(distances, np.inf)
manual = []
for i in range(3):
    contributions = [math.exp(-float(np.sum((coordinates[i] - coordinates[j])**2)) / 2_000_000) / (2 * math.pi * 1_000_000) for j in range(3) if i != j]
    manual.append(math.log(sum(contributions) / 2))
assert math.isclose(loo_score(distances, 1000.), sum(manual) / 3, abs_tol=1e-12)

root = Path(__file__).resolve().parents[1]
metadata = json.loads((root / 'dist/data/density/metadata.json').read_text(encoding='utf-8'))
with rasterio.open(root / 'dist/data/density/national-gaussian-kde.tif') as raster:
    assert raster.crs.to_epsg() == 32644
    assert raster.res == (metadata['gridCellMetres'], metadata['gridCellMetres'])
    assert raster.tags()['units'] == 'records/km2'
    assert int(raster.tags()['input_records']) == metadata['inputCount']
    values = raster.read(1, masked=True)
    assert np.isfinite(values.compressed()).all() and values.min() >= 0
print('PASS: analytical Gaussian units, additive record weights, self-excluded CV likelihood, GeoTIFF projection, resolution and unit tags.')
