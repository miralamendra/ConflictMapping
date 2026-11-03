"""Metric Gaussian KDE with leave-one-out likelihood bandwidth selection."""

import json
import hashlib
import math
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.features import geometry_mask
from rasterio.transform import from_origin
from rasterio.warp import Resampling, calculate_default_transform, reproject
from scipy.optimize import minimize_scalar
from scipy.spatial.distance import cdist
from scipy.special import logsumexp
from shapely.geometry import mapping
from sklearn.neighbors import KernelDensity

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT.parent
OUTPUT = PROJECT / "dist" / "data" / "density"
METRIC_CRS = "EPSG:32644"


def loo_score(squared_distances, bandwidth):
    n = squared_distances.shape[0]
    logs = logsumexp(-squared_distances / (2 * bandwidth**2), axis=1)
    return float(np.mean(logs - math.log(n - 1) - math.log(2 * math.pi * bandwidth**2)))


def select_bandwidth(coordinates):
    distances = cdist(coordinates, coordinates, metric="sqeuclidean")
    np.fill_diagonal(distances, np.inf)
    nearest = np.sqrt(distances.min(axis=1))
    lower = max(100, float(np.quantile(nearest, .1)) / 4)
    upper = max(float(np.std(coordinates, axis=0).max()) * .8, float(np.median(nearest)) * 8)
    candidates = np.geomspace(lower, upper, 36)
    scores = np.array([loo_score(distances, h) for h in candidates])
    best = int(scores.argmax())
    if best in (0, len(candidates) - 1):
        raise ValueError("Bandwidth optimum reaches the search boundary; expand the search before publishing.")
    result = minimize_scalar(lambda log_h: -loo_score(distances, math.exp(log_h)), bounds=(math.log(candidates[best - 1]), math.log(candidates[best + 1])), method="bounded", options={"xatol": 1e-5})
    assert result.success
    return math.exp(result.x), [{"bandwidthMetres": round(float(h), 3), "meanLooLogLikelihood": float(score)} for h, score in zip(candidates, scores)]


