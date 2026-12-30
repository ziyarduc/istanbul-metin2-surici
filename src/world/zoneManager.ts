import type * as THREE from 'three';
import { CISTERN_HALF, WORLD_HALF, type ZoneId } from '../types/game';
import { BAKIRKOY_HALF, buildBakirkoyYedikuleZone } from './zones/bakirkoyYedikuleZone';
import { BELGRAD_HALF, buildBelgradOrmaniZone } from './zones/belgradOrmaniZone';
import { buildRumeliVadisiZone, RUMELI_HALF } from './zones/rumeliVadisiZone';
import type { BuiltZoneScene } from './zones/zoneTypes';

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  levelRange: string;
  travelCost: number;
  halfSize: number;
  spawn: { x: number; z: number };
  safeCenter: { x: number; z: number };
  safeRadius: number;
  tip: string;
}

export const ZONE_METADATA: Record<ZoneId, ZoneMeta> = {
  surici: {
    id: 'surici',
    name: 'Suriçi Meydanı',
    levelRange: 'Lv.1–18',
    travelCost: 0,
    halfSize: WORLD_HALF,
    spawn: { x: 0, z: 12 },
    safeCenter: { x: 0, z: 0 },
    safeRadius: 25,
    tip: 'Suriçi’nde Kapalıçarşı Bohçası ile tezgâh kurup AI müşterilere satış yapabilirsin.',
  },
  bakirkoy_yedikule: {
    id: 'bakirkoy_yedikule',
    name: 'Bakırköy–Yedikule (2. Köy)',
    levelRange: 'Lv.18–35',
    travelCost: 500,
    halfSize: BAKIRKOY_HALF,
    spawn: { x: 0, z: 20 },
    safeCenter: { x: 0, z: 0 },
    safeRadius: 24,
    tip: 'Vahşi Kabadayılar %45 şansla 30 Lv Özel Silah (Boğaz Dolunayı vb.) düşürür!',
  },
  rumeli_vadisi: {
    id: 'rumeli_vadisi',
    name: 'Rumeli Hisarı Vadisi',
    levelRange: 'Lv.30–55',
    travelCost: 2000,
    halfSize: RUMELI_HALF,
    spawn: { x: 0, z: 80 },
    safeCenter: { x: 0, z: 76 },
    safeRadius: 20,
    tip: 'Kemerli taş köprüleri aşarak merkez kaledeki Hisar Reisi’ne ulaşabilirsin.',
  },
  belgrad_ormani: {
    id: 'belgrad_ormani',
    name: 'Belgrad Ormanı (Kızıl Orman)',
    levelRange: 'Lv.55–85',
    travelCost: 5000,
    halfSize: BELGRAD_HALF,
    spawn: { x: 0, z: 84 },
    safeCenter: { x: 0, z: 82 },
    safeRadius: 16,
    tip: 'Kadim Kemer Metini; Ruh Taşı, Tecrübe Yüzüğü ve +5/+6 yüksek seviye eşya düşürür.',
  },
  yerebatan: {
    id: 'yerebatan',
    name: 'Yerebatan Sarnıcı',
    levelRange: '9 Kat Zindan',
    travelCost: 0,
    halfSize: CISTERN_HALF,
    spawn: { x: 0, z: 14 },
    safeCenter: { x: 0, z: 14 },
    safeRadius: 0,
    tip: '6. katta ücretsiz +%10 şanslı Sarnıç Usta Demircisi seni bekliyor!',
  },
};

export const TELEPORTABLE_ZONES: ZoneId[] = [
  'surici',
  'bakirkoy_yedikule',
  'rumeli_vadisi',
  'belgrad_ormani',
];

/**
 * Manages mounting & full GPU disposal of dynamic overworld zones.
 * Suriçi and Yerebatan remain owned by IstanbulScene; the 3 Phase 5 zones
 * are built on demand and strictly disposed when leaving.
 */
export class ZoneManager {
  public activeDynamicZone: BuiltZoneScene | null = null;

  constructor(private readonly scene: THREE.Scene) {}

  public unloadDynamicZone(): void {
    if (this.activeDynamicZone) {
      this.scene.remove(this.activeDynamicZone.group);
      this.activeDynamicZone.dispose();
      this.activeDynamicZone = null;
    }
  }

  public loadZone(zoneId: ZoneId): BuiltZoneScene | null {
    this.unloadDynamicZone();
    if (zoneId === 'bakirkoy_yedikule') {
      this.activeDynamicZone = buildBakirkoyYedikuleZone();
    } else if (zoneId === 'rumeli_vadisi') {
      this.activeDynamicZone = buildRumeliVadisiZone();
    } else if (zoneId === 'belgrad_ormani') {
      this.activeDynamicZone = buildBelgradOrmaniZone();
    }
    if (this.activeDynamicZone) {
      this.scene.add(this.activeDynamicZone.group);
    }
    return this.activeDynamicZone;
  }

  public dispose(): void {
    this.unloadDynamicZone();
  }
}
