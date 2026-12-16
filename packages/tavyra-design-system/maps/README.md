# Maps

Map colour roles live in the theme tokens (`color.map.*`): `land`, `water`, `coastline`, `graticule`, `boundaryJurisdiction`, `markerIncident`, `markerVerified`, `route`, `cluster`, `terrainHigh`, `terrainLow`.

Projection contract: `projection.ts` exports `projectEquirectangular(lat, lon, width, height, padding = 20)`. The 3D Living Relay's data-grounded static SVG fallback and the WebGL globe use the same lat/lon data; the static projection uses this function so fallback geometry matches the dataset.

Rules: maps render real supplied records (never fabricated live activity), decorative graticule/cluster layers are `aria-hidden`, and every map surface must ship an accessible textual alternative (dataset table / list) alongside it.
