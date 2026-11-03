# Density method

The density layer estimates the spatial concentration of the supplied HEC point records. It is a Gaussian kernel intensity estimate, not a prediction of conflict risk, a population-adjusted rate or a count per year.

## Calculation

All 1,754 source locations, including the four unmatched records, are transformed into WGS 84 / UTM zone 44N (EPSG:32644). Distances and bandwidth are measured in metres.

At location x, the estimate is:

`intensity(x) = 1,000,000 × Σ exp(-||x - xi||² / (2h²)) / (2πh²)`

Every source record has weight one. Multiplication by 1,000,000 converts records per square metre into records per square kilometre. The estimator operates on the original point locations, without rasterising or binning them first.

The implementation uses scikit-learn's Gaussian KernelDensity estimator with Euclidean distances. [Kernel density estimation documentation](https://scikit-learn.org/stable/modules/density.html#kernel-density).

## Bandwidth

Bandwidth is selected by leave-one-out likelihood cross-validation. Each record is scored using the other 1,753 locations, excluding its self-contribution. A broad log-spaced candidate search is followed by bounded optimisation around the best candidate interval. The workflow stops if the best candidate reaches a search boundary, rather than silently accepting a constrained result.

For the current source data, the selected bandwidth is **7,065.09 m (7.07 km)**. The candidate likelihood curve is retained in `dist/data/density/metadata.json`.

Bandwidth materially affects a KDE; cross-validation is one established selection approach. A selected bandwidth is conditional on the data and estimation objective, not a guarantee of universally optimal smoothing. [Bandwidth-selection discussion](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html).

## Raster and display

The continuous estimator is sampled at cell centres on a **500 m** UTM grid. This is the raster resolution, not a claim about source-position accuracy or a 500 m effective smoothing scale.

`dist/data/density/national-gaussian-kde.tif` preserves the metric CRS, grid spacing, units, bandwidth and source-record count in its tags. Outside the supplied country geometry, cells are NoData.

For the browser, the metric grid is bilinearly resampled into Web Mercator. Estimated intensity values retain their records/km² units; they are not recalculated using distorted Web Mercator pixel areas. The browser samples this field by geographic coordinate and uses a fixed national colour scale. Pan, zoom and canvas pixel size do not enter the estimator.

Geographic filters clip this same national field. Nearby records across DS, district or GN borders continue to contribute; arbitrary administrative boundaries do not become assumed observation-window edges.

## Validation

- Two hundred query locations are checked against an independently computed direct Gaussian sum. Maximum absolute difference is **3.62 × 10⁻¹² records/km²**.
- Fifty additional geographic locations check the reprojected browser field and JavaScript interpolation against direct Gaussian sums. Maximum observed display difference is approximately **1.08 × 10⁻⁴ records/km²** at these test locations. This is a sampled check, not a global error bound.
- Analytical single-point and duplicated-point tests verify physical units and additive record weights. A separate analytical example verifies self-exclusion in the cross-validation likelihood.
- Checks verify the native GeoTIFF CRS, resolution, unit tags, finite/nonnegative land values and model metadata.
- Source-file and browser-field hashes identify the exact input snapshot and prevent mixing a field with mismatched metadata.

Reproduce with:

```powershell
python scripts/prepare_data.py
python scripts/prepare_density.py
python scripts/check-density.py
npm run check
```

## Interpretation limits

The source has no collection period, reporting-effort information, exposure denominator or event-verification attributes. The actual observation window is therefore unknown. No statistical coastline or reporting-window edge correction is assumed; the country outline is only a display mask. Density near boundaries should be interpreted with that limitation.

Green means lower recorded concentration and red higher concentration. Those colours do not establish safety or independently measured danger. A zero area count means no records in this supplied dataset.
