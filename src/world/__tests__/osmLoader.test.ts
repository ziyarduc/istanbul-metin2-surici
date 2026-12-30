import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SURICI_MAP_DATA,
  ISTANBUL_2000S_GEOJSON,
  ISTANBUL_2000S_MAP_DATA,
  ISTANBUL_2000S_ORIGIN,
  ISTANBUL_2000S_SCALE,
  getDistrictAt,
  parseOsmGeoJson,
  type OsmGeoJson,
} from '../osmLoader';

describe('Old / 2000s Historic Istanbul OSM GeoJSON loader', () => {
  it('exposes backward-compatible alias and honest source metadata', () => {
    expect(DEFAULT_SURICI_MAP_DATA).toBe(ISTANBUL_2000S_MAP_DATA);
    expect(ISTANBUL_2000S_MAP_DATA.source).toBe('curated-historic');
    expect(ISTANBUL_2000S_MAP_DATA.attribution).toBeTruthy();
    expect(ISTANBUL_2000S_MAP_DATA.originLatLon).toEqual(ISTANBUL_2000S_ORIGIN);
    expect(ISTANBUL_2000S_MAP_DATA.scaleFactor).toBe(ISTANBUL_2000S_SCALE);
  });

  it('contains a rich conflict-free building & road dataset with valid polygons and finite coords', () => {
    const { buildings, roads } = ISTANBUL_2000S_MAP_DATA;
    expect(buildings.length).toBeGreaterThanOrEqual(90);
    expect(buildings.length).toBeLessThanOrEqual(140);
    expect(roads.length).toBeGreaterThanOrEqual(10);

    for (const b of buildings) {
      expect(Number.isFinite(b.x)).toBe(true);
      expect(Number.isFinite(b.z)).toBe(true);
      expect(Number.isFinite(b.width)).toBe(true);
      expect(Number.isFinite(b.depth)).toBe(true);
      expect(Number.isFinite(b.height)).toBe(true);
      expect(Number.isFinite(b.rotationY)).toBe(true);
      expect(Math.abs(b.x)).toBeLessThanOrEqual(100);
      expect(Math.abs(b.z)).toBeLessThanOrEqual(100);
      expect(b.polygon).toBeDefined();
      expect(b.polygon!.length).toBeGreaterThanOrEqual(4);
      for (const p of b.polygon!) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.z)).toBe(true);
      }
    }

    for (const r of roads) {
      expect(r.points.length).toBeGreaterThanOrEqual(2);
      expect(r.width).toBeGreaterThan(2);
      for (const p of r.points) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.z)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(100);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(100);
      }
    }
  });

  it('keeps the Suriçi central safe zone, south pier corridor, and north gate exit completely clear', () => {
    for (const b of ISTANBUL_2000S_MAP_DATA.buildings) {
      const poly = b.polygon!;
      for (const p of poly) {
        expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(23.9);
        const inSouthPier = Math.abs(p.x) < 6 && p.z > 20 && p.z < 84;
        const inNorthGate = Math.abs(p.x) < 6 && p.z < -20 && p.z > -46;
        expect(inSouthPier).toBe(false);
        expect(inNorthGate).toBe(false);
      }
    }
  });

  it('includes Divanyolu avenue, T1 tram path, key Istanbul landmarks, and 2000s street props', () => {
    const data = ISTANBUL_2000S_MAP_DATA;
    expect(data.tramPath).toBeDefined();
    expect(data.tramPath!.length).toBeGreaterThanOrEqual(6);
    expect(data.roads.some((r) => r.kind === 'avenue' && r.name?.includes('Divanyolu'))).toBe(true);
    expect(data.roads.some((r) => r.kind === 'tram' && r.name?.includes('T1'))).toBe(true);

    const landmarkNames = (data.landmarks ?? []).map((l) => l.name).join(' | ');
    expect(landmarkNames).toContain('Kapalıçarşı');
    expect(landmarkNames).toContain('Çemberlitaş');
    expect(landmarkNames).toContain('Nuruosmaniye');
    expect(landmarkNames).toContain('Beyazıt');
    expect(landmarkNames).toContain('Yangın Kulesi');

    const buildingStyles = new Set(data.buildings.map((b) => b.style));
    expect(buildingStyles.has('bedesten')).toBe(true);
    expect(buildingStyles.has('mosque')).toBe(true);
    expect(buildingStyles.has('han')).toBe(true);
    expect(buildingStyles.has('bazaar')).toBe(true);
    expect(buildingStyles.has('gate')).toBe(true);
    expect(buildingStyles.has('column')).toBe(true);
    expect(buildingStyles.has('firetower')).toBe(true);
    expect(buildingStyles.has('wall')).toBe(true);
    expect(buildingStyles.has('tower')).toBe(true);

    const propKinds = new Set((data.props ?? []).map((p) => p.kind));
    expect(propKinds.has('simit_cart')).toBe(true);
    expect(propKinds.has('taxi')).toBe(true);
    expect(propKinds.has('ptt_booth')).toBe(true);
    expect(propKinds.has('iett_stop')).toBe(true);
    expect(propKinds.has('tea_corner')).toBe(true);
    expect(propKinds.has('street_sign')).toBe(true);
    expect(propKinds.has('trash_bin')).toBe(true);
    expect(propKinds.has('tram_car')).toBe(true);
  });

  it('applies projection scaling, safe-zone filtering, and tram extraction in parseOsmGeoJson', () => {
    const sample: OsmGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { building: 'yes', name: 'Blocked Center' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [28.96795, 41.01055],
                [28.96805, 41.01055],
                [28.96805, 41.01065],
                [28.96795, 41.01065],
                [28.96795, 41.01055],
              ],
            ],
          },
        },
        {
          type: 'Feature',
          properties: { amenity: 'place_of_worship', name: 'Distant Mosque', levels: 4 },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [28.9700, 41.0105],
                [28.9704, 41.0105],
                [28.9704, 41.0109],
                [28.9700, 41.0109],
                [28.9700, 41.0105],
              ],
            ],
          },
        },
        {
          type: 'Feature',
          properties: { railway: 'tram', name: 'T1 Test' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [28.9660, 41.0090],
              [28.9700, 41.0090],
            ],
          },
        },
      ],
    };

    const parsed = parseOsmGeoJson(sample, ISTANBUL_2000S_ORIGIN, {
      scale: 0.25,
      clearSafeZoneRadius: 24,
      worldHalfExtent: 96,
      clearCorridors: true,
    });

    expect(parsed.buildings).toHaveLength(1);
    expect(parsed.buildings[0].name).toBe('Distant Mosque');
    expect(parsed.buildings[0].style).toBe('mosque');
    expect(parsed.buildings[0].polygon).toHaveLength(4);
    expect(parsed.tramPath).toHaveLength(2);
    expect(parsed.roads[0].kind).toBe('tram');

    // Verify scale factor math directly on raw WGS84 projection
    const full = parseOsmGeoJson(ISTANBUL_2000S_GEOJSON, ISTANBUL_2000S_ORIGIN, { scale: 0.22 });
    const half = parseOsmGeoJson(ISTANBUL_2000S_GEOJSON, ISTANBUL_2000S_ORIGIN, { scale: 0.11 });
    expect(full.buildings[0].x / half.buildings[0].x).toBeCloseTo(2.0, 2);
  });

  it('returns accurate Turkish historic district names from getDistrictAt', () => {
    expect(getDistrictAt(0, 0)).toBe('Kapalıçarşı Meydanı');
    expect(getDistrictAt(0, 36)).toBe('Divanyolu Caddesi');
    expect(getDistrictAt(34, 40)).toBe('Çemberlitaş');
    expect(getDistrictAt(56, 6)).toBe('Nuruosmaniye');
    expect(getDistrictAt(-55, 10)).toBe('Beyazıt');
    expect(getDistrictAt(-56, -30)).toBe('Beyazıt Kulesi');
    expect(getDistrictAt(34, -38)).toBe('Mahmutpaşa');
    expect(getDistrictAt(0, 78)).toBe('Suriçi İskele / Sahil');
  });
});
