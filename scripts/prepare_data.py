"""Generate browser data; all assignments use the original, unsimplified polygons."""

import json
import hashlib
from pathlib import Path

import geopandas as gpd
import shapely

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT.parent
OUTPUT = PROJECT / "dist" / "data"
OUTPUT.mkdir(parents=True, exist_ok=True)
(OUTPUT / "gn").mkdir(exist_ok=True)


def write_json(path, value):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(path)


def bounds(geometry):
    return [round(float(n), 6) for n in geometry.bounds]


def collection(frame, tolerance):
    display = frame.copy()
    assert shapely.coverage_is_valid(frame.geometry.array), "Source display coverage has mismatched edges"
    display.geometry = shapely.coverage_simplify(frame.geometry.array, tolerance)
    assert display.geometry.is_valid.all(), "Invalid simplified display polygon"
    assert shapely.coverage_is_valid(display.geometry.array), "Simplification broke shared edges"
    # Rounding coordinates independently can collapse narrow rings after validation.
    return json.loads(display.to_json(drop_id=True))


points = gpd.read_file(SOURCE / "HecIncidents.gpkg", fid_as_index=True).to_crs(4326)
assert points.geometry.notna().all()
assert points.geometry.is_valid.all()
layers = {}
assignments = {}
catalog = []
counts_by_level = {}
diagnostics = {}

for level in range(1, 5):
    polygons = gpd.read_file(SOURCE / "lka_admin_boundaries.shp" / f"lka_admin{level}.shp").to_crs(4326)
    assert polygons.geometry.is_valid.all(), f"Invalid input polygon at level {level}"
    code, name = f"adm{level}_pcode", f"adm{level}_name"
    joined = gpd.sjoin(points, polygons[[code, "geometry"]], how="left", predicate="intersects")
    assert not joined.index.duplicated().any(), f"Ambiguous boundary assignments at level {level}"
    assignments[level] = joined[code].where(joined[code].notna(), None).to_dict()
    counts = joined[code].value_counts().to_dict()
    counts_by_level[level] = counts
    diagnostics[str(level)] = {"matched": int(joined[code].notna().sum()), "unassigned": int(joined[code].isna().sum())}
    areas = polygons.to_crs(6933).geometry.area / 1_000_000
    records = []
    for i, row in polygons.iterrows():
        area_name = row[name]
        if not isinstance(area_name, str) or not area_name.strip():
            area_name = f"GN {row[code]}" if level == 4 else row[code]
        records.append({
            "id": row[code], "name": area_name, "level": level,
            "parent": row[f"adm{level-1}_pcode"] if level > 1 else None,
            "province": row["adm1_pcode"],
            "district": row["adm2_pcode"] if level >= 2 else None,
            "ds": row["adm3_pcode"] if level >= 3 else None,
            "count": int(counts.get(row[code], 0)), "area": round(float(areas.loc[i]), 2),
            "bbox": bounds(row.geometry),
        })
    props = gpd.GeoDataFrame(records, geometry=polygons.geometry, crs=4326)
    layers[level] = props
    if level == 1:
        silhouette = gpd.GeoDataFrame([{"id": "LKA"}], geometry=[polygons.geometry.union_all()], crs=4326)
        write_json(OUTPUT / "country.json", collection(silhouette, 0.0003))
    if level < 4:
        catalog.extend(records)
        write_json(OUTPUT / f"admin{level}.json", collection(props[["id", "geometry"]], 0.0006 if level < 3 else 0.0003))
    else:
        for ds_code, group in props.groupby("ds"):
            write_json(OUTPUT / "gn" / f"{ds_code}.json", collection(group, 0.00012))

incident_records = []
gn_names = dict(zip(layers[4]["id"], layers[4]["name"]))
for fid, row in points.iterrows():
    incident_records.append({
        "id": int(fid), "x": round(row.geometry.x, 7), "y": round(row.geometry.y, 7),
        "p": assignments[1][fid], "d": assignments[2][fid],
        "s": assignments[3][fid], "g": assignments[4][fid],
        "n": gn_names.get(assignments[4][fid]),
    })

unassigned = [p["id"] for p in incident_records if p["s"] is None]
assert len(incident_records) == len(points)
for level in range(1, 5):
    assert sum(counts_by_level[level].values()) + diagnostics[str(level)]["unassigned"] == len(points)
write_json(OUTPUT / "incidents.json", incident_records)
write_json(OUTPUT / "index.json", {
    "total": len(points), "assigned": len(points) - len(unassigned),
    "unassigned": len(unassigned), "unassignedIds": unassigned,
    "bounds": [round(float(v), 6) for v in layers[1].total_bounds],
    "areas": catalog, "boundaryCounts": {str(k): len(v) for k, v in layers.items()},
    "source": {"incidents": "HecIncidents.gpkg", "incidentSha256": hashlib.sha256((SOURCE / "HecIncidents.gpkg").read_bytes()).hexdigest(), "boundaries": "lka_admin_boundaries.shp", "inputCrs": "EPSG:5234", "displayCrs": "EPSG:4326"},
    "diagnostics": diagnostics,
})
write_json(PROJECT / "data-validation.json", {
    "total": len(points), "uniqueCoordinates": int(points.geometry.nunique()),
    "assignments": diagnostics, "unassignedIds": unassigned,
    "method": "Point-polygon intersection in EPSG:4326 using full-resolution source boundaries; no nearest-area reassignment.",
    "display": "Coverage-preserving shared-edge simplification without coordinate truncation; counts use original geometry.",
})
print(json.dumps({"points": len(points), "unassigned": unassigned, "boundaries": {k: len(v) for k, v in layers.items()}, "output": str(OUTPUT)}))
