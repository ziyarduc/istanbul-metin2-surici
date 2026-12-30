import { describe, expect, it } from 'vitest';
import { DEFAULT_SURICI_MAP_DATA, parseOsmGeoJson, type OsmGeoJson } from '../osmLoader';
import { getTerrainHeight } from '../terrain';

describe('Phase 3: Istanbul topography heightmap & OSM GeoJSON loader', () => {
  it('elevates Suriçi plaza plateau and slopes down toward Yedikule farm & shoreline', () => {
    const center = getTerrainHeight(0, 0);
    const farm = getTerrainHeight(48, 42);
    const shore = getTerrainHeight(0, 81);
    const sea = getTerrainHeight(0, 92);

    expect(center).toBeGreaterThan(1.4);
    expect(center).toBeLessThan(1.7);
    expect(farm).toBeLessThan(center);
    expect(shore).toBeLessThan(0.5);
    expect(sea).toBeLessThan(0);
  });

  it('produces finite, continuous heights across the entire 220x220 world', () => {
    for (let x = -100; x <= 100; x += 20) {
      for (let z = -100; z <= 100; z += 20) {
        const h = getTerrainHeight(x, z);
        expect(Number.isFinite(h)).toBe(true);
        expect(h).toBeGreaterThan(-2.0);
        expect(h).toBeLessThan(6.0);
      }
    }
  });

  it('ships valid default Suriçi / Yedikule architecture and road data', () => {
    expect(DEFAULT_SURICI_MAP_DATA.buildings.length).toBeGreaterThanOrEqual(12);
    expect(DEFAULT_SURICI_MAP_DATA.roads.length).toBeGreaterThanOrEqual(4);
  });

  it('parses standard OpenStreetMap GeoJSON building polygons and highway lines', () => {
    const sample: OsmGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { building: 'yes', name: 'Test Han', levels: 3 },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [28.968, 41.0106],
                [28.9681, 41.0106],
                [28.9681, 41.0107],
                [28.968, 41.0107],
                [28.968, 41.0106],
              ],
            ],
          },
        },
        {
          type: 'Feature',
          properties: { highway: 'primary' },
          geometry: {
            type: 'LineString',
            coordinates: [
              [28.968, 41.0106],
              [28.9682, 41.0108],
            ],
          },
        },
      ],
    };

    const parsed = parseOsmGeoJson(sample, { lat: 41.0106, lon: 28.968 });
    expect(parsed.buildings).toHaveLength(1);
    expect(parsed.buildings[0].name).toBe('Test Han');
    expect(parsed.buildings[0].height).toBeCloseTo(10.2, 1);
    expect(parsed.roads).toHaveLength(1);
    expect(parsed.roads[0].kind).toBe('cobble');
  });
});
