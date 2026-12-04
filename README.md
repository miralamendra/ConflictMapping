<img src="docs/banner.svg" alt="Conflict Mapping: human–elephant conflict incidents across Sri Lanka" width="100%">

<p align="center">
  <a href="https://conflict-mapping-mu.vercel.app"><b>Open the live map →</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/records-1%2C754-E00000?style=flat-square" alt="1,754 records">
  <img src="https://img.shields.io/badge/areas-14%2C416-F0553E?style=flat-square" alt="14,416 areas">
  <img src="https://img.shields.io/badge/Leaflet-1.9-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet">
  <img src="https://img.shields.io/badge/GeoPandas-data_prep-139C5A?style=flat-square&logo=pandas&logoColor=white" alt="GeoPandas">
  <img src="https://img.shields.io/badge/hosting-Vercel-000?style=flat-square&logo=vercel" alt="Vercel">
</p>

Sri Lanka records hundreds of human–elephant conflict incidents every year, but a list of coordinates doesn't show where the pressure is. Conflict Mapping places each recorded incident in its province, district, DS division and GN division. You can then see which areas carry the most incidents, compare them, and export the numbers.

<p align="center">
  <img src="docs/screenshot.png" alt="Map of Sri Lanka coloured by incidents per DS division, with the ranked area table" width="100%">
</p>

## At a glance

| Records | Assigned to an area | Provinces | Districts | DS divisions | GN divisions |
|:---:|:---:|:---:|:---:|:---:|:---:|
| **1,754** | **1,750** | 9 | 25 | 339 | 14,043 |

## Three ways to read the map

| Counts | Points | Density |
|---|---|---|
| Areas coloured by recorded incidents, green for fewer and red for more. | Every incident as a point, with its administrative names and coordinates. | A continuous surface in **records per km²**, so clusters stand out regardless of boundaries. |

**About the density surface.** It's a Gaussian kernel density estimate. The **7.07 km bandwidth** was chosen by leave-one-out likelihood cross-validation and evaluated on a 500 m grid. The surface stays fixed while you zoom and filter, and you can download it as a GeoTIFF. [Full method →](DENSITY_METHOD.md)

## Features

- **Drill down** from province to GN division. GN boundaries load only when you open a DS division.
- **Compare**: tick two or more areas to see their counts side by side.
- **Search and filter** by area name or record ID.
- **Export** area tables and records as CSV, and the national density surface as GeoTIFF.
- **Accessible**: keyboard navigation throughout, a high-contrast palette option and a phone layout.
- **Fast and private**: a fully static site, with no database, API key or tracking.

## How it works

```mermaid
flowchart LR
    A[(Incident GeoPackage<br/>EPSG:5234)] --> P[prepare_data.py<br/>reproject · point-in-polygon]
    B[(Admin boundaries<br/>4 levels)] --> P
    P --> J[Simplified GeoJSON<br/>per level]
    A --> K[prepare_density.py<br/>Gaussian KDE · LOO-CV]
    K --> T[GeoTIFF + browser field]
    J --> W[Leaflet web map]
    T --> W
    W --> E[[CSV · GeoTIFF exports]]
```

Boundary simplification uses Shapely's coverage simplification, so neighbouring areas still share exact edges. Display simplification never changes which area a record belongs to.

## Run it locally

```bash
npm ci
npm run build
npm run dev          # http://127.0.0.1:4173
```

<details>
<summary><b>Rebuild the data from source</b></summary>

Put `HecIncidents.gpkg` and `lka_admin_boundaries.shp/` in the parent folder, install `requirements.txt`, then:

```bash
python scripts/prepare_data.py
python scripts/prepare_density.py
npm run check
python scripts/check-density.py
```
</details>

---

<sub>Built by <a href="https://github.com/miralamendra">Miral Amendra</a>, Urban Informatics & Planning, University of Moratuwa · Base map © OpenStreetMap contributors</sub>
