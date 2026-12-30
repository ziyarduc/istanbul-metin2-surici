import {
  ISTANBUL_2000S_ATTRIBUTION,
  ISTANBUL_2000S_GEOJSON,
  ISTANBUL_2000S_LANDMARKS,
  ISTANBUL_2000S_ORIGIN,
  ISTANBUL_2000S_PROPS,
  ISTANBUL_2000S_SCALE,
  ISTANBUL_2000S_SOURCE,
} from './data/istanbul2000sGeoJson';

export type OsmBuildingStyle =
  | 'bazaar'
  | 'house'
  | 'domed'
  | 'wall'
  | 'tower'
  | 'bedesten'
  | 'mosque'
  | 'han'
  | 'gate'
  | 'column'
  | 'firetower';

export type OsmRoadKind = 'cobble' | 'dirt' | 'tram' | 'avenue';

export interface OsmGeoJsonFeature {
  type: 'Feature';
  properties?: {
    id?: string;
    building?: string | boolean;
    highway?: string;
    railway?: string;
    amenity?: string;
    historic?: string;
    barrier?: string;
    shop?: string;
    name?: string;
    height?: number;
    levels?: number;
    'building:levels'?: number;
    style?: OsmBuildingStyle;
    warmPlaster?: boolean;
    width?: number;
    roadKind?: OsmRoadKind;
  };
  geometry:
    | {
        type: 'Polygon';
        coordinates: number[][][];
      }
    | {
        type: 'LineString';
        coordinates: number[][];
      }
    | {
        type: 'Point';
        coordinates: number[];
      };
}

export interface OsmGeoJson {
  type: 'FeatureCollection';
  features: OsmGeoJsonFeature[];
}

export interface OsmBuildingSpec {
  id: string;
  name?: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationY: number;
  style: OsmBuildingStyle;
  warmPlaster?: boolean;
  /** Local projected footprint vertices (CCW/CW open ring, centered in world space). */
  polygon?: Array<{ x: number; z: number }>;
  levels?: number;
}

export interface OsmRoadSpec {
  points: Array<{ x: number; z: number }>;
  width: number;
  kind: OsmRoadKind;
  name?: string;
}

export interface OsmLandmarkSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  kind:
    | 'bazaar'
    | 'mosque'
    | 'column'
    | 'tower'
    | 'tram_stop'
    | 'gate'
    | 'square'
    | 'han'
    | 'fountain'
    | 'signpost';
  rotationY?: number;
  streetLabel?: string;
}

export interface OsmPropAnchor {
  id: string;
  kind:
    | 'simit_cart'
    | 'taxi'
    | 'ptt_booth'
    | 'iett_stop'
    | 'tea_corner'
    | 'street_sign'
    | 'trash_bin'
    | 'tram_car';
  x: number;
  z: number;
  rotationY: number;
  label?: string;
}

export interface OsmMapData {
  buildings: OsmBuildingSpec[];
  roads: OsmRoadSpec[];
  source?: 'osm-overpass' | 'curated-historic';
  attribution?: string;
  originLatLon?: { lat: number; lon: number };
  scaleFactor?: number;
  landmarks?: OsmLandmarkSpec[];
  props?: OsmPropAnchor[];
  tramPath?: Array<{ x: number; z: number }>;
}

export interface ParseOsmOptions {
  /** Uniform scale applied after WGS84 -> meter projection (default 1.0). */
  scale?: number;
  /** Drops buildings whose footprint overlaps sqrt(x^2+z^2) < clearSafeZoneRadius (default 0 for raw OSM compatibility). */
  clearSafeZoneRadius?: number;
  /** Maximum |x| or |z| allowed for projected building centers. */
  worldHalfExtent?: number;
  /** Keeps outer city walls & towers even near the outer world extent. */
  preserveOuterWalls?: boolean;
  /** Drops buildings overlapping the south pier corridor or north Kapalıçarşı gate exit. */
  clearCorridors?: boolean;
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

function isPointInPolygon(px: number, pz: number, poly: Array<{ x: number; z: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonCentroid(poly: Array<{ x: number; z: number }>): { x: number; z: number } {
  let signedArea = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % poly.length];
    const a = p0.x * p1.z - p1.x * p0.z;
    signedArea += a;
    cx += (p0.x + p1.x) * a;
    cz += (p0.z + p1.z) * a;
  }
  if (Math.abs(signedArea) < 1e-5) {
    const sum = poly.reduce((acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }), { x: 0, z: 0 });
    return { x: sum.x / poly.length, z: sum.z / poly.length };
  }
  signedArea *= 0.5;
  return { x: cx / (6 * signedArea), z: cz / (6 * signedArea) };
}

