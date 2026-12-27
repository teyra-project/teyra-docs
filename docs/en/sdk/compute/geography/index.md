# Coordinates and GeoJSON

A delivery service needs to decide whether an address is inside its service area. The neighborhood has a courtyard with no street access. Latitude and longitude extrema alone would include it.

## Longitude comes first

[`position`](/en/sdk/api/std/geo/#item-position) takes longitude from −180 to 180 and latitude from −90 to 90 degrees. `positionWithAltitude` adds altitude. This example uses a rectangle with a hole and separately simplifies a route.

<<< @/../examples/geo-fence-test.te{te}

- `bounds()` gives the bounding rectangle. It includes the courtyard.
- `pointInGeometry` accounts for the inner ring. It excludes a point in the courtyard and includes a point on its boundary.
- `simplifyLineString` preserves both endpoints and takes a tolerance in degrees.
- `distanceTo` and `haversine` return spherical distances in **meters**, ignoring altitude.

## Choose the input shape

| Source provides | Reader |
| --- | --- |
| Geometry alone | [`parseGeometry`](/en/sdk/api/std/geo/#item-parseGeometry) |
| Geometry with properties | [`parseFeature`](/en/sdk/api/std/geo/#item-parseFeature) |
| A collection of features | [`parseFeatureCollection`](/en/sdk/api/std/geo/#item-parseFeatureCollection) |
| Any of these three | [`parse`](/en/sdk/api/std/geo/#item-parse) |

For external input use the `Bounded` variants with [`GeoJsonLimits`](/en/sdk/api/std/geo/#item-GeoJsonLimits). Bound input text, coordinates and property sizes. Check ring closure when constructing geometry by hand.

The module handles points, lines and polygons including their `Multi` variants. Membership tests are planar. `GeometryCollection` and boxes with longitudes wrapping across the antimeridian are unsupported.
