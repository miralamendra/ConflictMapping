---
name: "Conflict Mapping"
description: "A map-first working surface for supplied Sri Lankan conflict areas and incident records."
colors:
  ink: "#233236"
  secondary: "#56666A"
  border: "#DCE3E1"
  control: "#9BA9A8"
  surface: "#FFFFFF"
  ground: "#F6F7F4"
  map-ground: "#EDF2EF"
  rail: "#F8FAF9"
  interaction: "#2B4E5B"
  interaction-hover: "#1D3A46"
  point: "#233F55"
  selection: "#244E69"
  selection-outline: "#174760"
  selected-surface: "#EAF0F4"
  tool-selected-surface: "#DFE9EB"
  tool-selected-ink: "#183D4A"
  focus: "#315B98"
  count-zero: "#E9F5E2"
  count-low: "#9FED72"
  count-mid-low: "#FFECCB"
  count-mid: "#FFA97B"
  count-high: "#F0553E"
  count-highest: "#E00000"
  muted-zero: "#EDF4E8"
  muted-low: "#B7D7A8"
  muted-mid-low: "#F3E8C9"
  muted-mid: "#E8B291"
  muted-high: "#CF755F"
  muted-highest: "#A43332"
  contrast-zero: "#EDF5E8"
  contrast-low: "#1A9641"
  contrast-mid-low: "#A6D96A"
  contrast-mid: "#FFFFBF"
  contrast-high: "#FDAE61"
  contrast-highest: "#D7191C"
typography:
  product-title:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "22px"
    letterSpacing: "-0.02em"
  scope-title:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "22px"
    letterSpacing: "-0.02em"
  count:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    letterSpacing: "-0.03em"
    lineHeight: "22px"
  body:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.55
  tool-label:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.2
  button:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 550
  table-tab:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "13px"
  identity-secondary:
    fontFamily: "Public Sans, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
rounded:
  compact: "3px"
  workspace: "4px"
  field: "5px"
  popup: "6px"
  dialog: "8px"
spacing:
  tight: "3px"
  compact: "4px"
  small: "6px"
  control: "8px"
  row: "10px"
  inset: "12px"
  section: "16px"
  dialog: "24px"
components:
  button-primary:
    backgroundColor: "{colors.interaction}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.field}"
    padding: "0 14px"
  button-primary-hover:
    backgroundColor: "{colors.interaction-hover}"
  button-quiet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.field}"
    padding: "0 14px"
  button-text:
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.compact}"
    padding: "0 6px"
  tool:
    typography: "{typography.tool-label}"
    rounded: "{rounded.workspace}"
    padding: "6px 0"
    width: "50px"
  tool-selected:
    backgroundColor: "{colors.tool-selected-surface}"
    textColor: "{colors.tool-selected-ink}"
  table-search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 10px"
  display-selected:
    backgroundColor: "{colors.tool-selected-surface}"
    textColor: "{colors.tool-selected-ink}"
    rounded: "{rounded.compact}"
    padding: "0 8px"
  table-tab:
    typography: "{typography.table-tab}"
    rounded: "2px"
    padding: "0 2px"
  map-legend:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.workspace}"
    padding: "10px 12px"
    width: "376px"
  map-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.workspace}"
    padding: "10px 12px"
    width: "212px"
---

# Design System: Conflict Mapping

## Overview

**Creative North Star: "Map-first working surface"**

The interface is a map-first working surface for the supplied Sri Lankan human–elephant conflict records. The interface uses five SVG tools and retains every existing capability. The Areas table is open on page load. Map display controls and linked tables share one Table panel; geographic hover details stay in a fixed map corner. The implemented name is Conflict Mapping, with the descriptor Areas and incidents. Mode: Operate. ENERGY 1 / RHYTHM 1 / MOTION 1.

The compact interface reserves colour and screen space for geographic evidence. Public Sans keeps the operational labels readable; neutral panels separate tasks without competing with the map. Working panels rely on borders, without decorative shadows or motion. Temporary search results, map details and dialogs retain their existing structural shadows.

**Key Characteristics:**

