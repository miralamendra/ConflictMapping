# Conflict Mapping

A static map application built from the supplied incident GeoPackage and administrative shapefiles. All analysis runs on the prepared local data. No database or API key is required.

## Run locally

```powershell
npm ci
npm run build
npm run dev
```

Open the Local URL printed by the server (normally http://127.0.0.1:4173).

## Update spatial data

Place `HecIncidents.gpkg` and `lka_admin_boundaries.shp/` in the parent folder, preserving the supplied file names. Install the Python packages in `requirements.txt`, then run:

```powershell
python scripts/prepare_data.py
python scripts/check-display.py
python scripts/prepare_density.py
npm run check
node scripts/check-camera.mjs
python scripts/check-density.py
```

The area preparer converts EPSG:5234 incidents to WGS 84 and intersects points with original polygons. It writes client assets into `dist/data/`, with GN boundaries split by DS division for loading on demand. Display polygons are simplified as edge-matched coverages and retain their coordinate precision; serialized collections are checked for valid, non-overlapping geometry. This uses [Shapely coverage simplification](https://shapely.readthedocs.io/en/2.1.2/reference/shapely.coverage_simplify.html). Display preparation never changes assignments or counts. GN codes are used as labels where a source GN name is absent.

The density preparer uses all source points in metric UTM coordinates, selects a Gaussian bandwidth with leave-one-out likelihood cross-validation and evaluates the continuous estimate on a grid. It writes a native GeoTIFF and a resampled browser field. Regenerate both area data and density whenever the source incidents change. Source and field hashes prevent mismatched datasets. Validation requires the original GeoPackage in the parent folder.

## Current data

- 1,754 point records; 1,750 assigned to supplied boundaries; 4 unmatched.
- 9 provinces, 25 districts, 339 DS divisions, 14,043 GN divisions.
- No separate Pradeshiya Sabha boundary dataset. DS areas are explicitly labeled as DS divisions.
- No incident dates, categories, severity or collection period supplied.
- Recorded counts describe this dataset; they do not establish risk or a reporting rate.

## Controls

Five SVG tools control the interface: Table, Filters, Reset, Export and Method. Table is first and opens on Areas at page load. Records is the second tab. Counts, Points, Density and the Area level selector stay visible above either table. Map options retains palette, shading and background settings. Filters opens geographic selection, name search, area summary and rankings. One work panel opens at a time so the map retains useful space. Close or the active tool restores the full map.

A floating identity panel shows Conflict Mapping, Areas and incidents, the selected area and record count. It uses shared text rows and leaves the map at full height. Phone drawers and record details temporarily take precedence over this panel.

Select a geographic scope through Filters or name search. Selection updates counts and all views. GN boundaries load after selecting a DS division. Selecting or clearing a filter preserves the displayed boundary level unless that level requires a more specific scope.

Table opens beside the map on desktop and below it on phones. Clicking a polygon, ranking or area name previews and outlines its location without changing geographic scope or boundary level. View districts, View DS divisions or View GN divisions explicitly opens that area's children. Checking areas highlights their combined extent. Record rows and checkboxes highlight corresponding points while keeping the table visible. Clear selection removes preview highlights and keeps the current geographic filter.

Selection pans to the area or record and uses one non-cumulative half-step of zoom from the overview or manually chosen scale. Area size does not determine automatic zoom. Repeated selection and panel/viewport changes preserve that scale. Reset restores the overview; Fit map to selection and manual zoom remain available for closer inspection.

Reset map stays in the rail in every view. It clears geographic filters, table search and highlights, restores national DS boundaries and fits Sri Lanka. The current table type, display mode and palette remain selected. An indicator on Filters shows when a geographic filter is active.

Counts uses the supplied green (#9FED72), cream (#FFECCB), peach (#FFA97B) and red (#E00000), plus coral (#F0553E) as the intermediate blend. Green represents lower counts and red higher counts. Zero uses pale green. Muted and High contrast options preserve that meaning. Palette changes never alter numeric classes or selections; preferences are stored in the browser when available.

Points adds source locations in blue. Density uses a Gaussian kernel intensity estimate, with a 7.07 km bandwidth selected by leave-one-out likelihood cross-validation and a 500 m analysis grid. Units are estimated records/km². The fixed national field remains the same during zoom and filtering; it is clipped to the selected area, retaining contributions from nearby records across administrative boundaries. The Export menu includes the native national GeoTIFF. See `DENSITY_METHOD.md` for the formula, validation and limitations.

Blue outlines with restrained white casing render above polygon fills and the density layer. The active scope outline is drawn last; child display polygons are clipped to its boundary. A dissolved country silhouette provides context without unrelated internal borders. These display treatments do not affect source-based counts. The compact legend overlays the map and wraps into two rows on narrow panels.

Hover information stays in a fixed upper-right box below the map navigation. It does not follow the pointer. Thin hover outlines use a separate SVG pane above fills and below committed selections. Child outlines are clipped to the current scope, and hovering an already selected area does not duplicate its outline.

Area and record tables include Find in table, labeled sorting, pagination and CSV exports. Select two or more areas in the area table to compare their source counts. The unmatched-record control preserves the four points outside the supplied boundaries.

Table tabs support arrow keys; native controls and table links provide keyboard alternatives to map clicks. Panels and dialogs close with Escape. Record popups include source administrative names and coordinates; Density also reports the estimate at that exact record location. On phones, popups temporarily hide the other small map overlays to keep details readable.

## Hosting and dependencies

`dist/` is a deployable static website. Mapping and fonts are self-hosted. The optional background map requests standard OpenStreetMap raster tiles and requires internet access; the incident and boundary layers do not depend on those tiles. Vendor licenses are in `dist/vendor/`.

Source identity and the static hosting directory are recorded in `.openai/hosting.json`. Sites publication preserves owner-private access.
