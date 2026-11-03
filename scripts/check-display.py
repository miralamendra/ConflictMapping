"""Validate the serialized geometries actually served by the map."""

import json
from pathlib import Path

import shapely
from shapely.geometry import shape

data = Path(__file__).resolve().parents[1] / "dist" / "data"
files = [data / "country.json", *(data / f"admin{level}.json" for level in range(1, 4)), *sorted((data / "gn").glob("*.json"))]
polygon_count = 0
for path in files:
    features = json.loads(path.read_text(encoding="utf-8"))["features"]
    geometries = [shape(feature["geometry"]) for feature in features]
    assert geometries, f"Empty display collection: {path.name}"
    assert all(not geometry.is_empty and geometry.is_valid for geometry in geometries), f"Invalid serialized polygon: {path.name}"
    assert shapely.coverage_is_valid(geometries), f"Overlapping or mismatched shared edges: {path.name}"
    polygon_count += len(geometries)

print(f"PASS: {len(files)} serialized map collections, {polygon_count:,} polygons; valid geometry and edge-matched, non-overlapping coverage.")