function computeOrientedBox(poly: Array<{ x: number; z: number }>): {
  cx: number;
  cz: number;
  width: number;
  depth: number;
  rotationY: number;
} {
  // Align box axis with the longest polygon edge so angled Ottoman halls get crisp OBBs
  let bestLenSq = -1;
  let bestAngle = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq > bestLenSq) {
      bestLenSq = lenSq;
      bestAngle = Math.atan2(dz, dx);
    }
  }

  const cosA = Math.cos(-bestAngle);
  const sinA = Math.sin(-bestAngle);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (const p of poly) {
    const u = p.x * cosA - p.z * sinA;
    const v = p.x * sinA + p.z * cosA;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const midU = (minU + maxU) * 0.5;
  const midV = (minV + maxV) * 0.5;
  const invCos = Math.cos(bestAngle);
  const invSin = Math.sin(bestAngle);
  const centroid = polygonCentroid(poly);
  const obbCx = midU * invCos - midV * invSin;
  const obbCz = midU * invSin + midV * invCos;

  return {
    cx: Number.isFinite(obbCx) ? obbCx : centroid.x,
    cz: Number.isFinite(obbCz) ? obbCz : centroid.z,
    width: Math.max(2.6, maxU - minU),
    depth: Math.max(2.6, maxV - minV),
    // In Three.js right-handed Y-up, rotating (x, z) by +angle clockwise around +Y is rotationY = -angle
    rotationY: Number.isFinite(bestAngle) ? -bestAngle : 0,
  };
}

function overlapsCircle(
  poly: Array<{ x: number; z: number }>,
  cx: number,
  cz: number,
  radius: number,
): boolean {
  if (radius <= 0) return false;
  const rSq = radius * radius;
  if (isPointInPolygon(cx, cz, poly)) return true;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if ((a.x - cx) ** 2 + (a.z - cz) ** 2 < rSq) return true;
    if (pointToSegmentDistSq(cx, cz, a.x, a.z, b.x, b.z) < rSq) return true;
  }
  return false;
}

function overlapsRect(
  poly: Array<{ x: number; z: number }>,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  let pMinX = Infinity;
  let pMaxX = -Infinity;
  let pMinZ = Infinity;
  let pMaxZ = -Infinity;
  for (const p of poly) {
    if (p.x < pMinX) pMinX = p.x;
    if (p.x > pMaxX) pMaxX = p.x;
    if (p.z < pMinZ) pMinZ = p.z;
    if (p.z > pMaxZ) pMaxZ = p.z;
  }
  if (pMaxX <= minX || pMinX >= maxX || pMaxZ <= minZ || pMinZ >= maxZ) return false;
  // Verify either a vertex is inside or the polygon covers the rectangle center
  for (const p of poly) {
    if (p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ) return true;
  }
  const rcx = (minX + maxX) * 0.5;
  const rcz = (minZ + maxZ) * 0.5;
  if (isPointInPolygon(rcx, rcz, poly)) return true;
  // Check polygon edges against rect center strip sample points
  for (let z = minZ; z <= maxZ; z += 4) {
    if (isPointInPolygon(rcx, z, poly)) return true;
  }
  return false;
}

function resolveBuildingStyle(props: NonNullable<OsmGeoJsonFeature['properties']>, height: number): OsmBuildingStyle {
  if (props.style) return props.style;
  if (props.barrier === 'city_wall') return 'wall';
  if (props.historic === 'tower') return 'tower';
  if (props.historic === 'monument' || props.historic === 'column') return 'column';
  if (props.amenity === 'place_of_worship') return 'mosque';
  if (props.building === 'mosque') return 'mosque';
  if (props.building === 'bazaar' || props.shop === 'mall') return 'bazaar';
  if (height > 8) return 'domed';
  return 'house';
}

