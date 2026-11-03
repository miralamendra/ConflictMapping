# Verification

## Current interface

The previous stacked-header layout has been replaced. Evidence below refers to the five-tool map-first implementation on 3 November 2026. Current refinement screenshots are in `.impeccable/review/table-hover/`.

- PASS: Five persistent SVG tools provide Table, Filters, Reset, Export and Method in that order. Table is expanded on initial load with Areas selected. The name is Conflict Mapping with Areas and incidents as descriptor. A compact map-local identity replaces the full-width bar; the rail is 60px and the map uses full available height. No display-control or tab bands sit above the map.
- PASS: Desktop identity groups share aligned 22px/16px text rows, with uniform 6px spacing between five 54px rail tools. A 650px map-container breakpoint compacts the identity so it cannot overlap map navigation in a narrow desktop split.
- PASS: Filters opens name search, province/district/DS/GN selection, summary and ranking. North Central shows 510; Polonnaruwa 181; Dimbulagala 39. GN detail loads on demand. The filter indicator remains visible after the panel closes.
- PASS: Table always opens on Areas, including after closing it from Records. Counts, Points, Density and Area level remain visible above either table. The Layers tab is removed. Map options retains all palettes, shading and background controls.
- PASS: Direct Area level changes show nine provinces, 25 districts and 339 DS divisions at national scope. GN is enabled after choosing a DS division. At Dimbulagala, GN boundaries and its table contain 56 areas. Area names preview without silently changing scope; explicit subdivision actions change scope.
- PASS: Checking Aluthoya and Manampitiya outlines both and reports a combined four records. Compare reports two records and 0.1% dataset share each. The native comparison dialog closes correctly. Multiple-area selection has no artificial three-area limit.
- PASS: Reset stays in the rail, clears filters/highlights/search and restores national DS boundaries while retaining the current table and display type. Close controls restore map space and return focus to the initiating rail tool.
- PASS: Records opens the national 1,754-row table. Record 1 opens Kalawana West, its parent areas and source coordinates. In Density it reports 0.0079 records/km². Table selection and record checkboxes remain linked to map highlights.
- PASS: Name/record search, sorting and pagination remain present. Search filters table rows separately from geographic scope. CSV export completes from the new Export tool; the menu also offers area CSV and the national density GeoTIFF.
- PASS: Filtering the national Records table for Kalawana returns ten records. ArrowRight switches Areas to Records. Points and Shade areas change the correct layer; the unmatched view shows exactly IDs 688, 691, 696 and 938, and returns to national scope.
- PASS: The method dialog displays the model's actual bandwidth, grid and units, missing-data limitations and source attribution. Unmatched records remain accessible from the footer and national data.
- PASS: Count fills preserve exact class colours. Scope and preview outlines use the SVG selection pane above polygon fills; selected scope is drawn last. Child geometry, hit targets and hover/preview outline paths are clipped to the active scope. Original source counts are unaffected.
- PASS: Hovering Thamankaduwa shows 22 records in a fixed upper-right box, with zero pointer-following Leaflet tooltips. Hovering the selected shape adds no duplicate outline. Hovering Elahera creates one thin hover outline in the separate pane, with a matching scope clip path.
- PASS: At 390×844 and 320×740, document width/height match the viewport. Mobile map and table occupy separate rows; table scrolling stays inside its panel. The five main tools remain reachable. Narrow tables omit the secondary Share column and retain names/counts.
- PASS: At 320×740 the record popup fits fully inside the map. The duplicate preview card is hidden while a popup is open; mobile legend/navigation overlays temporarily hide and restore on popup closure. Popup details remain unobscured.
- PASS: Automatic area and record focus use one non-cumulative half-step of zoom. Thamankaduwa's rendered outline remained exactly 37px wide after repeat selection, closing Table, selecting Dimbulagala and returning. Panel/tab/viewport changes preserve zoom; visible record popups reposition within the resized map. Native table tabs support arrow keys; panels and dialogs support Escape.
- PASS: Static markup has 99 unique IDs and all static ARIA controls/label references resolve. No orphaned controls from the former navigation remain. No browser errors or warnings were observed in the final interaction flow.