def estimate(coordinates, bandwidth, query):
    estimator = KernelDensity(kernel="gaussian", bandwidth=bandwidth, metric="euclidean", algorithm="ball_tree", atol=0, rtol=1e-10).fit(coordinates)
    chunks = []
    for start in range(0, len(query), 16000):
        chunks.append(np.exp(estimator.score_samples(query[start:start + 16000])) * len(coordinates) * 1_000_000)
    return np.concatenate(chunks)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    points = gpd.read_file(SOURCE / "HecIncidents.gpkg").to_crs(METRIC_CRS)
    coordinates = np.column_stack((points.geometry.x, points.geometry.y))
    assert len(coordinates) >= 3 and np.isfinite(coordinates).all()
    bandwidth, curve = select_bandwidth(coordinates)
    print(json.dumps({"stage": "bandwidth", "metres": bandwidth}), flush=True)
    country = gpd.read_file(SOURCE / "lka_admin_boundaries.shp" / "lka_admin1.shp").to_crs(METRIC_CRS).geometry.union_all()
    cell = min(500, max(100, math.floor(bandwidth / 8 / 50) * 50))
    x_min, y_min, x_max, y_max = country.bounds
    x_min = math.floor(x_min / cell) * cell - cell
    y_max = math.ceil(y_max / cell) * cell + cell
    width = math.ceil((x_max - x_min) / cell) + 1
    height = math.ceil((y_max - y_min) / cell) + 1
    transform = from_origin(x_min, y_max, cell, cell)
    xs = x_min + (np.arange(width) + .5) * cell
    ys = y_max - (np.arange(height) + .5) * cell
    xx, yy = np.meshgrid(xs, ys)
    queries = np.column_stack((xx.ravel(), yy.ravel()))
    # Evaluate the continuous estimator at cell centres; points are never binned.
    surface = estimate(coordinates, bandwidth, queries).reshape(height, width)
    mask = geometry_mask([mapping(country)], out_shape=(height, width), transform=transform, invert=True)
    surface[~mask] = np.nan
    assert np.isfinite(surface[mask]).all() and (surface[mask] >= 0).all()

    # An independent direct Gaussian sum checks the tree estimator and unit conversion.
    indices = np.linspace(0, len(queries) - 1, 200, dtype=int)
    reference = np.exp(-cdist(queries[indices], coordinates, "sqeuclidean") / (2 * bandwidth**2)).sum(axis=1) / (2 * math.pi * bandwidth**2) * 1_000_000
    sampled = estimate(coordinates, bandwidth, queries[indices])
    assert np.allclose(sampled, reference, rtol=1e-8, atol=1e-12)
    validation_error = float(np.max(np.abs(sampled - reference)))

    raster_path = OUTPUT / "national-gaussian-kde.tif"
    with rasterio.open(raster_path, "w", driver="GTiff", height=height, width=width, count=1, dtype="float32", crs=METRIC_CRS, transform=transform, nodata=np.nan, compress="deflate", predictor=3) as dst:
        dst.write(surface.astype("float32"), 1)
        dst.set_band_description(1, "Estimated recorded points per square kilometre")
        dst.update_tags(method="Gaussian kernel intensity estimate", bandwidth_metres=bandwidth, bandwidth_selection="leave-one-out likelihood cross-validation", input_records=len(points), units="records/km2", boundary_treatment="No statistical edge correction; source country polygons used only as display mask", interpretation="Spatial concentration of supplied point records; not risk or a temporal event rate")

    metric_bounds = rasterio.transform.array_bounds(height, width, transform)
    merc_transform, merc_width, merc_height = calculate_default_transform(METRIC_CRS, "EPSG:3857", width, height, *metric_bounds, resolution=cell)
    mercator = np.full((merc_height, merc_width), np.nan, dtype="float32")
    reproject(surface.astype("float32"), mercator, src_transform=transform, src_crs=METRIC_CRS, src_nodata=np.nan, dst_transform=merc_transform, dst_crs="EPSG:3857", dst_nodata=np.nan, resampling=Resampling.bilinear)
    merc_bounds = list(rasterio.transform.array_bounds(merc_height, merc_width, merc_transform))
    to_wgs84 = Transformer.from_crs(3857, 4326, always_xy=True)
    west, south = to_wgs84.transform(merc_bounds[0], merc_bounds[1])
    east, north = to_wgs84.transform(merc_bounds[2], merc_bounds[3])
    mercator.astype("<f4").tofile(OUTPUT / "surface.f32")
    peak = float(np.nanmax(mercator))
    inside_indices = np.flatnonzero(points.geometry.within(country).to_numpy())
    reference_indices = inside_indices[np.linspace(0, len(inside_indices) - 1, 50, dtype=int)]
    reference_coordinates = coordinates[reference_indices]
    reference_values = np.exp(-cdist(reference_coordinates, coordinates, "sqeuclidean") / (2 * bandwidth**2)).sum(axis=1) / (2 * math.pi * bandwidth**2) * 1_000_000
    reference_points = points.iloc[reference_indices].to_crs(4326)
    metadata = {
        "method": "Gaussian KDE", "units": "records/km²", "inputCount": len(points),
        "sourceIncidentSha256": hashlib.sha256((SOURCE / "HecIncidents.gpkg").read_bytes()).hexdigest(),
        "gridFileSha256": hashlib.sha256((OUTPUT / "surface.f32").read_bytes()).hexdigest(),
        "analysisCrs": METRIC_CRS, "bandwidthMetres": bandwidth, "gridCellMetres": cell,
        "bandwidthMethod": "Leave-one-out likelihood cross-validation, followed by bounded optimisation around the best log-spaced candidate",
        "grid": {"crs": "EPSG:3857", "width": merc_width, "height": merc_height, "bounds": merc_bounds, "wgs84Bounds": [west, south, east, north], "dtype": "float32-le", "nodata": "NaN"},
        "maximum": peak, "nationalScaleMaximum": float(math.ceil(peak * 10000) / 10000),
        "allRecordsUsed": True, "statisticalEdgeCorrection": False,
        "filterBehaviour": "National estimate clipped to the selected area. Nearby records across administrative boundaries still contribute.",
        "limitations": ["Reporting effort, observation period, exposure and event verification are unknown.", "No statistical boundary correction is applied because the observation window is unknown. The country outline is a display mask, not an assumed reporting boundary.", "Raster values are samples of the continuous estimator; display reprojection uses bilinear interpolation."],
        "validation": {"directSumQueryCount": len(indices), "maximumAbsoluteError": validation_error, "allValuesNonnegative": True, "crossValidationCurve": curve,
            "displayReferenceSamples": [{"longitude": float(point.x), "latitude": float(point.y), "exactDensity": float(value)} for point, value in zip(reference_points.geometry, reference_values)]},
        "references": ["https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html", "https://scikit-learn.org/stable/modules/density.html#kernel-density"]
    }
    (OUTPUT / "metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"stage": "complete", "bandwidthMetres": bandwidth, "cellMetres": cell, "shape": list(mercator.shape), "peakRecordsPerKm2": peak, "maximumOracleError": validation_error}), flush=True)


if __name__ == "__main__":
    main()