/**
 * Converts standard OpenStreetMap GeoJSON (building footprints, highway/tram lines, historic features)
 * into local meter coordinates centered on `originLatLon`.
 */
export function parseOsmGeoJson(
  geojson: OsmGeoJson,
  originLatLon: { lat: number; lon: number } = ISTANBUL_2000S_ORIGIN,
  options: ParseOsmOptions = {},
): OsmMapData {
  const scale = options.scale ?? 1.0;
  const clearSafeZoneRadius = options.clearSafeZoneRadius ?? 0;
  const worldHalfExtent = options.worldHalfExtent ?? Infinity;
  const preserveOuterWalls = options.preserveOuterWalls ?? true;
  const clearCorridors = options.clearCorridors ?? false;

  const metersPerDegLat = 111320 * scale;
  const metersPerDegLon = 111320 * Math.cos((originLatLon.lat * Math.PI) / 180) * scale;
  const project = (lon: number, lat: number) => ({
    x: (lon - originLatLon.lon) * metersPerDegLon,
    z: -(lat - originLatLon.lat) * metersPerDegLat,
  });

  const buildings: OsmBuildingSpec[] = [];
  const roads: OsmRoadSpec[] = [];
  let tramPath: Array<{ x: number; z: number }> | undefined;
  let seq = 1;

  for (const feat of geojson.features) {
    const props = feat.properties ?? {};
    if (
      feat.geometry.type === 'Polygon' &&
      (props.building || props.historic || props.barrier === 'city_wall' || props.amenity === 'place_of_worship')
    ) {
      const rawRing = feat.geometry.coordinates[0];
      if (!rawRing || rawRing.length < 3) continue;
      let pts = rawRing.map(([lon, lat]) => project(lon, lat));
      // Strip duplicate closing vertex if present
      if (pts.length >= 4) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        if (Math.hypot(first.x - last.x, first.z - last.z) < 0.05) {
          pts = pts.slice(0, -1);
        }
      }
      if (pts.length < 3) continue;
      if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.z))) continue;

      const box = computeOrientedBox(pts);
      const levels = props.levels ?? props['building:levels'] ?? 2;
      const height = props.height ?? levels * 3.4;
      const style = resolveBuildingStyle(props, height);
      const isOuterWall = style === 'wall' || style === 'tower';

      // Respect world boundary limits (keep outer city walls if requested)
      if (!isOuterWall || !preserveOuterWalls) {
        if (Math.abs(box.cx) > worldHalfExtent || Math.abs(box.cz) > worldHalfExtent) {
          continue;
        }
      } else if (Math.abs(box.cx) > worldHalfExtent + 8 || Math.abs(box.cz) > worldHalfExtent + 8) {
        continue;
      }

      // Never bury the Suriçi central şadırvan plaza or NPCs
      if (clearSafeZoneRadius > 0 && overlapsCircle(pts, 0, 0, clearSafeZoneRadius)) {
        continue;
      }

      // Ensure main south pier corridor and north Kapalıçarşı gate exit stay walkable
      if (clearCorridors) {
        if (overlapsRect(pts, -6, 6, 20, 84)) continue;
        if (overlapsRect(pts, -6, 6, -46, -20)) continue;
      }

      buildings.push({
        id: props.id ?? `osm_bldg_${seq}`,
        name: props.name,
        x: box.cx,
        z: box.cz,
        width: box.width,
        depth: box.depth,
        height,
        rotationY: box.rotationY,
        style,
        warmPlaster: props.warmPlaster ?? seq % 2 === 0,
        polygon: pts,
        levels,
      });
      seq += 1;
    } else if (feat.geometry.type === 'LineString' && (props.highway || props.railway === 'tram')) {
      const points = feat.geometry.coordinates
        .map(([lon, lat]) => project(lon, lat))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
      if (points.length < 2) continue;

      if (props.railway === 'tram' || props.roadKind === 'tram') {
        roads.push({
          points,
          width: props.width ?? 3.4,
          kind: 'tram',
          name: props.name ?? 'T1 Tramvay Hattı',
        });
        if (!tramPath || points.length > tramPath.length) {
          tramPath = points;
        }
      } else if (props.roadKind) {
        roads.push({
          points,
          width: props.width ?? (props.roadKind === 'avenue' ? 8.6 : props.roadKind === 'cobble' ? 6.2 : 4.2),
          kind: props.roadKind,
          name: props.name,
        });
      } else {
        const isAvenue = props.highway === 'primary' && (props.width ?? 0) >= 8;
        const isMain =
          props.highway === 'primary' || props.highway === 'secondary' || props.highway === 'pedestrian';
        roads.push({
          points,
          width: props.width ?? (isAvenue ? 8.6 : isMain ? 7.0 : 4.2),
          kind: isAvenue ? 'avenue' : isMain ? 'cobble' : 'dirt',
          name: props.name,
        });
      }
    }
  }

  return {
    buildings,
    roads,
    originLatLon,
    scaleFactor: scale,
    tramPath,
  };
}