- Five SVG tools around a persistent map, with Table first and Filters directly below.
- Floating identity, scope and count without a reserved top bar.
- One Table panel, initially open on Areas, with persistent map controls and Areas/Records tabs, plus a separate Filters drawer.
- Compact Public Sans hierarchy and restrained corners.
- Exact numeric legends and green-low/red-high data colours.

## Colors

Neutral working surfaces support a restrained blue interaction colour and the user-approved semantic data palette. The frontmatter records the exact implemented colours; data fills are separate from interface accents.

### Primary

- **Interaction blue:** Primary actions and active interface details.
- **Selection blue:** Linked highlights and filter indicators. Geographic selection outlines use the darker selection-outline token with white casing.
- **Point blue:** Individual supplied record locations.

### Secondary

Counts use the user-approved semantic order: count-zero, count-low, count-mid-low, count-mid, count-high and count-highest. Green denotes lower recorded counts and red higher counts. Muted and High contrast retain that meaning. Exact fills match the numeric legend. Palette changes do not alter ranges, selections or density values. Density interpolates the five nonzero colours of the selected palette.

**The Numeric Legend Rule.** Keep map fills and numeric legend classes identical; colour describes supplied record counts, not underlying risk.

### Neutral

- **Ink and secondary:** Main text and supporting labels.
- **Border and control:** Quiet surface dividers and visible field/control outlines.
- **Surface:** White identity, drawers, tables and map overlays.
- **Ground, map ground and rail:** Inherited field/table ground, geographic working ground and the slightly lighter tool rail.
- **Selected surface and tool selected surface:** Linked table highlights and expanded tool/display states.
- **Focus blue:** The inherited visible keyboard outline.

## Typography

**Body and interface font:** Public Sans, self-hosted, with Arial and sans-serif fallbacks. The variable font supplies the implemented intermediate weights without adding a display face.

Product name: 17px/600; scope name: 14px/600; count: 18px/600; controls and secondary labels: 12px. The compact identity used on phones and maps up to 650px wide uses 16px for the product, 13px for the scope and 15px for the count. This compact product hierarchy follows the user's requested restraint rather than a display-heading scale. Primary lines share a 22px line height; secondary labels use a 16px line height.

Drawer and table headings use 13–14px. Rail captions use 12px/500; table tabs use 13px. The retained explanatory-text role uses a 1.55 line height, with separate line heights for legends, details and methods. Counts, table values and density readouts use tabular numerals. Scope labels truncate within the identity panel; table area names wrap so their full names remain available.

**The Shared Row Rule.** On wide desktop maps, align the product, scope and count groups on a 22px primary row and a 16px secondary row, with a shared 3px gap.

## Layout

The geographic workspace starts at the top of the viewport; no height is reserved for a top bar. A floating white identity panel inside the map view groups Conflict Mapping, Areas and incidents, current area and recorded count. On wide maps it sits 12px from the map's top and left edges, with a 68px minimum height, 12px 18px padding and a maximum width of the map minus 76px. It follows the map column naturally when Filters or Table changes the available map space.

At 650px of map width and below, the identity panel stacks its product and scope/count groups, hides its descriptor and breadcrumb, and uses the compact type sizes. Its width is 360px, still constrained by the map-relative maximum, with 10px 12px padding and a 6px gap. This container-based layout also applies to narrow desktop map columns and preserves clearance for map navigation.

A 60px left rail holds Table, Filters, Reset, Export and Method in that order. The remaining space belongs to the map; there are no permanent filter, tab or display-control bands across the map. The rail starts at a 12px top gutter and uses a uniform 6px gap between desktop tools, including Reset. The rail uses authored 20px SVGs, short 12px captions, 44px minimum target heights, visible focus states and descriptive titles.

Filters opens a 288px left drawer containing name search, the administrative hierarchy, area summary and rankings. Table opens one 380–440px right-hand panel with Areas and Records tabs. The Areas table is open on page load, with the Table tool initially expanded. Opening Table always selects Areas. Persistent controls above either table provide Counts/Points/Density and a visible Area level dropdown for Provinces, Districts, DS divisions and GN divisions; GN divisions become available when a DS division is selected. A Map options disclosure retains all three palettes, the Points-mode shading control and Background map. Areas and Records retain their linked tables and details within the same panel footprint. Filters and Table are mutually exclusive; explicit Close controls and the persistent rail restore map space. Desktop sections use 16px insets; map overlays sit 12px from the map edges. The footer occupies 32px.

