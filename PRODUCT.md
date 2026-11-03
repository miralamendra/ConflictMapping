# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS and JavaScript with Leaflet. Chosen for the supplied, read-only spatial dataset and a fully client-side map. Python/GeoPandas generates spatial assignments and display assets.

## Product Purpose

Display supplied human–elephant conflict point records in Sri Lanka over administrative areas. Select an area to inspect its record count, constituent areas and share of the dataset; compare and export summaries.

## Users

The requesting user. Other audiences have not been specified.

## Capabilities and Constraints

Province, district, DS division and GN division data are supplied. A separate Pradeshiya Sabha boundary dataset is absent. DS divisions must never be labeled Pradeshiya Sabha areas. Source incident attributes contain an ID and point geometry, without dates or categories. Counts describe recorded points and cannot establish underlying risk or incidence rates.

Density uses a metric Gaussian KDE with a bandwidth selected from the source locations by leave-one-out likelihood cross-validation. It reports estimated records/km² and remains independent of map zoom. Geographic filters clip the national field; they do not create new observation-window edges. The reporting window and effort are unknown, so the estimate cannot establish reporting-adjusted risk.

## Brand Commitments

Professional, minimal interface; factual terminology. The display name is Conflict Mapping, with Areas and incidents as its descriptor. No slogans, invented affiliations or promotional copy. The user's instruction to build now supplies direction for implementation without an additional concept approval round.

Use a compact floating identity panel instead of a full-width top bar. Title, selected area and count share aligned rows; tool spacing and panel gutters are consistent. The five tools are Table, Filters, Reset, Export and Method, in that order. Table opens on Areas by default at startup and on later opening, retains a Records tab, and directly exposes Counts/Points/Density and Area level. Palette, shading and background remain under Map options. Hover information stays in a fixed corner, with thin outlines above fills and shared display edges kept aligned. Automatic selection uses one consistent, non-cumulative half-step of zoom; panel changes preserve the chosen scale.

The user supplied E00000, FFA97B, FFECCB and 9FED72, requested one blend colour, and explicitly requested green for lower counts and red for higher counts. The palette follows that order, with F0553E blending peach and red.

## Evidence on Hand

`../HecIncidents.gpkg`: 1,754 unique point records in EPSG:5234. `../lka_admin_boundaries.shp`: 9 province, 25 district, 339 DS division and 14,043 GN division polygons in WGS 84. Four points intersect none of the supplied administrative polygons. The source's collection period, completeness and incident definitions are unspecified.

## Product Principles

- Keep all records visible and make unassigned records explicit.
- Calculate counts using original geometry; simplify only display geometry.
- Keep filters, map, summaries and exports consistent.
- Offer tables as an alternative to direct map interaction.