## Spatial and numerical checks

- PASS: `npm run build` prepares the deployable static assets.
- PASS: `npm run check` verifies 1,754 unique IDs, geographic coordinates, every province/district/DS/GN count and parent assignment, labels and CSV escaping. Totals reconcile to 1,750 assigned and four unmatched records.
- PASS: Original full-resolution geometry determines assignments. Display simplification and clipping never participate in counting. The supplied boundaries contain nine provinces, 25 districts, 339 DS and 14,043 GN divisions.
- PASS: `python scripts/check-display.py` validates the actual serialized assets: 343 map collections containing 14,417 polygons have valid geometry and edge-matched, non-overlapping coverage. Display preparation uses coverage-preserving simplification without coordinate truncation; the original DS layer was valid while the former display layer failed coverage validity.
- PASS: Fixed count ranges, every DS class boundary, distinct legend colours and green-low/red-high meaning are checked.
- PASS: Metric Gaussian KDE uses EPSG:32644, all 1,754 points, a 7,065.09 m cross-validated bandwidth and 500 m analysis cells. The national colour scale remains fixed at 0–0.0785 records/km² across zoom/filter changes.
- PASS: Two hundred independent direct Gaussian sums agree with the estimator to a maximum absolute difference of 3.62e-12 records/km². Fifty geographic display samples have a maximum interpolation difference of 1.076e-4 records/km².
- PASS: `python scripts/check-density.py` verifies analytical Gaussian units, additive record weights, self-excluded CV likelihood and native GeoTIFF CRS/resolution/unit tags. Source and display hashes agree.
- PASS: JavaScript syntax checks cover app.js, map.js and kde.js.
- PASS: `node scripts/check-camera.mjs` verifies area-size independence, repeated area/record focus without cumulative zoom, respect for manually chosen baseline and the map zoom limit. Polygon paths use smoothFactor 0 so browser rendering does not independently resimplify shared edges.

## Design checks

The build-phase mechanical detector reports three cramped-padding warnings, a compact-type advisory and documentation-drift advisories for legacy colour/type/radius literals in `design-detection.json`. Existing visual values were preserved; these are supplied to the fresh visual reviewer for judgment against current captures rather than treated as a clean detector result.

The initial six-tool review and the fresh full review of the later floating identity, requested name and exact row alignment both received **ship**, with no material fixes. The latest review inspected all seven updated captures, found no visible craft-floor violation and confirmed desktop alignment, responsive containment and retained capabilities in the supplied evidence. A literal five-block contract and external quality-bar card were unavailable; PRODUCT.md, REDESIGN.md and DESIGN.md supplied the direction. Review covers supplied screenshots and sampled code; it is not a formal accessibility certification.

Delivery-gate coverage:

- R-01–R-05: User-pinned data colours, factual copy, structural responsive behavior, authored functional SVGs and geographic task layout.
- R-06–R-10: Self-hosted Public Sans, no decorative grids/arrows/badges/glass, and readable neutral working surfaces.
- R-11–R-15: Restrained corners and transient native-map depth; no glow, marketing cards or vague main actions.
- R-16–R-20: No promotional claims/testimonials; reconciled source totals, minimal motion and explicit geographic hierarchy.
- R-21–R-25: One light working theme, supplied geographic assets, real controls/links and dark functional text with labeled numeric map alternatives.
- R-26–R-30: Exercised handlers, loading/error/retry/empty states, no unrelated content, semantic data colours and no imitation branding.
- R-31–R-35: Design decisions documented, keyboard/native semantics, code-native implementation, one complete theme and actual browser verification.
- R-36–R-40: No invented risk/completeness/performance claims, user-directed restrained dials, disclosed source unknowns, focus/labels and locally hosted vendor assets.

## Limits

No Pradeshiya Sabha layer, dates, categories, severity, reporting effort or collection period was supplied. Counts and density describe supplied recorded points, not independently verified events or predictive risk. The KDE has no statistical edge correction because the actual observation window is unknown. Optional OpenStreetMap tiles require internet; source boundaries and records remain local. This is functional/numerical and visual verification, not a formal accessibility certification.