At 1050px and below, the desktop Table panel becomes at least 350px wide with a 42% preferred width. At 760px and below, phones use a 52px rail and a floating identity panel 8px from the map's top and left edges, with a width of the map minus 64px. The phone panel retains a 68px minimum height, uses 10px 12px padding and hides its descriptor and breadcrumb. It temporarily hides while a drawer or selected-area/record detail takes focus. The Filters drawer overlays the workspace at up to 304px wide. The Table panel sits below the map, with its map controls above internally scrolling table content. This phone layout reserves at least 220px or 44% of the working height for the map.

At 600px height and below, the rail retains the five accessible SVG controls and omits their captions. The optional Share column is hidden in narrow tables; names and counts remain. At 380px and below, table tools and pagination compact further. All data remain available in methods and exports.

The map container also controls overlays: focus actions stack below 550px of map width, and the legend wraps into two rows below 400px. Panel, tab and viewport changes resize the map and reposition open popups without changing zoom. Explicit Fit padding accounts for the visible identity, selection detail and legend. Geographic hover information is anchored in the upper-right map corner below navigation, with 12px clearance. Its top position also clears visible selection details and remains inside the map frame; it does not follow the pointer. Below 400px of map width, a visible hover box temporarily hides the legend.

Automatic area and record selections pan to the selected bounds' center and apply one +0.5 zoom step from a saved baseline, capped by the map's zoom limit. Repeated selections use the same baseline, so zoom does not accumulate or depend on the selected area's size. Initial loading and Reset fit the national overview. Overview/explicit Fit and manual zoom establish the baseline for later selections; explicit Fit and manual zoom remain available.

## Elevation & Depth

The working frame is flat. Borders distinguish the floating identity panel, rail, drawers, tables and small map overlays; the export menu, legend and map navigation explicitly have no shadow. Depth is reserved for temporary content above the map or another working surface.

### Shadow Vocabulary

- **Search results:** `0 6px 18px #202b2614`, separating name suggestions from the drawer.
- **Record popup:** `0 4px 20px #202b2620`, separating details from filled polygons.
- **Dialog:** `0 16px 70px #14251925`, accompanying native modal focus and a dimmed backdrop.

The selected scope is drawn last in the selection layer (625), above child polygons, with a 1.6px blue stroke and 3.5px white casing. Area hover has a separate lower SVG layer (610), with a 1.2px selection-blue stroke and 2.5px white casing. Matching scope or selected-area hover outlines are omitted, so one feature does not accumulate duplicate strokes. Hover does not restyle the base filled polygons.

Display fills, hit targets and child hover/selection outlines are clipped to the active scope. SVG clipping follows map movement and resizing. Original full-resolution geometry determines counts. Display boundaries are simplified as a coverage to preserve shared edges and serialized without reducing polygon coordinate precision. A dissolved national silhouette avoids background internal borders.

**The Shared Edge Rule.** Keep polygon smoothFactor at 0 so base, hover and selection paths retain their precomputed shared edges.

**The Fixed Hover Rule.** Keep hover details in the upper-right map corner and draw area hover beneath selection without restyling the base fill.

There are no decorative interface transitions. Leaflet retains its native map navigation animation unless reduced motion is requested; the reduced-motion rule disables CSS animation and transitions as well.

**The Consistent Focus Rule.** Pan to the selection center and use one non-cumulative +0.5 zoom step from the saved baseline, independent of selection size.

## Shapes

Controls use restrained 3–4px corners in the workspace. The floating identity and map overlays use 4px corners. Inherited buttons and fields retain 5px corners; record popups use 6px and dialogs 8px. Point symbols, checkbox controls and geographic outlines keep the shapes required by their content. Thin borders and the white geographic selection casing provide separation without adding a new decorative motif.

## Components

### Buttons and fields