/**
 * Baked Historic Peninsula / Old 2000s Istanbul (Suriçi) map data.
 * Generated strictly from local WGS84 GeoJSON with zero runtime network requests.
 * Source status: curated geographic reconstruction (live Overpass API unreachable in sandbox).
 */
export const ISTANBUL_2000S_MAP_DATA: OsmMapData = {
  ...parseOsmGeoJson(ISTANBUL_2000S_GEOJSON, ISTANBUL_2000S_ORIGIN, {
    scale: ISTANBUL_2000S_SCALE,
    clearSafeZoneRadius: 24,
    worldHalfExtent: 96,
    preserveOuterWalls: true,
    clearCorridors: true,
  }),
  source: ISTANBUL_2000S_SOURCE,
  attribution: ISTANBUL_2000S_ATTRIBUTION,
  originLatLon: ISTANBUL_2000S_ORIGIN,
  scaleFactor: ISTANBUL_2000S_SCALE,
  landmarks: ISTANBUL_2000S_LANDMARKS,
  props: ISTANBUL_2000S_PROPS,
};

/**
 * Backward-compatible alias used across terrain, architecture, scene, and tests.
 */
export const DEFAULT_SURICI_MAP_DATA: OsmMapData = ISTANBUL_2000S_MAP_DATA;

/**
 * Returns the authentic historic Istanbul district name for local world coordinates (x, z).
 */
export function getDistrictAt(x: number, z: number): string {
  const r = Math.hypot(x, z);
  if (z >= 70) return 'Suriçi İskele / Sahil';
  if (r <= 24) return 'Kapalıçarşı Meydanı';
  if (z >= 29 && z <= 43 && Math.abs(x) <= 84) {
    if (x >= 18 && x <= 54) return 'Çemberlitaş';
    if (x <= -32) return 'Beyazıt Meydanı';
    return 'Divanyolu Caddesi';
  }
  if (z > 43 && z < 70) {
    if (x >= 12) return 'Çemberlitaş';
    if (x <= -16) return 'Beyazıt / Kumkapı';
    return 'Divanyolu / Sahil Yolu';
  }
  if (x >= 38 && z >= -18 && z < 29) return 'Nuruosmaniye';
  if (x <= -38 && z >= -22 && z < 29) return 'Beyazıt';
  if (x <= -36 && z < -22) return 'Beyazıt Kulesi';
  if (x >= 20 && z < -22) return 'Mahmutpaşa';
  if (z < -22 && Math.abs(x) < 20) return 'Mercan / Kapalıçarşı';
  if (x > 24 && z >= -22 && z < 29) return 'Kapalıçarşı (Bedesten)';
  if (x < -24 && z >= -22 && z < 29) return 'Sahaflar Çarşısı';
  return 'Suriçi';
}

export {
  ISTANBUL_2000S_ATTRIBUTION,
  ISTANBUL_2000S_GEOJSON,
  ISTANBUL_2000S_ORIGIN,
  ISTANBUL_2000S_SCALE,
  ISTANBUL_2000S_SOURCE,
};