Primary actions use interaction blue with white text and a darker hover state. Quiet buttons use white surfaces and control-colour borders. Text actions use underlines, including explicit Close actions. Base buttons use 0 14px padding; compact table and pagination actions use 0 6–8px. Native labeled selects and search inputs retain visible borders and 44px minimum heights. Disabled controls reduce opacity and use the unavailable cursor. Keyboard focus uses a 3px outline with a 3px offset; the rail draws it inward with a -2px offset.

### Navigation

The five-tool rail is the persistent navigation. Table is first and Filters sits directly below it; Table begins expanded. Each SVG describes its actual task and has a caption, accessible name and title; captions disappear only at short viewport heights. Expanded tools have a selected surface. Export uses a native details menu beside the rail. Areas and Records use one tab row with a short underline beneath the selected tab. Opening Table starts on Areas. Arrow keys, Home and End move through the two tabs. Counts, Points and Density remain directly available in the persistent Table controls.

### Working panels and tables

Filters has a sticky heading and explicit Close action. Borders and 16px section padding organise content without card grids. Table keeps its two-tab row, Close action and persistent map controls above the linked table content. Areas and Records keep their heading, labeled search/sort controls and pagination around an internally scrolling table. Comparison checkboxes provide linked highlights; selected rows use the selected surface and focused rows use a stronger blue tint. Narrow tables retain area names and counts.

### Table map controls

The mode selector and Map options disclosure share the first control row; the labeled Area level dropdown occupies a second visible row. Desktop controls use 10px 16px padding and a 10px row gap; phone controls compact to 8px 12px padding and a 6px gap. Map options opens a white bordered disclosure panel below its summary, with 4px corners, 14px padding and a 260px width constrained to the viewport. Escape, clicking outside or changing table tabs closes it; Escape returns focus to the summary. Area level stays outside this disclosure.

### Map legend and details

Area and record mouse hover use a fixed, shadow-free information box with a 212px width, 10px 12px padding and 4px corners. Area hover displays the name and recorded count; record hover displays its ID and supplied location name when available. The box ignores pointer input and live announcements. It clears when hover leaves the feature, the map is dragged or zoomed, or the view redraws, and hides while a record popup is open. Devices without hover retain click, filter and table access.

The legend is a compact map overlay with six classes, wrapping into two rows in narrow maps. Density uses actual records/km² and a fixed national scale. Record popups include source coordinates and, in Density, the estimate at that location. On phones, a popup temporarily replaces the small map overlays to keep details and the close action unobscured. Closing it restores those overlays.

Polygon, ranking and area-name clicks preview an area without silently changing scope. View districts, View DS divisions and View GN divisions explicitly open subdivisions. Checkboxes support multiple linked highlights and comparison. Clear selection preserves geographic filters; Reset clears filters and highlights, returns to national DS boundaries and retains the current display.

### Dialogs and feedback

Dialogs use native protected focus and Escape. Errors preserve selections and provide Retry. Keyboard navigation, labeled native inputs, table alternatives, zero/empty states, missing-data disclosures and source attribution remain part of the working interface.

## Do's and Don'ts

### Do:

- **Do** preserve the five SVG tools, floating identity panel and map-first working space.
- **Do** place Table first and Filters directly below, start with Areas open and keep Counts/Points/Density, Area level and Map options available above both table tabs.
- **Do** anchor hover details below navigation and keep clipped hover outlines thinner than selected outlines.
- **Do** align wide-map identity, scope and count on their shared two-row grid, use the compact identity when map space narrows and keep rail tools uniformly spaced.
- **Do** keep exact data fills, legend classes, selections and exports consistent.
- **Do** use explicit subdivision actions to change geographic scope.
- **Do** retain visible focus, labeled native inputs and linked table alternatives.
- **Do** use borders for working panels and reserve shadows for temporary details.

### Don't:

- **Don't** restore a full-width top bar or stack filter/display-control bands across the map.
- **Don't** reverse the approved green-low/red-high palette or present counts as risk.
- **Don't** let child fills obscure the selected scope outline or let popup overlays obscure record details.
- **Don't** move hover information with the pointer, mutate base polygon strokes on hover or duplicate selected/scope hover outlines.
- **Don't** label DS divisions as Pradeshiya Sabha areas or invent missing incident attributes.
