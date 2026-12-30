import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SAFE_ZONE_HALF, SHORELINE_Z, WORLD_SIZE, type GraphicsQuality, type TimeOfDay } from '../types/game';
import type { AtmosphereSystem } from './atmosphere';
import type { OsmBuildingSpec, OsmMapData, OsmPropAnchor } from './osmLoader';
import { getTerrainHeight } from './terrain';
import {
  createAsphaltPbr,
  createByzantineWallPbr,
  createGrassBladeTexture,
  createIettSignTexture,
  createLeadDomePbr,
  createOttomanMarblePbr,
  createPlasterPbr,
  createPorphyryColumnTexture,
  createPttBoothTexture,
  createRoofTilePbr,
  createShopAwningTexture,
  createStreetSignTexture,
  createTaxiSideTexture,
  createTaxiSignTexture,
  createTramFrontTexture,
  createTramLiveryTexture,
  createVapurSideTexture,
  createWaterNormalTexture,
  createWaterTexture,
  createWindowGlowTexture,
  createWoodPbr,
  type PbrTextureSet,
} from './textures';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface RectCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never fails
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

/**
 * Helper to collect static meshes grouped by material bucket, then merge each bucket
 * via `mergeGeometries` to drastically reduce WebGL draw calls.
 */
class MergedGeometryBuilder {
  private buckets = new Map<string, { mat: THREE.Material; castShadow: boolean; receiveShadow: boolean; geos: THREE.BufferGeometry[] }>();

  public registerMaterial(
    key: string,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): void {
    this.buckets.set(key, { mat, castShadow, receiveShadow, geos: [] });
  }

  public add(
    key: string,
    geo: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
  ): void {
    const b = this.buckets.get(key);
    if (!b) {
      geo.dispose();
      return;
    }
    const g = normalizeGeo(geo);
    g.applyMatrix4(matrix);
    b.geos.push(g);
    geo.dispose();
  }

  public build(target: THREE.Group, trackGeo?: (geo: THREE.BufferGeometry) => void): void {
    for (const [key, b] of this.buckets.entries()) {
      if (b.geos.length === 0) continue;
      const merged = mergeGeometries(b.geos, false);
      b.geos.forEach((g) => g.dispose());
      if (!merged) continue;
      if (trackGeo) trackGeo(merged);
      const mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = b.castShadow;
      mesh.receiveShadow = b.receiveShadow;
      mesh.name = `merged_${key}`;
      target.add(mesh);
    }
  }
}

/**
 * Small procedural soft radial glow texture for lamp halos, dust motes, and fountain droplets.
 */
function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.28, 'rgba(255,235,190,0.68)');
  grad.addColorStop(0.65, 'rgba(255,180,95,0.18)');
  grad.addColorStop(1, 'rgba(255,160,80,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface SwayBanner {
  mesh: THREE.Mesh;
  baseRotX: number;
  phase: number;
}

interface BobbingBoat {
  group: THREE.Group;
  baseY: number;
  baseRotY: number;
  phase: number;
}

interface SwayLantern {
  pivot: THREE.Group;
  phase: number;
}

interface FlameFlicker {
  mesh: THREE.Mesh;
  halo?: THREE.Sprite;
  phase: number;
  baseScale: number;
}

export class IstanbulArchitecture {
  public readonly group = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly rectColliders: RectCollider[] = [];
  public readonly fountainWaterMesh: THREE.Mesh;
  public readonly waterTex: THREE.CanvasTexture;

  private readonly wallPbr: PbrTextureSet;
  private readonly marblePbr: PbrTextureSet;
  private readonly plasterWarmPbr: PbrTextureSet;
  private readonly plasterCreamPbr: PbrTextureSet;
  private readonly roofPbr: PbrTextureSet;
  private readonly woodPbr: PbrTextureSet;
  private readonly leadDomePbr: PbrTextureSet;
  private readonly waterNormalTex: THREE.CanvasTexture;
  private readonly windowGlowTex: THREE.CanvasTexture;
  private readonly grassBladeTex: THREE.CanvasTexture;
  private readonly glowSpriteTex: THREE.CanvasTexture;

  private readonly windowGlowMat: THREE.MeshStandardMaterial;
  private readonly fountainShaderMat: THREE.ShaderMaterial;
  private readonly seaShaderMat: THREE.ShaderMaterial;
  private readonly dustMat: THREE.PointsMaterial;
  private readonly dustPoints: THREE.Points;
  private readonly dustBasePos: Float32Array;
  private readonly dustPhases: Float32Array;

  private readonly dropletPoints: THREE.Points;
  private readonly dropletAges: Float32Array;
  private readonly dropletAngles: Float32Array;

  private readonly banners: SwayBanner[] = [];
  private readonly boats: BobbingBoat[] = [];
  private readonly swayLanterns: SwayLantern[] = [];
  private readonly flames: FlameFlicker[] = [];

  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTextures: Array<{ dispose: () => void }> = [];

  private tramGroup: THREE.Group | null = null;
  private tramPath: THREE.Vector3[] = [];
  private tramCumLen: number[] = [];
  private tramTotalLen = 0;
  private tramDist = 0;
  private tramDir = 1;
  private tramPauseTimer = 0;

  private vapurGroup: THREE.Group | null = null;
  private vapurBaseZ = SHORELINE_Z + 82;
  private vapurDir = 1;
  private vapurX = -48;
  private readonly bridgeBeacons: THREE.Mesh[] = [];

  private grassCrossMesh: THREE.InstancedMesh;
  private readonly grassData: Array<{ x: number; y: number; z: number; s: number; rot: number; phase: number }> = [];
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;
  private windAccum = 0;

  constructor(
    mapData: OsmMapData,
    atmosphere: AtmosphereSystem,
    maxAnisotropy = 8,
  ) {
    const aniso = Math.min(8, Math.max(1, maxAnisotropy));
    this.wallPbr = createByzantineWallPbr(3, 2, aniso);
    this.marblePbr = createOttomanMarblePbr(2, 2, aniso);
    this.plasterWarmPbr = createPlasterPbr(12, 2, 1, aniso);
    this.plasterCreamPbr = createPlasterPbr(-8, 2, 1, aniso);
    this.roofPbr = createRoofTilePbr(3, 2, aniso);
    this.woodPbr = createWoodPbr(2, 2, aniso);
    this.leadDomePbr = createLeadDomePbr(4, 2, aniso);
    this.waterTex = createWaterTexture();
    this.waterNormalTex = createWaterNormalTexture(10, 10, aniso);
    this.windowGlowTex = createWindowGlowTexture();
    this.grassBladeTex = createGrassBladeTexture();
    this.glowSpriteTex = createSoftGlowSpriteTexture();

    // Rich earthy PBR architectural materials (kept calibrated so selective bloom threshold 0.90 stays clean)
    const wallMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.wallPbr.map,
      normalMap: this.wallPbr.normalMap,
      roughnessMap: this.wallPbr.roughnessMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 1.0,
      metalness: 0.03,
    }));
    const marbleMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.marblePbr.map,
      normalMap: this.marblePbr.normalMap,
      roughnessMap: this.marblePbr.roughnessMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 1.0,
      metalness: 0.06,
    }));
    const plasterWarmMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.plasterWarmPbr.map,
      normalMap: this.plasterWarmPbr.normalMap,
      roughnessMap: this.plasterWarmPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    }));
    const plasterCreamMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.plasterCreamPbr.map,
      normalMap: this.plasterCreamPbr.normalMap,
      roughnessMap: this.plasterCreamPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    }));
    const roofMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.roofPbr.map,
      normalMap: this.roofPbr.normalMap,
      roughnessMap: this.roofPbr.roughnessMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 1.0,
      metalness: 0.04,
    }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.woodPbr.map,
      normalMap: this.woodPbr.normalMap,
      roughnessMap: this.woodPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
    }));
    const leadDomeMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.leadDomePbr.map,
      normalMap: this.leadDomePbr.normalMap,
      roughnessMap: this.leadDomePbr.roughnessMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 1.0,
      metalness: 0.42,
    }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xa88432,
      roughness: 0.36,
      metalness: 0.82,
    }));
    const darkIronMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x262320,
      roughness: 0.48,
      metalness: 0.78,
    }));
    const bannerMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x8d2224,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }));
    const shopDarkMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x1d1612,
      roughness: 0.94,
    }));
    this.windowGlowMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.windowGlowTex,
      emissiveMap: this.windowGlowTex,
      color: 0xffffff,
      emissive: 0xffa63d,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.08,
    }));

    const porphyryTex = this.trackTex(createPorphyryColumnTexture());
    const asphaltPbr = this.trackTex(createAsphaltPbr(4, 1, aniso));
    const porphyryMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: porphyryTex,
      roughness: 0.72,
      metalness: 0.14,
    }));
    const asphaltMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: asphaltPbr.map,
      normalMap: asphaltPbr.normalMap,
      roughnessMap: asphaltPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x6f7479,
      roughness: 0.34,
      metalness: 0.85,
    }));
    const redGlassMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x9e1f24,
      roughness: 0.38,
      metalness: 0.25,
    }));
    const taxiYellowMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xe2b11b,
      roughness: 0.36,
      metalness: 0.28,
    }));
    const pttBlueMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x164a8a,
      roughness: 0.45,
      metalness: 0.25,
    }));
    const greenBinMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x224f38,
      roughness: 0.58,
      metalness: 0.38,
    }));
    const awningRedTex = this.trackTex(createShopAwningTexture('KUYUMCU', '#8c2329'));
    const awningBlueTex = this.trackTex(createShopAwningTexture('SAHAFLAR', '#1d4c6e'));
    const awningGoldTex = this.trackTex(createShopAwningTexture('HALI • BAKIR', '#7e5519'));
    const awningMats = [
      this.trackMat(new THREE.MeshStandardMaterial({ map: awningRedTex, roughness: 0.85 })),
      this.trackMat(new THREE.MeshStandardMaterial({ map: awningBlueTex, roughness: 0.85 })),
      this.trackMat(new THREE.MeshStandardMaterial({ map: awningGoldTex, roughness: 0.85 })),
    ];

    const builder = new MergedGeometryBuilder();
    builder.registerMaterial('wall', wallMat);
    builder.registerMaterial('marble', marbleMat);
    builder.registerMaterial('plasterWarm', plasterWarmMat);
    builder.registerMaterial('plasterCream', plasterCreamMat);
    builder.registerMaterial('roof', roofMat);
    builder.registerMaterial('wood', woodMat);
    builder.registerMaterial('leadDome', leadDomeMat);
    builder.registerMaterial('gold', goldMat);
    builder.registerMaterial('iron', darkIronMat);
    builder.registerMaterial('shopDark', shopDarkMat, false, true);
    builder.registerMaterial('window', this.windowGlowMat, false, false);
    builder.registerMaterial('porphyry', porphyryMat);
    builder.registerMaterial('steel', steelMat);
    builder.registerMaterial('redGlass', redGlassMat);
    builder.registerMaterial('taxiYellow', taxiYellowMat);
    builder.registerMaterial('pttBlue', pttBlueMat);
    builder.registerMaterial('greenBin', greenBinMat);

    // 1. Safe Zone Curb & Golden Trim following terrain height
    this.buildSafeZoneCurb(builder);

    // 2. Ornate Elevated Central Şadırvan Fountain + Rippling Shader + Water Droplets
    const { fountainWater, dropletPoints, dropletAges, dropletAngles, fountainShaderMat } =
      this.buildSadirvan(builder, atmosphere);
    this.fountainWaterMesh = fountainWater;
    this.dropletPoints = dropletPoints;
    this.dropletAges = dropletAges;
    this.dropletAngles = dropletAngles;
    this.fountainShaderMat = fountainShaderMat;

    // 3. Refined Arched Kapalıçarşı Gate with Voussoirs, Torches & Swaying Banners
    this.buildGrandBazaarGate(builder, atmosphere, bannerMat, goldMat);

    // 4. All real 2000s Historic Istanbul OSM buildings (11 architectural styles + polygon footprints)
    for (let i = 0; i < mapData.buildings.length; i++) {
      const b = mapData.buildings[i];
      if (b.style === 'wall') this.addByzantineWall(builder, b);
      else if (b.style === 'tower') this.addBastionTower(builder, b);
      else if (b.style === 'column') this.addCemberlitasColumn(builder, b);
      else if (b.style === 'firetower') this.addBeyazitFireTower(builder, b);
      else if (b.style === 'mosque') this.addOttomanMosque(builder, b);
      else if (b.style === 'bedesten') this.addBedestenHall(builder, b);
      else if (b.style === 'bazaar') this.addBazaarHall(builder, b, awningMats[i % awningMats.length]);
      else if (b.style === 'han') this.addOttomanHan(builder, b);
      else if (b.style === 'gate') this.addBazaarSubGate(builder, b);
      else this.addIstanbulBuilding(builder, b);
    }

    // 5. Distant iconic Istanbul skyline (Galata, Kız Kulesi, Boğaziçi Köprüsü & far minarets)
    this.addDistantSkyline(builder);

    // 6. Bosphorus / Marmara quay wall, wooden pier & mooring bollards
    this.addBosphorusCoast(builder);

    // Build all merged geometry buckets (~17 draw calls for all static architecture!)
    builder.build(this.group, (g) => this.ownedGeos.push(g));

    // 6b. Divanyolu / T1 Tramvay Caddesi asphalt roadbed, twin steel rails, catenary poles & animated red-cream tram
    this.buildDivanyoluTramway(mapData, asphaltMat, steelMat, darkIronMat, marbleMat);

    // 6c. Authentic 2000s Istanbul street-life props (street signs, simit carts, yellow taxis, PTT booths, İETT stops, tea corners, bins)
    this.buildIstanbul2000sProps(mapData.props ?? [], darkIronMat, woodMat, marbleMat, redGlassMat, taxiYellowMat, pttBlueMat, greenBinMat, goldMat);

    // 7. Instanced cypresses (varied hues), plane trees, swaying lanterns, barrels & sacks
    this.buildInstancedProps(atmosphere, darkIronMat, woodMat, marbleMat, bannerMat);

    // 8. Alpha-cutout wind-swaying multi-blade grass tufts
    this.grassCrossMesh = this.buildGrassTufts();

    // 9. Animated Marmara/Bosphorus Coastal Water Shader + Far Shore + Bobbing Boats + Cruising Şehir Hatları Vapur
    this.seaShaderMat = this.buildCoastalSea(woodMat, bannerMat);

    // 10. Ambient Floating Golden Sun/Dust Motes across Suriçi Plaza
    const { points, basePos, phases, mat } = this.buildAmbientDust();
    this.dustPoints = points;
    this.dustBasePos = basePos;
    this.dustPhases = phases;
    this.dustMat = mat;
    this.group.add(this.dustPoints);
  }

  private trackTex<T extends { dispose: () => void }>(tex: T): T {
    this.ownedTextures.push(tex);
    return tex;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMats.push(mat);
    return mat;
  }

  private mat4(pos: [number, number, number], rotY = 0, rotX = 0, rotZ = 0): THREE.Matrix4 {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
    return new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(1, 1, 1));
  }

  private addFlameWithHalo(
    pos: THREE.Vector3,
    scale: number,
    colorHex: number,
    emissiveHex: number,
    haloOpacity = 0.55,
  ): void {
    const flameGeo = this.trackGeo(new THREE.OctahedronGeometry(0.22 * scale, 1));
    const flameMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: 2.35,
      roughness: 0.25,
    }));
    const mesh = new THREE.Mesh(flameGeo, flameMat);
    mesh.position.copy(pos);
    this.group.add(mesh);

    const haloMat = this.trackMat(new THREE.SpriteMaterial({
      map: this.glowSpriteTex,
      color: emissiveHex,
      transparent: true,
      opacity: haloOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(pos);
    halo.scale.setScalar(1.9 * scale);
    this.group.add(halo);

    this.flames.push({
      mesh,
      halo,
      phase: Math.random() * Math.PI * 2,
      baseScale: scale,
    });
  }

  private buildSafeZoneCurb(b: MergedGeometryBuilder): void {
    const step = 5;
    for (let t = -SAFE_ZONE_HALF; t < SAFE_ZONE_HALF; t += step) {
      const segs: Array<[number, number, number, number]> = [
        [t + step / 2, -SAFE_ZONE_HALF, step, 0.96],
        [t + step / 2, SAFE_ZONE_HALF, step, 0.96],
        [-SAFE_ZONE_HALF, t + step / 2, 0.96, step],
        [SAFE_ZONE_HALF, t + step / 2, 0.96, step],
      ];
      for (const [x, z, w, d] of segs) {
        const y = getTerrainHeight(x, z);
        b.add('marble', new THREE.BoxGeometry(w, 0.26, d), this.mat4([x, y - 0.04, z]));
        b.add(
          'gold',
          new THREE.BoxGeometry(w > d ? w : 0.18, 0.28, d > w ? d : 0.18),
          this.mat4([x, y - 0.02, z]),
        );
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * SAFE_ZONE_HALF;
        const bz = sz * SAFE_ZONE_HALF;
        const by = getTerrainHeight(bx, bz);
        b.add('marble', new THREE.BoxGeometry(1.18, 0.34, 1.18), this.mat4([bx, by + 0.08, bz]));
        b.add('marble', new THREE.CylinderGeometry(0.42, 0.56, 1.65, 8), this.mat4([bx, by + 0.95, bz]));
        b.add('marble', new THREE.BoxGeometry(0.98, 0.18, 0.98), this.mat4([bx, by + 1.8, bz]));
        b.add('gold', new THREE.SphereGeometry(0.32, 12, 8), this.mat4([bx, by + 2.15, bz]));
      }
    }
  }

  private buildSadirvan(
    b: MergedGeometryBuilder,
    atmosphere: AtmosphereSystem,
  ): {
    fountainWater: THREE.Mesh;
    dropletPoints: THREE.Points;
    dropletAges: Float32Array;
    dropletAngles: Float32Array;
    fountainShaderMat: THREE.ShaderMaterial;
  } {
    const y0 = getTerrainHeight(0, 0);
    // Stepped octagonal stone foundation plinth extending below slope
    b.add('wall', new THREE.CylinderGeometry(4.65, 5.05, 1.1, 8), this.mat4([0, y0 - 0.38, 0]));
    b.add('marble', new THREE.CylinderGeometry(4.15, 4.38, 0.38, 8), this.mat4([0, y0 + 0.18, 0]));
    // Carved octagonal water basin wall & rim coping
    b.add('marble', new THREE.CylinderGeometry(3.25, 3.05, 0.98, 8), this.mat4([0, y0 + 0.82, 0]));
    b.add('marble', new THREE.TorusGeometry(3.15, 0.22, 8, 8), this.mat4([0, y0 + 1.32, 0], 0, Math.PI / 2, Math.PI / 8));
    // Tiered central marble fountain pedestal & bronze spout bowl
    b.add('marble', new THREE.CylinderGeometry(0.42, 0.72, 1.55, 10), this.mat4([0, y0 + 1.48, 0]));
    b.add('marble', new THREE.CylinderGeometry(1.1, 0.45, 0.26, 12), this.mat4([0, y0 + 2.02, 0]));
    b.add('gold', new THREE.CylinderGeometry(0.18, 0.28, 0.56, 8), this.mat4([0, y0 + 2.38, 0]));
    b.add('gold', new THREE.SphereGeometry(0.22, 10, 8), this.mat4([0, y0 + 2.72, 0]));

    // 8 fluted columns with molded bases, capitals, iron railings & arched spandrel lintels
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cx = Math.cos(a) * 3.25;
      const cz = Math.sin(a) * 3.25;
      b.add('marble', new THREE.BoxGeometry(0.58, 0.26, 0.58), this.mat4([cx, y0 + 0.45, cz], -a));
      b.add('marble', new THREE.CylinderGeometry(0.15, 0.2, 3.35, 10), this.mat4([cx, y0 + 2.25, cz]));
      b.add('marble', new THREE.CylinderGeometry(0.32, 0.16, 0.34, 8), this.mat4([cx, y0 + 4.02, cz]));

      // Decorative brass collar ring
      b.add('gold', new THREE.TorusGeometry(0.2, 0.035, 6, 12), this.mat4([cx, y0 + 3.84, cz], 0, Math.PI / 2));

      // Iron lattice railing & arched spandrel connecting adjacent columns
      const nextA = ((i + 1) / 8) * Math.PI * 2;
      const mx = (Math.cos(a) + Math.cos(nextA)) * 0.5 * 3.25;
      const mz = (Math.sin(a) + Math.sin(nextA)) * 0.5 * 3.25;
      const midAngle = Math.atan2(Math.sin(nextA) - Math.sin(a), Math.cos(nextA) - Math.cos(a));
      b.add('iron', new THREE.BoxGeometry(2.32, 0.08, 0.08), this.mat4([mx, y0 + 1.55, mz], -midAngle));
      b.add('marble', new THREE.BoxGeometry(2.45, 0.34, 0.34), this.mat4([mx, y0 + 4.24, mz], -midAngle));
      b.add('marble', new THREE.TorusGeometry(1.08, 0.11, 6, 14, Math.PI), this.mat4([mx, y0 + 3.22, mz], -midAngle));
    }

    // Overhanging carved timber eave soffit, gilded rim band, patinated ribbed lead dome & alem finial
    b.add('wood', new THREE.CylinderGeometry(4.65, 5.1, 0.28, 8), this.mat4([0, y0 + 4.44, 0]));
    b.add('gold', new THREE.CylinderGeometry(4.72, 4.72, 0.12, 8), this.mat4([0, y0 + 4.62, 0]));
    b.add('marble', new THREE.CylinderGeometry(3.48, 3.62, 0.42, 16), this.mat4([0, y0 + 4.78, 0]));
    b.add('leadDome', new THREE.SphereGeometry(3.4, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([0, y0 + 4.92, 0]));
    // Ottoman alem finial (double sphere + spire + crescent ring)
    b.add('gold', new THREE.CylinderGeometry(0.05, 0.1, 1.35, 8), this.mat4([0, y0 + 8.95, 0]));
    b.add('gold', new THREE.SphereGeometry(0.24, 10, 8), this.mat4([0, y0 + 8.48, 0]));
    b.add('gold', new THREE.SphereGeometry(0.14, 10, 8), this.mat4([0, y0 + 8.98, 0]));
    b.add('gold', new THREE.TorusGeometry(0.22, 0.04, 6, 14, Math.PI * 1.45), this.mat4([0, y0 + 9.48, 0], 0, 0, Math.PI * 0.78));

    // Animated rippling fountain water shader
    const fountainGeo = this.trackGeo(new THREE.CylinderGeometry(2.96, 2.96, 0.08, 24));
    const fountainShaderMat = this.trackMat(new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x164a5e) },
        uShallowColor: { value: new THREE.Color(0x45a3b5) },
        uHighlight: { value: new THREE.Color(0xffdcb0) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        void main() {
          vUv = uv;
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uHighlight;
        varying vec2 vUv;
        varying vec3 vLocalPos;
        void main() {
          float r = length(vLocalPos.xz) / 2.96;
          float ripple1 = sin(r * 28.0 - uTime * 5.2) * 0.5 + 0.5;
          float ripple2 = sin(r * 16.0 - uTime * 3.1 + atan(vLocalPos.z, vLocalPos.x + 0.0001) * 3.0) * 0.5 + 0.5;
          float wave = ripple1 * 0.65 + ripple2 * 0.35;
          vec3 col = mix(uDeepColor, uShallowColor, 0.25 + 0.55 * wave * (1.0 - r * 0.4));
          // Foam ring around central pedestal & outer basin lip
          float innerFoam = smoothstep(0.32, 0.16, r) * (0.5 + 0.5 * ripple1);
          float outerFoam = smoothstep(0.88, 0.99, r) * (0.4 + 0.6 * ripple2);
          float glint = pow(wave, 7.0) * 0.55;
          col += uHighlight * (glint + (innerFoam + outerFoam) * 0.42);
          gl_FragColor = vec4(col, 0.90);
        }
      `,
    }));
    const fountainWater = new THREE.Mesh(fountainGeo, fountainShaderMat);
    fountainWater.position.set(0, y0 + 1.24, 0);
    this.group.add(fountainWater);

    // 8 arcing water jets / falling droplets from the central bronze spout
    const dropletCount = 72;
    const dPos = new Float32Array(dropletCount * 3);
    const dropletAges = new Float32Array(dropletCount);
    const dropletAngles = new Float32Array(dropletCount);
    for (let i = 0; i < dropletCount; i++) {
      dropletAngles[i] = ((i % 8) / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      dropletAges[i] = (i / dropletCount);
      dPos[i * 3] = 0;
      dPos[i * 3 + 1] = y0 + 2.4;
      dPos[i * 3 + 2] = 0;
    }
    const dGeo = this.trackGeo(new THREE.BufferGeometry());
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dMat = this.trackMat(new THREE.PointsMaterial({
      map: this.glowSpriteTex,
      color: 0xd8f4ff,
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const dropletPoints = new THREE.Points(dGeo, dMat);
    this.group.add(dropletPoints);

    // Hanging ornate brass lantern under Şadırvan dome
    b.add('iron', new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), this.mat4([0, y0 + 4.1, 0]));
    this.addFlameWithHalo(new THREE.Vector3(0, y0 + 3.45, 0), 1.05, 0xffe4a0, 0xffa63a, 0.6);

    const l = new THREE.PointLight(0xffb45c, 2.5, 18, 1.5);
    l.position.set(0, y0 + 3.45, 0);
    this.group.add(l);
    atmosphere.registerTorchLight(l, 2.5, 0.18);

    this.circleColliders.push({ x: 0, z: 0, radius: 3.85 });
    return { fountainWater, dropletPoints, dropletAges, dropletAngles, fountainShaderMat };
  }

  private buildGrandBazaarGate(
    b: MergedGeometryBuilder,
    atmosphere: AtmosphereSystem,
    bannerMat: THREE.Material,
    goldMat: THREE.Material,
  ): void {
    const gx = 0;
    const gz = -21;
    const gy = getTerrainHeight(gx, gz);

    // Monumental masonry piers with marble plinths, pilasters & stepped entablature
    for (const sx of [-5.4, 5.4]) {
      b.add('marble', new THREE.BoxGeometry(5.1, 0.85, 4.5), this.mat4([gx + sx, gy - 0.1, gz]));
      b.add('wall', new THREE.BoxGeometry(4.6, 10.6, 4.0), this.mat4([gx + sx, gy + 4.0, gz]));
      b.add('marble', new THREE.BoxGeometry(4.95, 0.42, 4.35), this.mat4([gx + sx, gy + 9.45, gz]));
      b.add('marble', new THREE.CylinderGeometry(2.15, 2.28, 0.52, 16), this.mat4([gx + sx, gy + 9.88, gz]));
      b.add('leadDome', new THREE.SphereGeometry(2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([gx + sx, gy + 10.12, gz]));
      b.add('gold', new THREE.CylinderGeometry(0.05, 0.09, 0.9, 6), this.mat4([gx + sx, gy + 12.6, gz]));
      b.add('gold', new THREE.SphereGeometry(0.18, 8, 8), this.mat4([gx + sx, gy + 12.35, gz]));

      // Decorative front pilasters
      b.add('marble', new THREE.BoxGeometry(0.55, 8.8, 0.38), this.mat4([gx + sx * 0.62, gy + 4.6, gz + 2.02]));
      b.add('marble', new THREE.BoxGeometry(0.55, 8.8, 0.38), this.mat4([gx + sx * 1.38, gy + 4.6, gz + 2.02]));

      // Wrought-iron torch sconce & animated flickering flame
      b.add('iron', new THREE.BoxGeometry(0.22, 0.95, 0.42), this.mat4([gx + sx * 0.6, gy + 3.6, gz + 2.15]));
      b.add('iron', new THREE.CylinderGeometry(0.28, 0.14, 0.32, 6), this.mat4([gx + sx * 0.6, gy + 4.1, gz + 2.35]));
      const flamePos = new THREE.Vector3(gx + sx * 0.6, gy + 4.42, gz + 2.35);
      this.addFlameWithHalo(flamePos, 1.15, 0xffd27a, 0xff7b1a, 0.68);
      const tLight = new THREE.PointLight(0xff9b40, 2.7, 18, 1.5);
      tLight.position.copy(flamePos);
      this.group.add(tLight);
      atmosphere.registerTorchLight(tLight, 2.7, 0.28);

      // Swaying crimson-gold Ottoman bazaar banner hanging from crossbar
      b.add('iron', new THREE.CylinderGeometry(0.05, 0.05, 1.75, 6), this.mat4([gx + sx * 1.0, gy + 8.35, gz + 2.45], 0, 0, Math.PI / 2));
      const bannerGeo = this.trackGeo(new THREE.PlaneGeometry(1.35, 3.6, 1, 4));
      bannerGeo.translate(0, -1.8, 0);
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(gx + sx * 1.0, gy + 8.32, gz + 2.48);
      banner.castShadow = true;
      this.group.add(banner);
      // Gold bottom fringe bar
      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.42, 0.14, 0.06)), goldMat);
      trim.position.set(0, -3.55, 0);
      banner.add(trim);
      const emblem = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.22, 0.32, 16)), goldMat);
      emblem.position.set(0, -1.5, 0.03);
      banner.add(emblem);
      this.banners.push({ mesh: banner, baseRotX: 0.04, phase: sx > 0 ? 0.4 : 2.1 });
    }

    // Central arch bridge, stepped parapet crenellations & calligraphy medallion plaque
    b.add('wall', new THREE.BoxGeometry(15.8, 3.3, 4.25), this.mat4([gx, gy + 8.95, gz]));
    b.add('marble', new THREE.BoxGeometry(16.2, 0.36, 4.55), this.mat4([gx, gy + 10.65, gz]));
    for (let cx = -6; cx <= 6; cx += 2) {
      if (Math.abs(cx) >= 4) continue;
      b.add('wall', new THREE.BoxGeometry(1.15, 0.85, 0.65), this.mat4([gx + cx, gy + 11.2, gz + 1.8]));
    }

    // Ornate carved voussoir arch ring & keystone
    b.add('marble', new THREE.TorusGeometry(3.25, 0.62, 12, 24, Math.PI), this.mat4([gx, gy + 4.7, gz]));
    b.add('gold', new THREE.TorusGeometry(3.92, 0.08, 8, 24, Math.PI), this.mat4([gx, gy + 4.7, gz + 2.02]));
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const vx = gx + Math.cos(a) * 3.32;
      const vy = gy + 4.7 + Math.sin(a) * 3.32;
      const isKey = i === 5;
      b.add(
        i % 2 === 0 ? 'wall' : 'marble',
        new THREE.BoxGeometry(isKey ? 0.92 : 0.64, isKey ? 1.15 : 0.82, 0.36),
        this.mat4([vx, vy, gz + 2.08], 0, 0, a - Math.PI / 2),
      );
    }

    // Gilded inscription plaque & framing molding
    b.add('marble', new THREE.BoxGeometry(6.1, 1.62, 0.34), this.mat4([gx, gy + 9.05, gz + 2.15]));
    b.add('gold', new THREE.BoxGeometry(5.55, 1.18, 0.38), this.mat4([gx, gy + 9.05, gz + 2.19]));
    b.add('gold', new THREE.TorusGeometry(0.45, 0.06, 8, 16), this.mat4([gx, gy + 10.12, gz + 2.28]));

    this.rectColliders.push({ minX: -7.7, maxX: -3.1, minZ: gz - 2.0, maxZ: gz + 2.0 });
    this.rectColliders.push({ minX: 3.1, maxX: 7.7, minZ: gz - 2.0, maxZ: gz + 2.0 });
  }

  private addIstanbulBuilding(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const w = spec.width;
    const d = spec.depth;
    const h = spec.height;
    const rot = spec.rotationY;
    const lowerH = h * 0.44;
    const upperH = h * 0.56;
    const plasterKey = spec.warmPlaster ? 'plasterWarm' : 'plasterCream';

    const localToWorld = (lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 => {
      const mParent = this.mat4([spec.x, y0, spec.z], rot);
      const mLocal = this.mat4([lx, ly, lz], ry, rx, rz);
      return mParent.multiply(mLocal);
    };

    // Ground floor masonry with -1.8m foundation skirt for sloping terrain
    b.add('wall', new THREE.BoxGeometry(w, lowerH + 1.8, d), localToWorld(0, (lowerH - 1.8) / 2, 0));

    // Recessed arched shopfront bays on the street-facing (+Z) facade
    const bayCount = w >= 8 ? 2 : 1;
    const baySpacing = bayCount === 2 ? w * 0.28 : 0;
    for (let i = 0; i < bayCount; i++) {
      const bx = bayCount === 2 ? (i === 0 ? -baySpacing : baySpacing) : 0;
      const bw = Math.min(2.3, w * 0.36);
      b.add('shopDark', new THREE.BoxGeometry(bw, lowerH * 0.68, 0.26), localToWorld(bx, lowerH * 0.34, d / 2 + 0.02));
      b.add('marble', new THREE.TorusGeometry(bw * 0.48, 0.14, 6, 12, Math.PI), localToWorld(bx, lowerH * 0.58, d / 2 + 0.09));
    }

    // String course molding & angled timber shopfront awning with strut braces
    b.add('marble', new THREE.BoxGeometry(w + 0.38, 0.3, d + 0.38), localToWorld(0, lowerH, 0));
    b.add('wood', new THREE.BoxGeometry(w + 0.9, 0.16, 1.48), localToWorld(0, lowerH - 0.52, d / 2 + 0.62, 0.3));
    for (const sx of [-w * 0.38, w * 0.38]) {
      b.add('wood', new THREE.BoxGeometry(0.14, 0.85, 0.16), localToWorld(sx, lowerH - 0.86, d / 2 + 0.36, -0.55));
    }

    // Overhanging Ottoman Cumba upper floor + carved diagonal timber corbels (payanda)
    b.add(plasterKey, new THREE.BoxGeometry(w + 1.0, upperH, d + 1.0), localToWorld(0, lowerH + upperH / 2, 0));
    for (const sx of [-w * 0.38, -w * 0.13, w * 0.13, w * 0.38]) {
      b.add('wood', new THREE.BoxGeometry(0.24, 1.0, 0.28), localToWorld(sx, lowerH - 0.42, d / 2 + 0.34, 0.56));
      b.add('wood', new THREE.BoxGeometry(0.24, 1.0, 0.28), localToWorld(sx, lowerH - 0.42, -d / 2 - 0.34, -0.56));
    }

    // Timber corner pilasters, mid-band belt rail & framed glowing Ottoman mullion windows
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.add('wood', new THREE.BoxGeometry(0.28, upperH + 0.12, 0.28), localToWorld(sx * (w / 2 + 0.5), lowerH + upperH / 2, sz * (d / 2 + 0.5)));
      }
    }
    b.add('wood', new THREE.BoxGeometry(w + 1.12, 0.18, d + 1.12), localToWorld(0, lowerH + upperH * 0.16, 0));

    for (let i = -1; i <= 1; i++) {
      const wx = i * Math.min(2.05, w * 0.28);
      for (const face of [-1, 1]) {
        const fz = face * (d / 2 + 0.51);
        b.add('wood', new THREE.BoxGeometry(1.16, 1.68, 0.16), localToWorld(wx, lowerH + upperH * 0.54, fz));
        b.add('window', new THREE.PlaneGeometry(0.92, 1.44), localToWorld(wx, lowerH + upperH * 0.54, fz + face * 0.095, 0, face === 1 ? 0 : Math.PI));
        // Subtle projecting timber sill
        b.add('wood', new THREE.BoxGeometry(1.3, 0.14, 0.3), localToWorld(wx, lowerH + upperH * 0.54 - 0.86, fz + face * 0.06));
      }
    }
    // Side wall glowing windows for richer silhouette from every orbit angle
    for (const sFace of [-1, 1]) {
      const fx = sFace * (w / 2 + 0.51);
      b.add('wood', new THREE.BoxGeometry(0.16, 1.62, 1.12), localToWorld(fx, lowerH + upperH * 0.54, 0));
      b.add('window', new THREE.PlaneGeometry(0.88, 1.38), localToWorld(fx + sFace * 0.095, lowerH + upperH * 0.54, 0, 0, sFace === 1 ? Math.PI / 2 : -Math.PI / 2));
    }

    // Eaves fascia trim + roofline: domed han (drum + dome + half-domes) OR terracotta kiremit hip roof
    b.add('wood', new THREE.BoxGeometry(w + 1.65, 0.28, d + 1.65), localToWorld(0, h + 0.1, 0));
    if (spec.style === 'domed') {
      const domeR = Math.min(w, d) * 0.45;
      b.add('marble', new THREE.CylinderGeometry(domeR * 1.04, domeR * 1.08, 0.85, 16), localToWorld(0, h + 0.5, 0));
      b.add('leadDome', new THREE.SphereGeometry(domeR, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), localToWorld(0, h + 0.86, 0));
      b.add('gold', new THREE.ConeGeometry(0.12, 0.95, 8), localToWorld(0, h + 0.86 + domeR + 0.45, 0));
      b.add('gold', new THREE.SphereGeometry(0.18, 8, 8), localToWorld(0, h + 0.86 + domeR + 0.08, 0));
      // Flanking secondary half-domes for authentic Ottoman han skyline
      for (const sx of [-1, 1]) {
        const sr = domeR * 0.42;
        b.add('leadDome', new THREE.SphereGeometry(sr, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), localToWorld(sx * (w * 0.34), h + 0.24, 0));
      }
    } else {
      const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.84, 2.85, 4);
      b.add('roof', roof, localToWorld(0, h + 1.6, 0, 0, Math.PI / 4));
      // Brick chimney with cap
      b.add('wall', new THREE.BoxGeometry(0.76, 1.95, 0.76), localToWorld(w * 0.26, h + 2.15, -d * 0.18));
      b.add('marble', new THREE.BoxGeometry(0.92, 0.18, 0.92), localToWorld(w * 0.26, h + 3.16, -d * 0.18));
    }

    this.rectColliders.push({
      minX: spec.x - w / 2 - 0.5,
      maxX: spec.x + w / 2 + 0.5,
      minZ: spec.z - d / 2 - 0.5,
      maxZ: spec.z + d / 2 + 0.5,
    });
  }

  private addByzantineWall(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const localToWorld = (lx: number, ly: number, lz: number): THREE.Matrix4 => {
      const mParent = this.mat4([spec.x, y0, spec.z], spec.rotationY);
      return mParent.multiply(this.mat4([lx, ly, lz]));
    };

    // Deep stone base so walls sit solidly into hillsides
    b.add('wall', new THREE.BoxGeometry(spec.width, spec.height + 2.6, spec.depth), localToWorld(0, (spec.height - 2.6) / 2, 0));
    b.add('marble', new THREE.BoxGeometry(spec.width + 0.35, 0.38, spec.depth + 0.5), localToWorld(0, spec.height, 0));

    // Crenellated battlements with marble coping caps
    const count = Math.floor(spec.width / 3.2);
    for (let i = -Math.floor(count / 2); i <= Math.floor(count / 2); i++) {
      b.add('wall', new THREE.BoxGeometry(1.62, 1.3, spec.depth * 0.44), localToWorld(i * 3.1, spec.height + 0.68, spec.depth * 0.28));
      b.add('marble', new THREE.BoxGeometry(1.74, 0.16, spec.depth * 0.48), localToWorld(i * 3.1, spec.height + 1.38, spec.depth * 0.28));
    }
  }

  private addBastionTower(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const rad = spec.width * 0.48;
    b.add('wall', new THREE.CylinderGeometry(rad * 0.9, rad, spec.height + 2.8, 10), this.mat4([spec.x, y0 + (spec.height - 2.8) / 2, spec.z]));
    b.add('marble', new THREE.CylinderGeometry(rad * 0.98, rad * 0.92, 0.44, 10), this.mat4([spec.x, y0 + spec.height, spec.z]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.add('wall', new THREE.BoxGeometry(1.45, 1.35, 1.15), this.mat4([spec.x + Math.cos(a) * (rad * 0.8), y0 + spec.height + 0.72, spec.z + Math.sin(a) * (rad * 0.8)], -a + Math.PI / 2));
      b.add('marble', new THREE.BoxGeometry(1.56, 0.16, 1.26), this.mat4([spec.x + Math.cos(a) * (rad * 0.8), y0 + spec.height + 1.44, spec.z + Math.sin(a) * (rad * 0.8)], -a + Math.PI / 2));
    }
    this.circleColliders.push({ x: spec.x, z: spec.z, radius: rad + 0.35 });
  }

  private makePolygonExtrude(
    poly: Array<{ x: number; z: number }>,
    height: number,
    uvScale = 0.16,
  ): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(poly[0].x, -poly[0].z);
    for (let i = 1; i < poly.length; i++) {
      shape.lineTo(poly[i].x, -poly[i].z);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    if (uv) {
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
      }
      uv.needsUpdate = true;
    }
    return g;
  }

  /**
   * Çemberlitaş Sütunu (Column of Constantine): scorched Egyptian porphyry column
   * banded with riveted wrought-iron reinforcing hoops on a stepped marble pedestal.
   */
  private addCemberlitasColumn(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    b.add('marble', new THREE.BoxGeometry(5.8, 1.3, 5.8), this.mat4([spec.x, y0 - 0.15, spec.z]));
    b.add('marble', new THREE.BoxGeometry(4.4, 1.4, 4.4), this.mat4([spec.x, y0 + 1.15, spec.z]));
    b.add('wall', new THREE.BoxGeometry(3.2, 3.6, 3.2), this.mat4([spec.x, y0 + 3.55, spec.z]));
    b.add('marble', new THREE.BoxGeometry(3.6, 0.52, 3.6), this.mat4([spec.x, y0 + 5.5, spec.z]));
    const shaftH = Math.max(14, spec.height * 0.85);
    b.add('porphyry', new THREE.CylinderGeometry(1.08, 1.24, shaftH, 16), this.mat4([spec.x, y0 + 5.7 + shaftH / 2, spec.z]));
    // Raised wrought-iron reinforcing hoops (çemberler)
    for (let i = 0; i < 6; i++) {
      const hy = y0 + 7.4 + (i / 5) * (shaftH - 3.2);
      const hr = THREE.MathUtils.lerp(1.25, 1.1, i / 5);
      b.add('iron', new THREE.TorusGeometry(hr, 0.08, 6, 16), this.mat4([spec.x, hy, spec.z], 0, Math.PI / 2));
    }
    const topY = y0 + 5.7 + shaftH;
    b.add('marble', new THREE.CylinderGeometry(1.48, 1.12, 1.1, 14), this.mat4([spec.x, topY + 0.5, spec.z]));
    b.add('gold', new THREE.TorusGeometry(1.18, 0.08, 6, 16), this.mat4([spec.x, topY + 1.05, spec.z], 0, Math.PI / 2));
    this.circleColliders.push({ x: spec.x, z: spec.z, radius: 2.35 });
  }

  /**
   * Beyazıt Yangın Kulesi: iconic tall octagonal Ottoman marble/stone watchtower.
   */
  private addBeyazitFireTower(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const rad = Math.max(2.6, Math.min(4.2, Math.max(spec.width, spec.depth) * 0.42));
    const totalH = Math.max(24, spec.height);
    // Stepped octagonal base & tapering shaft
    b.add('wall', new THREE.CylinderGeometry(rad * 1.18, rad * 1.32, 3.2, 8), this.mat4([spec.x, y0 + 0.4, spec.z]));
    b.add('marble', new THREE.CylinderGeometry(rad * 0.88, rad * 1.12, totalH * 0.62, 8), this.mat4([spec.x, y0 + 2.0 + totalH * 0.31, spec.z]));
    // Recessed vertical arched windows
    const midY = y0 + totalH * 0.38;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      b.add('window', new THREE.PlaneGeometry(0.85, 2.8), this.mat4([spec.x + Math.cos(a) * rad * 1.01, midY, spec.z + Math.sin(a) * rad * 1.01], -a + Math.PI / 2));
    }
    // Cantilevered observation gallery (seyir terası)
    const galY = y0 + 2.0 + totalH * 0.62;
    b.add('marble', new THREE.CylinderGeometry(rad * 1.24, rad * 0.92, 1.3, 8), this.mat4([spec.x, galY + 0.4, spec.z]));
    b.add('iron', new THREE.TorusGeometry(rad * 1.18, 0.08, 6, 8), this.mat4([spec.x, galY + 1.45, spec.z], 0, Math.PI / 2, Math.PI / 8));
    // Upper lantern pavilion drum with glowing arches
    b.add('marble', new THREE.CylinderGeometry(rad * 0.72, rad * 0.78, 4.4, 8), this.mat4([spec.x, galY + 3.2, spec.z]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.add('window', new THREE.PlaneGeometry(0.75, 2.1), this.mat4([spec.x + Math.cos(a) * rad * 0.77, galY + 3.2, spec.z + Math.sin(a) * rad * 0.77], -a + Math.PI / 2));
    }
    // Conical lead spire & golden alem finial
    b.add('leadDome', new THREE.ConeGeometry(rad * 0.82, 8.6, 8), this.mat4([spec.x, galY + 9.6, spec.z]));
    b.add('gold', new THREE.CylinderGeometry(0.08, 0.14, 2.4, 6), this.mat4([spec.x, galY + 14.8, spec.z]));
    b.add('gold', new THREE.SphereGeometry(0.32, 8, 8), this.mat4([spec.x, galY + 14.1, spec.z]));
    this.circleColliders.push({ x: spec.x, z: spec.z, radius: rad * 1.15 });
  }

  /**
   * Real-footprint Ottoman mosque (Nuruosmaniye, Beyazıt, Mahmutpaşa) with main dome,
   * cascading half-domes, corner cupolas, glowing arched windows, and slender minarets.
   */
  private addOttomanMosque(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const bodyH = Math.max(7.8, spec.height * 0.56);
    if (spec.polygon && spec.polygon.length >= 3) {
      b.add('wall', this.makePolygonExtrude(spec.polygon, bodyH + 1.8, 0.11), this.mat4([0, y0 - 1.8, 0]));
    } else {
      b.add('wall', new THREE.BoxGeometry(spec.width, bodyH + 1.8, spec.depth), this.mat4([spec.x, y0 + (bodyH - 1.8) / 2, spec.z], spec.rotationY));
    }
    const domeR = Math.max(3.6, Math.min(spec.width, spec.depth) * 0.44);
    b.add('marble', new THREE.CylinderGeometry(domeR * 1.06, domeR * 1.12, 2.4, 20), this.mat4([spec.x, y0 + bodyH + 1.1, spec.z]));
    b.add('leadDome', new THREE.SphereGeometry(domeR, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([spec.x, y0 + bodyH + 2.2, spec.z]));
    b.add('gold', new THREE.CylinderGeometry(0.1, 0.18, 2.6, 8), this.mat4([spec.x, y0 + bodyH + 2.2 + domeR + 1.2, spec.z]));
    b.add('gold', new THREE.SphereGeometry(0.34, 8, 8), this.mat4([spec.x, y0 + bodyH + 2.2 + domeR + 0.5, spec.z]));

    // Flanking half-domes & slender Ottoman minarets
    const cos = Math.cos(spec.rotationY);
    const sin = Math.sin(spec.rotationY);
    const toW = (lx: number, lz: number): [number, number] => [spec.x + lx * cos + lz * sin, spec.z - lx * sin + lz * cos];
    for (const sx of [-1, 1]) {
      const [hx, hz] = toW(sx * domeR * 0.92, 0);
      b.add('leadDome', new THREE.SphereGeometry(domeR * 0.52, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([hx, y0 + bodyH + 0.3, hz]));
      // Side glowing drum windows
      const [wx, wz] = toW(sx * (spec.width * 0.46), 0);
      b.add('window', new THREE.PlaneGeometry(2.4, 2.8), this.mat4([wx, y0 + bodyH * 0.55, wz], spec.rotationY + (sx > 0 ? Math.PI / 2 : -Math.PI / 2)));
    }
    const minaretCount = spec.height >= 16 ? 2 : 1;
    const minH = Math.max(18, spec.height * 1.18);
    for (let m = 0; m < minaretCount; m++) {
      const sx = minaretCount === 1 ? 1 : m === 0 ? -1 : 1;
      const [mx, mz] = toW(sx * (spec.width * 0.48), spec.depth * 0.38);
      b.add('marble', new THREE.CylinderGeometry(1.15, 1.45, 3.8, 10), this.mat4([mx, y0 + 1.4, mz]));
      b.add('wall', new THREE.CylinderGeometry(0.68, 1.05, minH, 12), this.mat4([mx, y0 + minH / 2, mz]));
      b.add('marble', new THREE.CylinderGeometry(1.22, 1.0, 0.56, 12), this.mat4([mx, y0 + minH * 0.62, mz]));
      b.add('marble', new THREE.CylinderGeometry(1.12, 0.94, 0.52, 12), this.mat4([mx, y0 + minH * 0.84, mz]));
      b.add('leadDome', new THREE.ConeGeometry(0.75, 4.8, 12), this.mat4([mx, y0 + minH + 2.35, mz]));
      b.add('gold', new THREE.CylinderGeometry(0.05, 0.08, 1.2, 6), this.mat4([mx, y0 + minH + 5.2, mz]));
      b.add('gold', new THREE.SphereGeometry(0.18, 8, 8), this.mat4([mx, y0 + minH + 4.9, mz]));
    }
    this.rectColliders.push({
      minX: spec.x - spec.width * 0.48,
      maxX: spec.x + spec.width * 0.48,
      minZ: spec.z - spec.depth * 0.48,
      maxZ: spec.z + spec.depth * 0.48,
    });
  }

  /**
   * Cevahir & Sandal Bedestenleri: heavy Byzantine-Ottoman masonry vault halls
   * topped by a rhythmic grid of ribbed lead domes & brass finials.
   */
  private addBedestenHall(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const h = Math.max(6.2, spec.height * 0.78);
    if (spec.polygon && spec.polygon.length >= 3) {
      b.add('wall', this.makePolygonExtrude(spec.polygon, h + 1.8, 0.14), this.mat4([0, y0 - 1.8, 0]));
    } else {
      b.add('wall', new THREE.BoxGeometry(spec.width, h + 1.8, spec.depth), this.mat4([spec.x, y0 + (h - 1.8) / 2, spec.z], spec.rotationY));
    }
    b.add('marble', new THREE.BoxGeometry(spec.width + 0.5, 0.42, spec.depth + 0.5), this.mat4([spec.x, y0 + h, spec.z], spec.rotationY));

    const cols = Math.max(2, Math.min(4, Math.round(spec.width / 4.8)));
    const rows = Math.max(2, Math.min(3, Math.round(spec.depth / 4.8)));
    const dr = Math.min(spec.width / cols, spec.depth / rows) * 0.44;
    const cos = Math.cos(spec.rotationY);
    const sin = Math.sin(spec.rotationY);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = ((c + 0.5) / cols - 0.5) * (spec.width - 1.2);
        const lz = ((r + 0.5) / rows - 0.5) * (spec.depth - 1.2);
        const wx = spec.x + lx * cos + lz * sin;
        const wz = spec.z - lx * sin + lz * cos;
        b.add('leadDome', new THREE.SphereGeometry(dr, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([wx, y0 + h + 0.12, wz]));
        b.add('gold', new THREE.ConeGeometry(0.08, 0.55, 6), this.mat4([wx, y0 + h + dr + 0.35, wz]));
      }
    }
    this.rectColliders.push({
      minX: spec.x - spec.width * 0.48,
      maxX: spec.x + spec.width * 0.48,
      minZ: spec.z - spec.depth * 0.48,
      maxZ: spec.z + spec.depth * 0.48,
    });
  }

  /**
   * Kapalıçarşı vaulted bazaar hall with real polygon footprint, domed lead spine,
   * warm glowing shop windows, and nostalgic striped Turkish shop awnings.
   */
  private addBazaarHall(b: MergedGeometryBuilder, spec: OsmBuildingSpec, awningMat: THREE.Material): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const h = Math.max(5.2, spec.height * 0.8);
    if (spec.polygon && spec.polygon.length >= 3) {
      b.add('wall', this.makePolygonExtrude(spec.polygon, h + 1.8, 0.16), this.mat4([0, y0 - 1.8, 0]));
    } else {
      b.add('wall', new THREE.BoxGeometry(spec.width, h + 1.8, spec.depth), this.mat4([spec.x, y0 + (h - 1.8) / 2, spec.z], spec.rotationY));
    }
    b.add('marble', new THREE.BoxGeometry(spec.width + 0.35, 0.32, spec.depth + 0.35), this.mat4([spec.x, y0 + h, spec.z], spec.rotationY));

    const longW = spec.width >= spec.depth;
    const span = longW ? spec.width : spec.depth;
    const thick = longW ? spec.depth : spec.width;
    const count = Math.max(2, Math.min(5, Math.floor(span / 4.2)));
    const dr = Math.min(2.2, thick * 0.4);
    const cos = Math.cos(spec.rotationY);
    const sin = Math.sin(spec.rotationY);
    for (let i = 0; i < count; i++) {
      const off = ((i + 0.5) / count - 0.5) * (span - 1.5);
      const lx = longW ? off : 0;
      const lz = longW ? 0 : off;
      const wx = spec.x + lx * cos + lz * sin;
      const wz = spec.z - lx * sin + lz * cos;
      b.add('leadDome', new THREE.SphereGeometry(dr, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), this.mat4([wx, y0 + h + 0.1, wz]));
    }

    // Nostalgic striped Turkish shop awning (`KUYUMCU` / `SAHAFLAR` / `HALI`) along facade
    const awW = Math.min(span * 0.72, 6.2);
    const awMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(awW, 0.12, 1.35)), awningMat);
    const ax = spec.x + (longW ? 0 : thick * 0.5 + 0.5) * cos + (longW ? thick * 0.5 + 0.5 : 0) * sin;
    const az = spec.z - (longW ? 0 : thick * 0.5 + 0.5) * sin + (longW ? thick * 0.5 + 0.5 : 0) * cos;
    awMesh.position.set(ax, y0 + 2.95, az);
    awMesh.rotation.y = spec.rotationY + (longW ? 0 : Math.PI / 2);
    awMesh.rotation.x = 0.28;
    awMesh.castShadow = true;
    this.group.add(awMesh);

    this.rectColliders.push({
      minX: spec.x - spec.width * 0.48,
      maxX: spec.x + spec.width * 0.48,
      minZ: spec.z - spec.depth * 0.48,
      maxZ: spec.z + spec.depth * 0.48,
    });
  }

  /**
   * Ottoman commercial han (Çuhacılar, Zincirli, Kürkçüler) with overhanging cornice,
   * glowing arched window rhythm, and corner lead cupolas.
   */
  private addOttomanHan(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const h = Math.max(6.4, spec.height * 0.85);
    if (spec.polygon && spec.polygon.length >= 3) {
      b.add('wall', this.makePolygonExtrude(spec.polygon, h + 1.8, 0.15), this.mat4([0, y0 - 1.8, 0]));
    } else {
      b.add('wall', new THREE.BoxGeometry(spec.width, h + 1.8, spec.depth), this.mat4([spec.x, y0 + (h - 1.8) / 2, spec.z], spec.rotationY));
    }
    b.add('marble', new THREE.BoxGeometry(spec.width + 0.4, 0.36, spec.depth + 0.4), this.mat4([spec.x, y0 + h, spec.z], spec.rotationY));
    b.add('roof', new THREE.ConeGeometry(Math.max(spec.width, spec.depth) * 0.72, 2.2, 4), this.mat4([spec.x, y0 + h + 1.25, spec.z], spec.rotationY + Math.PI / 4));

    const cos = Math.cos(spec.rotationY);
    const sin = Math.sin(spec.rotationY);
    for (const face of [-1, 1]) {
      const lx = 0;
      const lz = face * (spec.depth * 0.5 + 0.12);
      const wx = spec.x + lx * cos + lz * sin;
      const wz = spec.z - lx * sin + lz * cos;
      b.add('window', new THREE.PlaneGeometry(Math.min(1.6, spec.width * 0.25), 1.8), this.mat4([wx, y0 + h * 0.62, wz], spec.rotationY + (face > 0 ? 0 : Math.PI)));
    }
    this.rectColliders.push({
      minX: spec.x - spec.width * 0.48,
      maxX: spec.x + spec.width * 0.48,
      minZ: spec.z - spec.depth * 0.48,
      maxZ: spec.z + spec.depth * 0.48,
    });
  }

  /**
   * Secondary Kapalıçarşı gates (Beyazıt, Nuruosmaniye, Mahmutpaşa, Fesçiler) —
   * keeps central passage walkable!
   */
  private addBazaarSubGate(b: MergedGeometryBuilder, spec: OsmBuildingSpec): void {
    const y0 = getTerrainHeight(spec.x, spec.z);
    const h = Math.max(6.8, spec.height);
    const span = Math.max(6.8, spec.width);
    const d = Math.max(2.6, Math.min(4.2, spec.depth));
    const localToWorld = (lx: number, ly: number, lz: number, rx = 0, ry = 0): THREE.Matrix4 =>
      this.mat4([spec.x, y0, spec.z], spec.rotationY).multiply(this.mat4([lx, ly, lz], ry, rx));

    for (const sx of [-1, 1]) {
      const px = sx * (span * 0.36);
      b.add('wall', new THREE.BoxGeometry(2.2, h, d), localToWorld(px, h * 0.5 - 0.5, 0));
      b.add('marble', new THREE.BoxGeometry(2.45, 0.34, d + 0.3), localToWorld(px, h - 0.45, 0));
      b.add('leadDome', new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), localToWorld(px, h - 0.25, 0));
      const pWx = spec.x + px * Math.cos(spec.rotationY);
      const pWz = spec.z - px * Math.sin(spec.rotationY);
      this.circleColliders.push({ x: pWx, z: pWz, radius: 1.2 });
    }
    b.add('wall', new THREE.BoxGeometry(span, 1.85, d + 0.2), localToWorld(0, h - 1.15, 0));
    b.add('marble', new THREE.TorusGeometry(span * 0.24, 0.34, 8, 16, Math.PI), localToWorld(0, h - 3.6, 0));
    b.add('gold', new THREE.BoxGeometry(span * 0.34, 0.65, 0.22), localToWorld(0, h - 1.1, d * 0.5 + 0.14));
  }

  /**
   * Divanyolu Caddesi asphalt roadbed, curbs, twin steel T1 rails, overhead catenary poles
   * and animated nostalgic red-and-cream 2-car 2000s T1 Tram.
   */
  private buildDivanyoluTramway(
    mapData: OsmMapData,
    asphaltMat: THREE.Material,
    steelMat: THREE.Material,
    ironMat: THREE.Material,
    marbleMat: THREE.Material,
  ): void {
    const rawPath = mapData.tramPath && mapData.tramPath.length >= 2
      ? mapData.tramPath
      : mapData.roads.find((r) => r.kind === 'tram')?.points ?? [];
    if (rawPath.length < 2) return;

    this.tramPath = rawPath.map((p) => new THREE.Vector3(p.x, getTerrainHeight(p.x, p.z), p.z));
    this.tramCumLen = [0];
    this.tramTotalLen = 0;
    for (let i = 1; i < this.tramPath.length; i++) {
      this.tramTotalLen += this.tramPath[i].distanceTo(this.tramPath[i - 1]);
      this.tramCumLen.push(this.tramTotalLen);
    }
    this.tramDist = this.tramTotalLen * 0.44;

    const aveRoad = mapData.roads.find((r) => r.kind === 'avenue');
    const aveW = aveRoad ? aveRoad.width : 8.6;
    const gaugeHalf = 0.72;

    const segGeo = new THREE.BoxGeometry(1, 0.08, 1);
    const railGeo = new THREE.BoxGeometry(0.11, 0.12, 1);
    const curbGeo = new THREE.BoxGeometry(0.32, 0.2, 1);
    const tieGeo = new THREE.BoxGeometry(2.15, 0.06, 0.26);
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.1, 3.2));

    for (let i = 0; i < this.tramPath.length - 1; i++) {
      const a = this.tramPath[i];
      const c = this.tramPath[i + 1];
      const subSteps = Math.max(1, Math.ceil(a.distanceTo(c) / 8));
      for (let s = 0; s < subSteps; s++) {
        const t0 = s / subSteps;
        const t1 = (s + 1) / subSteps;
        const p0x = THREE.MathUtils.lerp(a.x, c.x, t0);
        const p0z = THREE.MathUtils.lerp(a.z, c.z, t0);
        const p1x = THREE.MathUtils.lerp(a.x, c.x, t1);
        const p1z = THREE.MathUtils.lerp(a.z, c.z, t1);
        const mx = (p0x + p1x) * 0.5;
        const mz = (p0z + p1z) * 0.5;
        const my = getTerrainHeight(mx, mz);
        const dx = p1x - p0x;
        const dz = p1z - p0z;
        const len = Math.hypot(dx, dz) + 0.18;
        const yaw = Math.atan2(dx, dz);
        const nx = Math.cos(yaw);
        const nz = -Math.sin(yaw);

        const roadMesh = new THREE.Mesh(this.trackGeo(segGeo.clone()), asphaltMat);
        roadMesh.scale.set(aveW, 1, len);
        roadMesh.position.set(mx, my + 0.05, mz);
        roadMesh.rotation.y = yaw;
        roadMesh.receiveShadow = true;
        this.group.add(roadMesh);

        // Pale stone curbs flanking Divanyolu avenue
        for (const side of [-1, 1]) {
          const curb = new THREE.Mesh(this.trackGeo(curbGeo.clone()), marbleMat);
          curb.scale.set(1, 1, len);
          curb.position.set(mx + nx * side * (aveW * 0.5 + 0.12), my + 0.1, mz + nz * side * (aveW * 0.5 + 0.12));
          curb.rotation.y = yaw;
          curb.receiveShadow = true;
          this.group.add(curb);
        }

        // Twin gleaming steel T1 tram rails
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(this.trackGeo(railGeo.clone()), steelMat);
          rail.scale.set(1, 1, len);
          rail.position.set(mx + nx * side * gaugeHalf, my + 0.12, mz + nz * side * gaugeHalf);
          rail.rotation.y = yaw;
          this.group.add(rail);
        }

        // Wooden/concrete sleepers spaced along the tramway
        const tieCount = Math.max(1, Math.floor(len / 2.2));
        for (let k = 0; k < tieCount; k++) {
          const ft = (k + 0.5) / tieCount;
          const tx = THREE.MathUtils.lerp(p0x, p1x, ft);
          const tz = THREE.MathUtils.lerp(p0z, p1z, ft);
          const tie = new THREE.Mesh(this.trackGeo(tieGeo.clone()), ironMat);
          tie.position.set(tx, getTerrainHeight(tx, tz) + 0.09, tz);
          tie.rotation.y = yaw;
          this.group.add(tie);
        }

        // Overhead catenary poles every ~16m along north edge of Divanyolu
        if ((i + s) % 2 === 0 && Math.abs(mx) > 7) {
          const px = mx - nx * (aveW * 0.52);
          const pz = mz - nz * (aveW * 0.52);
          const py = getTerrainHeight(px, pz);
          const pole = new THREE.Mesh(poleGeo, ironMat);
          pole.position.set(px, py + 3.1, pz);
          pole.castShadow = true;
          this.group.add(pole);
          const arm = new THREE.Mesh(armGeo, ironMat);
          arm.position.set(px + nx * 1.5, py + 5.95, pz + nz * 1.5);
          arm.rotation.y = yaw + Math.PI / 2;
          this.group.add(arm);
        }
      }
    }
    segGeo.dispose();
    railGeo.dispose();
    curbGeo.dispose();
    tieGeo.dispose();

    // Thin overhead trolley contact wire
    const wirePts = this.tramPath.map((p) => new THREE.Vector3(p.x, p.y + 5.85, p.z));
    const wireGeo = this.trackGeo(new THREE.BufferGeometry().setFromPoints(wirePts));
    const wireMat = this.trackMat(new THREE.LineBasicMaterial({ color: 0x22201e }));
    this.group.add(new THREE.Line(wireGeo, wireMat));

    // Articulated 2-car nostalgic red-and-cream 2000s T1 Tram
    const sideTex = this.trackTex(createTramLiveryTexture());
    const frontTex = this.trackTex(createTramFrontTexture());
    const sideMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: sideTex,
      emissiveMap: sideTex,
      emissive: 0xffb347,
      emissiveIntensity: 0.35,
      roughness: 0.42,
      metalness: 0.25,
    }));
    const frontMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: frontTex,
      emissiveMap: frontTex,
      emissive: 0xffcc66,
      emissiveIntensity: 0.38,
      roughness: 0.4,
      metalness: 0.25,
    }));
    const roofMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.68, metalness: 0.22 }));
    const bogieMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.72, metalness: 0.5 }));
    const carMats = [sideMat, sideMat, roofMat, bogieMat, frontMat, frontMat];

    const tram = new THREE.Group();
    tram.name = 't1TramwayCar';
    const carLen = 6.2;
    const carW = 2.28;
    const carH = 2.95;

    for (const sz of [-1, 1]) {
      const car = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(carW, carH, carLen)), carMats);
      car.position.set(0, 1.92, sz * 3.55);
      car.castShadow = true;
      car.receiveShadow = true;
      tram.add(car);
      // Bogie undercarriage
      const bogie = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.75, 0.48, 4.2)), bogieMat);
      bogie.position.set(0, 0.36, sz * 3.55);
      tram.add(bogie);
      // Roof HVAC unit
      const hvac = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.35, 0.32, 1.9)), roofMat);
      hvac.position.set(0, 3.55, sz * 3.55);
      tram.add(hvac);
      // Subtle headlight glow sprites
      for (const sx of [-0.65, 0.65]) {
        const hl = new THREE.Sprite(this.trackMat(new THREE.SpriteMaterial({
          map: this.glowSpriteTex,
          color: 0xffe4a0,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })));
        hl.position.set(sx, 1.15, sz * 6.78);
        hl.scale.setScalar(1.35);
        tram.add(hl);
      }
    }
    // Accordion articulation bellows joining the two cars
    const bellows = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.96, 2.65, 0.96)), bogieMat);
    bellows.position.set(0, 1.88, 0);
    tram.add(bellows);
    // Diamond pantograph rising from lead car roof to contact wire
    const pBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.14, 1.1)), ironMat);
    pBase.position.set(0, 3.48, 1.9);
    tram.add(pBase);
    for (const ang of [0.55, -0.55]) {
      const strut = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 2.25, 0.06)), steelMat);
      strut.position.set(0, 4.55, 1.9 + Math.sin(ang) * 0.4);
      strut.rotation.x = ang;
      tram.add(strut);
    }
    const collector = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.35, 0.06, 0.14)), steelMat);
    collector.position.set(0, 5.65, 1.9);
    tram.add(collector);

    this.group.add(tram);
    this.tramGroup = tram;
    this.positionTramAtDistance(this.tramDist);
  }

  private sampleTramPath(dist: number): { pos: THREE.Vector3; yaw: number } {
    const d = Math.max(0, Math.min(this.tramTotalLen, dist));
    let seg = 0;
    while (seg < this.tramCumLen.length - 2 && this.tramCumLen[seg + 1] < d) {
      seg++;
    }
    const segLen = Math.max(0.001, this.tramCumLen[seg + 1] - this.tramCumLen[seg]);
    const t = (d - this.tramCumLen[seg]) / segLen;
    const a = this.tramPath[seg];
    const b = this.tramPath[seg + 1];
    const x = THREE.MathUtils.lerp(a.x, b.x, t);
    const z = THREE.MathUtils.lerp(a.z, b.z, t);
    return {
      pos: new THREE.Vector3(x, getTerrainHeight(x, z), z),
      yaw: Math.atan2(b.x - a.x, b.z - a.z),
    };
  }

  private positionTramAtDistance(dist: number): void {
    if (!this.tramGroup || this.tramPath.length < 2) return;
    const s = this.sampleTramPath(dist);
    this.tramGroup.position.set(s.pos.x, s.pos.y + 0.08, s.pos.z);
    this.tramGroup.rotation.y = s.yaw;
  }

  /**
   * Builds authentic 2000s Istanbul street-life props from `mapData.props`.
   */
  private buildIstanbul2000sProps(
    props: OsmPropAnchor[],
    ironMat: THREE.Material,
    woodMat: THREE.Material,
    marbleMat: THREE.Material,
    redGlassMat: THREE.Material,
    taxiYellowMat: THREE.Material,
    pttBlueMat: THREE.Material,
    greenBinMat: THREE.Material,
    goldMat: THREE.Material,
  ): void {
    const taxiSideTex = this.trackTex(createTaxiSideTexture());
    const taxiSignTex = this.trackTex(createTaxiSignTexture());
    const pttTex = this.trackTex(createPttBoothTexture());
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xaad0df,
      transparent: true,
      opacity: 0.36,
      roughness: 0.14,
      metalness: 0.35,
    }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x181716, roughness: 0.88 }));
    const simitMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xc27b2b, roughness: 0.78 }));
    const taxiSideMat = this.trackMat(new THREE.MeshStandardMaterial({ map: taxiSideTex, roughness: 0.38, metalness: 0.25 }));
    const taxiSignMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: taxiSignTex,
      emissiveMap: taxiSignTex,
      emissive: 0xffd25a,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }));
    const pttHeaderMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: pttTex,
      emissiveMap: pttTex,
      emissive: 0xffcc44,
      emissiveIntensity: 0.4,
      roughness: 0.42,
    }));
    const tableClothMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x992b28, roughness: 0.88 }));

    for (const p of props) {
      if (p.kind === 'tram_car') continue;
      const y = getTerrainHeight(p.x, p.z);
      const grp = new THREE.Group();
      grp.position.set(p.x, y, p.z);
      grp.rotation.y = p.rotationY;

      if (p.kind === 'street_sign') {
        const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 3.25, 6)), ironMat);
        pole.position.y = 1.62;
        pole.castShadow = true;
        grp.add(pole);
        const signTex = this.trackTex(createStreetSignTexture(p.label ?? 'SURİÇİ', 'blue'));
        const signMat = this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.25 }));
        const plate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.78, 0.46, 0.07)), signMat);
        plate.position.set(0.75, 2.98, 0);
        plate.castShadow = true;
        grp.add(plate);
      } else if (p.kind === 'simit_cart') {
        // Classic red-framed glass Simitçi Arabası with stacked golden sesame simits
        const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.48, 0.72, 0.9)), redGlassMat);
        body.position.y = 0.74;
        body.castShadow = true;
        grp.add(body);
        const vitrine = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.42, 0.62, 0.84)), glassMat);
        vitrine.position.y = 1.4;
        grp.add(vitrine);
        const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.56, 0.1, 0.98)), redGlassMat);
        roof.position.y = 1.75;
        grp.add(roof);
        for (const sx of [-0.42, 0, 0.42]) {
          for (let k = 0; k < 4; k++) {
            const simit = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.11, 0.032, 6, 12)), simitMat);
            simit.position.set(sx, 1.18 + k * 0.075, (k % 2 - 0.5) * 0.18);
            simit.rotation.x = Math.PI / 2;
            grp.add(simit);
          }
        }
        for (const wx of [-0.62, 0.62]) {
          for (const wz of [-0.48, 0.48]) {
            const wheel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10)), tireMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(wx, 0.24, wz);
            grp.add(wheel);
          }
        }
        this.circleColliders.push({ x: p.x, z: p.z, radius: 0.88 });
      } else if (p.kind === 'taxi') {
        // Classic 2000s yellow Istanbul Tofaş/sedan taxi with checker stripe & roof TAKSİ box
        const lowerMats = [taxiSideMat, taxiSideMat, taxiYellowMat, tireMat, taxiYellowMat, taxiYellowMat];
        const lower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.1, 0.78, 1.78)), lowerMats);
        lower.position.y = 0.68;
        lower.castShadow = true;
        lower.receiveShadow = true;
        grp.add(lower);
        const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.15, 0.64, 1.56)), taxiYellowMat);
        cabin.position.set(-0.18, 1.36, 0);
        cabin.castShadow = true;
        grp.add(cabin);
        const wind = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.22, 0.42, 1.58)), glassMat);
        wind.position.set(-0.18, 1.34, 0);
        grp.add(wind);
        const taxiSign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.62)), taxiSignMat);
        taxiSign.position.set(-0.12, 1.78, 0);
        grp.add(taxiSign);
        for (const wx of [-1.25, 1.25]) {
          for (const wz of [-0.88, 0.88]) {
            const w = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10)), tireMat);
            w.rotation.x = Math.PI / 2;
            w.position.set(wx, 0.32, wz);
            grp.add(w);
          }
        }
        // Subtle glowing headlights
        for (const wz of [-0.55, 0.55]) {
          const lamp = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.1, 0.16, 0.26)),
            this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffd27a, emissiveIntensity: 1.5 })),
          );
          lamp.position.set(2.05, 0.72, wz);
          grp.add(lamp);
        }
        this.circleColliders.push({ x: p.x, z: p.z, radius: 1.55 });
      } else if (p.kind === 'ptt_booth') {
        // Nostalgic blue-yellow PTT Telefon Kulübesi
        const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.12, 0.18, 1.12)), pttBlueMat);
        base.position.y = 0.09;
        grp.add(base);
        const shell = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.98, 2.05, 0.98)), glassMat);
        shell.position.y = 1.18;
        grp.add(shell);
        for (const sx of [-0.46, 0.46]) {
          for (const sz of [-0.46, 0.46]) {
            const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 2.15, 0.08)), pttBlueMat);
            post.position.set(sx, 1.18, sz);
            post.castShadow = true;
            grp.add(post);
          }
        }
        const cap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.18, 0.38, 1.18)), pttHeaderMat);
        cap.position.y = 2.4;
        cap.castShadow = true;
        grp.add(cap);
        this.circleColliders.push({ x: p.x, z: p.z, radius: 0.72 });
      } else if (p.kind === 'iett_stop') {
        // Classic 2000s İETT T1 tram shelter + blue-white stop signage
        const back = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 2.25, 0.12)), glassMat);
        back.position.set(0, 1.25, -0.78);
        grp.add(back);
        const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.5, 0.16, 1.95)), pttBlueMat);
        roof.position.set(0, 2.55, 0);
        roof.castShadow = true;
        grp.add(roof);
        for (const sx of [-1.95, 1.95]) {
          const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 2.55, 6)), ironMat);
          post.position.set(sx, 1.28, -0.75);
          grp.add(post);
        }
        const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 0.14, 0.56)), woodMat);
        bench.position.set(0, 0.52, -0.35);
        grp.add(bench);
        const stopTex = this.trackTex(createIettSignTexture(p.label ?? 'DİVANYOLU'));
        const signMat = this.trackMat(new THREE.MeshStandardMaterial({ map: stopTex, roughness: 0.38 }));
        const signPole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 3.1, 6)), ironMat);
        signPole.position.set(2.55, 1.55, 0.15);
        grp.add(signPole);
        const signBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.72, 0.12)), signMat);
        signBox.position.set(2.55, 2.85, 0.15);
        grp.add(signBox);
      } else if (p.kind === 'tea_corner') {
        // Cozy Istanbul Çay Ocağı low table + wooden tabure stools + brass semaver
        const table = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 12)), tableClothMat);
        table.position.y = 0.58;
        table.castShadow = true;
        grp.add(table);
        const tLeg = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 0.58, 6)), ironMat);
        tLeg.position.y = 0.29;
        grp.add(tLeg);
        const semaver = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.44, 10)), goldMat);
        semaver.position.set(0, 0.84, 0);
        grp.add(semaver);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.4;
          const stool = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.36)), woodMat);
          stool.position.set(Math.cos(a) * 0.92, 0.17, Math.sin(a) * 0.92);
          stool.castShadow = true;
          grp.add(stool);
        }
      } else if (p.kind === 'trash_bin') {
        const stand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6)), ironMat);
        stand.position.y = 0.48;
        grp.add(stand);
        const drum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.62, 8)), greenBinMat);
        drum.position.y = 0.72;
        drum.castShadow = true;
        grp.add(drum);
        const lip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 8)), marbleMat);
        lip.position.y = 1.04;
        grp.add(lip);
      }

      this.group.add(grp);
    }
  }

  private addDistantSkyline(b: MergedGeometryBuilder): void {
    // Subtle far-north minarets behind real GeoJSON mosques (7-hills Istanbul depth)
    const farMinarets: Array<[number, number, number]> = [
      [-68, -98, 28],
      [-42, -104, 32],
      [44, -104, 31],
      [72, -98, 27],
    ];
    for (const [mx, mz, mh] of farMinarets) {
      const my = getTerrainHeight(mx, mz);
      b.add('wall', new THREE.CylinderGeometry(0.85, 1.32, mh, 10), this.mat4([mx, my + mh / 2, mz]));
      b.add('marble', new THREE.CylinderGeometry(1.42, 1.24, 0.56, 10), this.mat4([mx, my + mh * 0.74, mz]));
      b.add('leadDome', new THREE.ConeGeometry(0.88, 5.4, 10), this.mat4([mx, my + mh + 2.7, mz]));
    }

    // Iconic Marmara / Bosphorus South Skyline (Kız Kulesi, Galata Kulesi & Boğaziçi Köprüsü)
    // 1. Kız Kulesi (Maiden's Tower) on rocky islet
    const kzX = 48;
    const kzZ = SHORELINE_Z + 72;
    b.add('wall', new THREE.CylinderGeometry(6.8, 8.8, 2.2, 10), this.mat4([kzX, 0.1, kzZ]));
    b.add('plasterCream', new THREE.BoxGeometry(8.2, 4.4, 8.2), this.mat4([kzX, 3.0, kzZ], 0.3));
    b.add('plasterCream', new THREE.CylinderGeometry(2.1, 2.45, 9.6, 8), this.mat4([kzX, 9.4, kzZ]));
    b.add('roof', new THREE.ConeGeometry(2.6, 3.8, 8), this.mat4([kzX, 15.8, kzZ]));
    b.add('gold', new THREE.CylinderGeometry(0.08, 0.12, 1.6, 6), this.mat4([kzX, 18.2, kzZ]));

    // 2. Galata Kulesi conical Genoese stone silhouette across the Golden Horn / north-west horizon
    const gkX = -76;
    const gkZ = SHORELINE_Z + 114;
    b.add('wall', new THREE.CylinderGeometry(3.8, 4.5, 22, 12), this.mat4([gkX, 10.5, gkZ]));
    b.add('marble', new THREE.CylinderGeometry(4.35, 3.9, 1.2, 12), this.mat4([gkX, 21.8, gkZ]));
    b.add('leadDome', new THREE.ConeGeometry(4.1, 9.5, 12), this.mat4([gkX, 27.1, gkZ]));
    b.add('gold', new THREE.CylinderGeometry(0.1, 0.18, 2.4, 6), this.mat4([gkX, 32.8, gkZ]));

    // 3. Boğaziçi Köprüsü (Bosphorus Suspension Bridge) silhouette along far horizon
    const brZ = SHORELINE_Z + 118;
    const deckY = 14.5;
    b.add('iron', new THREE.BoxGeometry(195, 1.3, 4.2), this.mat4([12, deckY, brZ]));
    const towerXs = [-42, 66];
    for (const tx of towerXs) {
      for (const dz of [-2.2, 2.2]) {
        b.add('marble', new THREE.BoxGeometry(1.9, 34, 1.8), this.mat4([tx, 16.5, brZ + dz]));
      }
      b.add('marble', new THREE.BoxGeometry(1.6, 1.5, 5.4), this.mat4([tx, 23, brZ]));
      b.add('marble', new THREE.BoxGeometry(1.6, 1.5, 5.4), this.mat4([tx, 31, brZ]));
      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.65, 8, 8)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 })),
      );
      beacon.position.set(tx, 34.4, brZ);
      this.group.add(beacon);
      this.bridgeBeacons.push(beacon);
    }
    // Parabolic main suspension cables + deck lamps
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-85, deckY, brZ),
      new THREE.Vector3(-42, 33.2, brZ),
      new THREE.Vector3(12, deckY + 2.2, brZ),
      new THREE.Vector3(66, 33.2, brZ),
      new THREE.Vector3(108, deckY, brZ),
    ]);
    const cableMesh = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(cableCurve, 32, 0.28, 6, false)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xd8cdb8 })),
    );
    this.group.add(cableMesh);
    for (let x = -72; x <= 96; x += 14) {
      const lamp = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.35, 6, 6)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffd584 })),
      );
      lamp.position.set(x, deckY + 1.15, brZ - 2.1);
      this.group.add(lamp);
    }
  }

  private addBosphorusCoast(b: MergedGeometryBuilder): void {
    // Wet quay stone wall along Marmara/Bosphorus shore + marble coping edge
    b.add('wall', new THREE.BoxGeometry(WORLD_SIZE, 2.4, 4.6), this.mat4([0, -0.4, SHORELINE_Z - 1.2]));
    b.add('marble', new THREE.BoxGeometry(WORLD_SIZE, 0.34, 4.85), this.mat4([0, 0.82, SHORELINE_Z - 1.2]));

    // Wooden pier extending over water with crossbeams, pilings & mooring bollards
    b.add('wood', new THREE.BoxGeometry(8.8, 0.48, 22.5), this.mat4([0, 0.58, SHORELINE_Z + 9.2]));
    for (let z = SHORELINE_Z + 0.5; z <= SHORELINE_Z + 19.5; z += 5.5) {
      for (const sx of [-4.05, 4.05]) {
        b.add('wood', new THREE.CylinderGeometry(0.28, 0.34, 3.8, 8), this.mat4([sx, 0.1, z]));
        b.add('iron', new THREE.CylinderGeometry(0.32, 0.32, 0.22, 8), this.mat4([sx, 1.25, z]));
      }
      b.add('wood', new THREE.BoxGeometry(9.2, 0.26, 0.42), this.mat4([0, 0.32, z]));
    }
  }

  private buildCoastalSea(
    woodMat: THREE.Material,
    bannerMat: THREE.Material,
  ): THREE.ShaderMaterial {
    // Custom animated Marmara / Bosphorus water shader with dual normals, Fresnel sky reflection,
    // solar glint path (yakamoz), lapping shoreline foam & FogExp2 integration
    const seaGeo = this.trackGeo(new THREE.PlaneGeometry(WORLD_SIZE + 220, 155, 64, 28));
    seaGeo.rotateX(-Math.PI / 2);

    const seaMat = this.trackMat(new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNormalMap: { value: this.waterNormalTex },
        uDeepColor: { value: new THREE.Color(0x0c2b3c) },
        uShallowColor: { value: new THREE.Color(0x1f5a6c) },
        uSkyHorizonColor: { value: new THREE.Color(0xdba06b) },
        uSunColor: { value: new THREE.Color(0xffdba2) },
        uSunDir: { value: new THREE.Vector3(0.58, 0.27, -0.77).normalize() },
        uFoamColor: { value: new THREE.Color(0xe6dec8) },
        uFogColor: { value: new THREE.Color(0xd29768) },
        uFogDensity: { value: 0.0068 },
        uShoreZ: { value: SHORELINE_Z },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          float w = sin(wp.x * 0.14 + uTime * 1.1) * 0.08
                  + cos(wp.z * 0.21 - uTime * 0.85) * 0.06
                  + sin((wp.x + wp.z) * 0.34 + uTime * 1.6) * 0.03;
          wp.y += w;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uNormalMap;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uFoamColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uShoreZ;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec2 uv1 = vWorldPos.xz * 0.042 + vec2(uTime * 0.022, uTime * 0.008);
          vec2 uv2 = vWorldPos.xz * 0.071 + vec2(-uTime * 0.015, uTime * 0.019);
          vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
          vec3 N = normalize(vec3((n1.x + n2.x) * 0.38, 1.0, (n1.y + n2.y) * 0.38));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(max(0.0, 1.0 - max(dot(N, V), 0.0)), 3.6);
          fresnel = clamp(fresnel * 0.88 + 0.08, 0.0, 0.92);

          float distShore = max(0.0, vWorldPos.z - (uShoreZ - 0.5));
          float shallowMask = exp(-distShore * 0.07);
          vec3 waterBase = mix(uDeepColor, uShallowColor, shallowMask);
          vec3 col = mix(waterBase, uSkyHorizonColor * 0.92, fresnel);

          // Shimmering Bosphorus sun/moon glint path (yakamoz)
          vec3 L = normalize(vec3(uSunDir.x, max(0.18, uSunDir.y), uSunDir.z));
          vec3 H = normalize(L + V);
          float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.25;
          float specSharp = pow(max(dot(N, H), 0.0), 160.0) * 1.15;
          col += uSunColor * (specBroad + specSharp);

          // Animated shoreline foam lapping against the quay stone wall & pier pilings
          float foamWave = sin(vWorldPos.x * 0.35 + uTime * 1.8) * 0.45
                         + cos(vWorldPos.x * 0.82 - uTime * 1.3) * 0.25;
          float shoreFoam = exp(-max(0.0, distShore - 1.2 + foamWave) * 0.85);
          float pierDist = max(abs(vWorldPos.x) - 4.2, 0.0);
          float pierFoam = (vWorldPos.z > uShoreZ - 1.0 && vWorldPos.z < uShoreZ + 20.5)
            ? exp(-pierDist * 1.9) * (0.45 + 0.55 * sin(uTime * 2.2 + vWorldPos.z * 0.9))
            : 0.0;
          float foamNoise = smoothstep(0.32, 0.72, n1.x * 0.5 + n2.y * 0.5 + 0.5);
          float foam = clamp((shoreFoam * 0.85 + pierFoam * 0.45) * (0.55 + 0.45 * foamNoise), 0.0, 0.88);
          col = mix(col, uFoamColor, foam);

          // Native exponential distance fog matching scene.fog
          float fogDist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * fogDist * fogDist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }));

    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(0, -0.32, SHORELINE_Z + 72);
    sea.name = 'marmaraSea';
    this.group.add(sea);

    // Far Anatolian hill silhouette across the strait (layered gently instead of a single flat box)
    const farShoreMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x524b50 }));
    const farHillDefs: Array<[number, number, number, number, number]> = [
      [-95, 6.2, SHORELINE_Z + 132, 160, 14],
      [15, 8.8, SHORELINE_Z + 138, 190, 19],
      [115, 5.8, SHORELINE_Z + 130, 140, 13],
    ];
    for (const [fx, fy, fz, fw, fh] of farHillDefs) {
      const hill = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(fw, fh, 22)), farShoreMat);
      hill.position.set(fx, fy, fz);
      this.group.add(hill);
    }

    // 3 bobbing traditional wooden Ottoman kayık / fishing boats near the pier
    const boatConfigs: Array<{ x: number; z: number; rotY: number; scale: number; phase: number }> = [
      { x: -13.5, z: SHORELINE_Z + 11.5, rotY: 0.42, scale: 1.0, phase: 0.0 },
      { x: 14.0, z: SHORELINE_Z + 15.5, rotY: -0.58, scale: 1.12, phase: 2.1 },
      { x: 29.0, z: SHORELINE_Z + 10.5, rotY: 0.18, scale: 0.92, phase: 4.3 },
    ];
    const hullTrimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2a4d5c, roughness: 0.72 }));

    for (const cfg of boatConfigs) {
      const grp = new THREE.Group();
      grp.position.set(cfg.x, -0.05, cfg.z);
      grp.rotation.y = cfg.rotY;
      grp.scale.setScalar(cfg.scale);

      const hull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.75, 0.72, 4.9)), woodMat);
      hull.position.y = 0.25;
      hull.castShadow = true;
      grp.add(hull);
      // Tapered curved bow & stern
      for (const sz of [-1, 1]) {
        const tip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.95, 1.6, 4)), woodMat);
        tip.rotation.x = sz * Math.PI * 0.5;
        tip.rotation.y = Math.PI * 0.25;
        tip.scale.set(0.9, 1.0, 0.45);
        tip.position.set(0, 0.42, sz * 3.1);
        grp.add(tip);
      }
      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.88, 0.16, 4.7)), hullTrimMat);
      trim.position.y = 0.56;
      grp.add(trim);
      // Small mast, rolled crimson awning & warm bow lantern
      const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 6)), woodMat);
      mast.position.set(0, 2.1, -0.3);
      grp.add(mast);
      const boom = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6)), woodMat);
      boom.rotation.z = Math.PI * 0.5;
      boom.position.set(0, 3.15, -0.3);
      grp.add(boom);
      const sail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.0, 0.28, 0.28)), bannerMat);
      sail.position.set(0, 3.05, -0.3);
      grp.add(sail);

      // Warm glowing bow lantern
      const lanternPos = new THREE.Vector3(0, 1.15, 2.65);
      const lBulb = new THREE.Mesh(
        this.trackGeo(new THREE.OctahedronGeometry(0.14, 0)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0xffe29c, emissive: 0xffa63a, emissiveIntensity: 2.1 })),
      );
      lBulb.position.copy(lanternPos);
      grp.add(lBulb);
      const lHalo = new THREE.Sprite(this.trackMat(new THREE.SpriteMaterial({
        map: this.glowSpriteTex,
        color: 0xffaa44,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })));
      lHalo.position.copy(lanternPos);
      lHalo.scale.setScalar(1.35);
      grp.add(lHalo);

      this.group.add(grp);
      this.boats.push({ group: grp, baseY: -0.05, baseRotY: cfg.rotY, phase: cfg.phase });
    }

    // Cruising classic white-and-yellow Şehir Hatları Bosphorus vapur offshore
    const vapurTex = this.trackTex(createVapurSideTexture());
    const vapurSideMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: vapurTex,
      emissiveMap: vapurTex,
      emissive: 0xffd27a,
      emissiveIntensity: 0.32,
      roughness: 0.45,
    }));
    const vapurWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xebe6da, roughness: 0.5 }));
    const vapurYellowMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe3b124, roughness: 0.42 }));
    const vapurBlackMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 }));
    const vapurWakeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xe8e2d2, transparent: true, opacity: 0.34, depthWrite: false }));

    const vapur = new THREE.Group();
    vapur.name = 'sehirHatlariVapur';
    const vHullMats = [vapurSideMat, vapurSideMat, vapurWhiteMat, vapurBlackMat, vapurWhiteMat, vapurWhiteMat];
    const vBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.5, 4.4, 4.4)), vHullMats);
    vBody.position.y = 2.0;
    vapur.add(vBody);
    for (const sx of [-1, 1]) {
      const prow = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(2.8, 4.2, 4)), vapurWhiteMat);
      prow.rotation.z = -sx * Math.PI * 0.5;
      prow.rotation.x = Math.PI * 0.25;
      prow.position.set(sx * 9.8, 1.5, 0);
      vapur.add(prow);
    }
    const bridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 1.8, 3.6)), vapurWhiteMat);
    bridge.position.set(2.2, 5.0, 0);
    vapur.add(bridge);
    const funnel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.68, 0.82, 3.2, 10)), vapurYellowMat);
    funnel.position.set(-1.6, 5.6, 0);
    vapur.add(funnel);
    const funnelCap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 0.65, 10)), vapurBlackMat);
    funnelCap.position.set(-1.6, 7.1, 0);
    vapur.add(funnelCap);
    const wake = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(24, 3.6)), vapurWakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(-16, 0.06, 0);
    vapur.add(wake);

    vapur.position.set(this.vapurX, -0.15, this.vapurBaseZ);
    this.group.add(vapur);
    this.vapurGroup = vapur;

    return seaMat;
  }

  private buildInstancedProps(
    atmosphere: AtmosphereSystem,
    ironMat: THREE.Material,
    woodMat: THREE.Material,
    marbleMat: THREE.Material,
    bannerMat: THREE.Material,
  ): void {
    // 1. Multi-tiered Mediterranean Cypress Trees (Selvi) with rich per-instance foliage hues
    const treePositions: Array<[number, number, number]> = [];
    for (let i = 0; i < 78; i++) {
      const angle = (i / 78) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 33 + ((i * 19) % 58);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.abs(x) < SAFE_ZONE_HALF + 5 && Math.abs(z) < SAFE_ZONE_HALF + 5) continue;
      if (z > SHORELINE_Z - 8) continue;
      if (Math.abs(x) < 7 && z > 20 && z < 82) continue;
      treePositions.push([x, z, 0.8 + ((i * 37) % 10) * 0.085]);
    }

    const trunkMesh = new THREE.InstancedMesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.3, 2.5, 7)), woodMat, treePositions.length);
    const tierMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
    const tier1 = new THREE.InstancedMesh(this.trackGeo(new THREE.ConeGeometry(1.22, 4.7, 9)), tierMat, treePositions.length);
    const tier2 = new THREE.InstancedMesh(this.trackGeo(new THREE.ConeGeometry(0.92, 4.3, 9)), tierMat, treePositions.length);
    const tier3 = new THREE.InstancedMesh(this.trackGeo(new THREE.ConeGeometry(0.56, 3.4, 9)), tierMat, treePositions.length);
    trunkMesh.castShadow = true;
    tier1.castShadow = true;
    tier2.castShadow = true;
    tier1.receiveShadow = true;
    tier2.receiveShadow = true;

    const palette = [
      new THREE.Color(0x23381f),
      new THREE.Color(0x2d4524),
      new THREE.Color(0x1f301c),
      new THREE.Color(0x3a4d29),
    ];

    treePositions.forEach(([x, z, s], idx) => {
      const y = getTerrainHeight(x, z);
      const tilt = ((idx % 5) - 2) * 0.018;
      this.dummy.position.set(x, y + 1.0 * s, z);
      this.dummy.scale.setScalar(s);
      this.dummy.rotation.set(tilt, idx * 1.1, -tilt * 0.6);
      this.dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, this.dummy.matrix);

      this.dummy.position.set(x, y + 3.6 * s, z);
      this.dummy.updateMatrix();
      tier1.setMatrixAt(idx, this.dummy.matrix);
      tier1.setColorAt(idx, palette[idx % palette.length]);

      this.dummy.position.set(x, y + 5.6 * s, z);
      this.dummy.updateMatrix();
      tier2.setMatrixAt(idx, this.dummy.matrix);
      tier2.setColorAt(idx, palette[(idx + 1) % palette.length]);

      this.dummy.position.set(x, y + 7.3 * s, z);
      this.dummy.updateMatrix();
      tier3.setMatrixAt(idx, this.dummy.matrix);
      tier3.setColorAt(idx, palette[(idx + 2) % palette.length]);
    });
    if (tier1.instanceColor) tier1.instanceColor.needsUpdate = true;
    if (tier2.instanceColor) tier2.instanceColor.needsUpdate = true;
    if (tier3.instanceColor) tier3.instanceColor.needsUpdate = true;
    this.group.add(trunkMesh, tier1, tier2, tier3);

    // 2. Sculpted Ottoman Plane Trees (Çınar) framing the outer plaza corners
    const cinarSpots: Array<[number, number, number]> = [
      [-28.5, -24, 1.05],
      [29.0, -23, 1.12],
      [-30.5, 22, 0.95],
      [30.5, 20, 1.0],
    ];
    const cinarLeafMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4d26, roughness: 0.92 }));
    for (const [cx, cz, s] of cinarSpots) {
      if (this.rectColliders.some((rc) => cx >= rc.minX - 2.2 && cx <= rc.maxX + 2.2 && cz >= rc.minZ - 2.2 && cz <= rc.maxZ + 2.2)) continue;
      if (this.circleColliders.some((cc) => Math.hypot(cx - cc.x, cz - cc.z) < cc.radius + 2.2)) continue;
      const cy = getTerrainHeight(cx, cz);
      const t = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.42 * s, 0.68 * s, 4.2 * s, 8)), woodMat);
      t.position.set(cx, cy + 1.9 * s, cz);
      t.castShadow = true;
      this.group.add(t);
      const puffs: Array<[number, number, number, number]> = [
        [0, 4.8, 0, 2.3],
        [-1.3, 4.4, 0.9, 1.65],
        [1.4, 4.3, -0.8, 1.75],
        [0.4, 5.7, 0.5, 1.6],
      ];
      for (const [px, py, pz, pr] of puffs) {
        const crown = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(pr * s, 1)), cinarLeafMat);
        crown.scale.set(1.15, 0.82, 1.12);
        crown.position.set(cx + px * s, cy + py * s, cz + pz * s);
        crown.castShadow = true;
        crown.receiveShadow = true;
        this.group.add(crown);
      }
    }

    // 3. Ornate wrought-iron street lanterns with selective-bloom warm flames & halos
    const lanternCoords: Array<[number, number]> = [
      [-8.5, 12],
      [8.5, 12],
      [-12.5, 0],
      [12.5, 0],
      [-8.5, -14],
      [8.5, -14],
    ];
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.125, 3.85, 8));
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.48, 0.54, 0.48));
    const capGeo = this.trackGeo(new THREE.ConeGeometry(0.38, 0.36, 6));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.08, 0.08));
    for (const [lx, lz] of lanternCoords) {
      const ly = getTerrainHeight(lx, lz);
      const base = new THREE.Mesh(baseGeo, marbleMat);
      base.position.set(lx, ly + 0.25, lz);
      base.castShadow = true;
      this.group.add(base);
      const pole = new THREE.Mesh(poleGeo, ironMat);
      pole.position.set(lx, ly + 2.15, lz);
      pole.castShadow = true;
      this.group.add(pole);

      const dir = lx < 0 ? 1 : -1;
      const arm = new THREE.Mesh(armGeo, ironMat);
      arm.position.set(lx + dir * 0.26, ly + 4.02, lz);
      this.group.add(arm);

      const pivot = new THREE.Group();
      pivot.position.set(lx + dir * 0.5, ly + 4.0, lz);
      const cap = new THREE.Mesh(capGeo, ironMat);
      cap.position.y = -0.18;
      pivot.add(cap);
      this.group.add(pivot);
      this.swayLanterns.push({ pivot, phase: lx * 0.3 + lz * 0.2 });

      const flamePos = new THREE.Vector3(lx + dir * 0.5, ly + 3.62, lz);
      this.addFlameWithHalo(flamePos, 0.92, 0xffe09c, 0xff922b, 0.55);

      const light = new THREE.PointLight(0xffa94d, 2.05, 16, 1.5);
      light.position.copy(flamePos);
      this.group.add(light);
      atmosphere.registerTorchLight(light, 2.05, 0.22);
    }

    // 4. Gently swaying overhead festive bazaar lantern strings near the Grand Bazaar approach
    const stringSpans: Array<[[number, number, number], [number, number, number], number]> = [
      [[-8.5, 5.2, -14], [8.5, 5.2, -14], 5],
      [[-8.5, 5.2, 12], [8.5, 5.2, 12], 5],
    ];
    const cordMat = this.trackMat(new THREE.LineBasicMaterial({ color: 0x26201a }));
    const tinyBulbMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xffe6a8,
      emissive: 0xffa638,
      emissiveIntensity: 1.9,
    }));
    const tinyBulbGeo = this.trackGeo(new THREE.OctahedronGeometry(0.14, 0));
    for (const [pA, pB, count] of stringSpans) {
      const yBase = Math.max(getTerrainHeight(pA[0], pA[2]), getTerrainHeight(pB[0], pB[2]));
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const x = THREE.MathUtils.lerp(pA[0], pB[0], t);
        const z = THREE.MathUtils.lerp(pA[2], pB[2], t);
        const sag = Math.sin(t * Math.PI) * 1.15;
        pts.push(new THREE.Vector3(x, yBase + pA[1] - sag, z));
      }
      const lineGeo = this.trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      this.group.add(new THREE.Line(lineGeo, cordMat));

      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1);
        const x = THREE.MathUtils.lerp(pA[0], pB[0], t);
        const z = THREE.MathUtils.lerp(pA[2], pB[2], t);
        const sag = Math.sin(t * Math.PI) * 1.15;
        const pivot = new THREE.Group();
        pivot.position.set(x, yBase + pA[1] - sag, z);
        const bulb = new THREE.Mesh(tinyBulbGeo, tinyBulbMat);
        bulb.position.y = -0.24;
        pivot.add(bulb);
        const halo = new THREE.Sprite(this.trackMat(new THREE.SpriteMaterial({
          map: this.glowSpriteTex,
          color: 0xffa63a,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })));
        halo.position.y = -0.24;
        halo.scale.setScalar(1.1);
        pivot.add(halo);
        this.group.add(pivot);
        this.swayLanterns.push({ pivot, phase: t * Math.PI * 2 + z * 0.15 });
      }
    }

    // 5. Instanced wooden barrels & cloth spice sacks around plaza & pier
    const barrelSpots: Array<[number, number]> = [
      [-13.2, -10.5], [-14.0, -9.8], [-15.2, 6], [-15.8, 6.8],
      [13.4, -10.2], [14.2, -9.5], [14.8, 7.2], [15.5, 8.0],
      [-2.9, SHORELINE_Z + 5.5], [2.9, SHORELINE_Z + 6.5],
    ];
    const barrelMesh = new THREE.InstancedMesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.3, 0.88, 10)), woodMat, barrelSpots.length);
    barrelMesh.castShadow = true;
    barrelMesh.receiveShadow = true;
    barrelSpots.forEach(([px, pz], i) => {
      const py = pz > SHORELINE_Z ? 0.8 : getTerrainHeight(px, pz);
      this.dummy.position.set(px, py + 0.44, pz);
      this.dummy.scale.setScalar(1);
      this.dummy.rotation.set(0, i * 0.7, 0);
      this.dummy.updateMatrix();
      barrelMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.group.add(barrelMesh);

    const sackSpots: Array<[number, number]> = [
      [-12.6, -10.9], [13.8, -10.7], [-14.6, 5.4], [15.1, 6.5],
    ];
    const sackGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.36, 1));
    const sackMesh = new THREE.InstancedMesh(sackGeo, bannerMat, sackSpots.length);
    sackMesh.castShadow = true;
    sackSpots.forEach(([px, pz], i) => {
      const py = getTerrainHeight(px, pz);
      this.dummy.position.set(px, py + 0.3, pz);
      this.dummy.scale.set(1.1, 0.82, 0.96);
      this.dummy.rotation.set(0, i * 1.4, 0.08);
      this.dummy.updateMatrix();
      sackMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.group.add(sackMesh);
  }

  private buildGrassTufts(): THREE.InstancedMesh {
    const tuftCount = 520;
    const planeA = new THREE.PlaneGeometry(1.05, 0.78);
    const planeB = new THREE.PlaneGeometry(1.05, 0.78);
    planeB.rotateY(Math.PI / 2);
    const crossGeo = this.trackGeo(mergeGeometries([normalizeGeo(planeA), normalizeGeo(planeB)], false)!);
    planeA.dispose();
    planeB.dispose();

    const mat = this.trackMat(new THREE.MeshStandardMaterial({
      map: this.grassBladeTex,
      alphaTest: 0.35,
      color: 0xffffff,
      roughness: 0.95,
      side: THREE.DoubleSide,
    }));
    const inst = new THREE.InstancedMesh(crossGeo, mat, tuftCount);

    const tints = [
      new THREE.Color(0xb8bd86),
      new THREE.Color(0xd2c484),
      new THREE.Color(0x9eab76),
      new THREE.Color(0xcab47c),
    ];

    for (let i = 0; i < tuftCount; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 27 + ((i * 53) % 68);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const tramZ = 36.0 + x * 0.044;
      const inBuilding = this.rectColliders.some((r) => x >= r.minX - 0.5 && x <= r.maxX + 0.5 && z >= r.minZ - 0.5 && z <= r.maxZ + 0.5);
      if (
        z > SHORELINE_Z - 6 ||
        (Math.abs(x) < SAFE_ZONE_HALF + 2 && Math.abs(z) < SAFE_ZONE_HALF + 2) ||
        Math.abs(z - tramZ) < 5.2 ||
        (Math.abs(x) < 6 && z > 20) ||
        inBuilding
      ) {
        this.grassData.push({ x: 0, y: -20, z: 0, s: 0, rot: 0, phase: i });
      } else {
        const s = 0.72 + ((i * 13) % 10) * 0.09;
        this.grassData.push({ x, y: getTerrainHeight(x, z) + 0.32 * s, z, s, rot: i * 0.7, phase: i * 0.35 });
      }
      const gd = this.grassData[i];
      this.dummy.position.set(gd.x, gd.y, gd.z);
      this.dummy.scale.setScalar(gd.s);
      this.dummy.rotation.set(0, gd.rot, 0);
      this.dummy.updateMatrix();
      inst.setMatrixAt(i, this.dummy.matrix);
      inst.setColorAt(i, tints[i % tints.length]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
    return inst;
  }

  private buildAmbientDust(): {
    points: THREE.Points;
    basePos: Float32Array;
    phases: Float32Array;
    mat: THREE.PointsMaterial;
  } {
    const count = 210;
    const pos = new Float32Array(count * 3);
    const basePos = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 68;
      const z = (Math.random() - 0.5) * 68;
      const y = getTerrainHeight(x, z) + 1.0 + Math.random() * 8.5;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      basePos[i * 3] = x;
      basePos[i * 3 + 1] = y;
      basePos[i * 3 + 2] = z;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = this.trackMat(new THREE.PointsMaterial({
      map: this.glowSpriteTex,
      color: 0xffd796,
      size: 0.28,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const points = new THREE.Points(geo, mat);
    points.name = 'ambientGoldenMotes';
    return { points, basePos, phases, mat };
  }

  /**
   * Syncs coastal water reflection, window hearth glow & ambient dust motes to time-of-day mood.
   */
  public syncAtmosphere(timeOfDay: TimeOfDay, sunDir: THREE.Vector3, fogColor?: THREE.Color, fogDensity?: number): void {
    const isNight = timeOfDay === 'night';
    this.seaShaderMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    if (isNight) {
      this.seaShaderMat.uniforms.uDeepColor.value.setHex(0x05101b);
      this.seaShaderMat.uniforms.uShallowColor.value.setHex(0x0e2836);
      this.seaShaderMat.uniforms.uSkyHorizonColor.value.setHex(0x28364a);
      this.seaShaderMat.uniforms.uSunColor.value.setHex(0xc4d8f5);
      this.seaShaderMat.uniforms.uFoamColor.value.setHex(0x6e859c);
      this.windowGlowMat.emissiveIntensity = 1.45;
      this.dustMat.color.setHex(0xb8d4ff);
      this.dustMat.opacity = 0.28;
      this.fountainShaderMat.uniforms.uHighlight.value.setHex(0xa8c8e8);
    } else {
      this.seaShaderMat.uniforms.uDeepColor.value.setHex(0x0c2b3c);
      this.seaShaderMat.uniforms.uShallowColor.value.setHex(0x1f5a6c);
      this.seaShaderMat.uniforms.uSkyHorizonColor.value.setHex(0xdba06b);
      this.seaShaderMat.uniforms.uSunColor.value.setHex(0xffdba2);
      this.seaShaderMat.uniforms.uFoamColor.value.setHex(0xe6dec8);
      this.windowGlowMat.emissiveIntensity = 0.72;
      this.dustMat.color.setHex(0xffd796);
      this.dustMat.opacity = 0.42;
      this.fountainShaderMat.uniforms.uHighlight.value.setHex(0xffdcb0);
    }
    if (fogColor) {
      this.seaShaderMat.uniforms.uFogColor.value.copy(fogColor);
    }
    if (typeof fogDensity === 'number') {
      this.seaShaderMat.uniforms.uFogDensity.value = fogDensity;
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    const ratio = quality === 'low' ? 0.35 : quality === 'medium' ? 0.7 : 1.0;
    this.grassCrossMesh.count = Math.floor(this.grassData.length * ratio);
    this.dustPoints.visible = quality !== 'low';
    this.dropletPoints.visible = quality !== 'low';
  }

  public update(dt: number): void {
    this.elapsed += dt;
    const t = this.elapsed;

    // Animated water & rippling şadırvan
    this.waterTex.offset.x += dt * 0.032;
    this.waterTex.offset.y += dt * 0.012;
    this.seaShaderMat.uniforms.uTime.value = t;
    this.fountainShaderMat.uniforms.uTime.value = t;
    const y0 = getTerrainHeight(0, 0);
    this.fountainWaterMesh.position.y = y0 + 1.24 + Math.sin(t * 2.8) * 0.018;

    // Arcing fountain water droplets
    if (this.dropletPoints.visible) {
      const dAttr = this.dropletPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.dropletAges.length; i++) {
        this.dropletAges[i] = (this.dropletAges[i] + dt * 1.15) % 1.0;
        const p = this.dropletAges[i];
        const a = this.dropletAngles[i];
        const r = 0.16 + p * 1.85;
        const y = y0 + 2.48 + Math.sin(p * Math.PI) * 0.85 - p * 1.25;
        dAttr.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
      }
      dAttr.needsUpdate = true;
    }

    // Swaying Grand Bazaar banners
    for (const b of this.banners) {
      b.mesh.rotation.x = b.baseRotX + Math.sin(t * 1.8 + b.phase) * 0.08 + Math.sin(t * 3.1 + b.phase) * 0.03;
      b.mesh.rotation.z = Math.sin(t * 1.15 + b.phase) * 0.04;
    }

    // Gently swaying street & festive string lanterns
    for (const l of this.swayLanterns) {
      l.pivot.rotation.z = Math.sin(t * 2.1 + l.phase) * 0.075;
      l.pivot.rotation.x = Math.cos(t * 1.6 + l.phase * 1.3) * 0.04;
    }

    // Organic flame scale & glow halo shimmer
    for (const f of this.flames) {
      const flick = 1 + Math.sin(t * 11.2 + f.phase) * 0.12 + Math.sin(t * 19.7 + f.phase * 1.4) * 0.08;
      f.mesh.scale.set(f.baseScale * 0.96, f.baseScale * flick * 1.08, f.baseScale * 0.96);
      if (f.halo) {
        f.halo.scale.setScalar(1.9 * f.baseScale * (0.94 + flick * 0.08));
      }
    }

    // Bobbing harbor boats on Marmara water
    for (const boat of this.boats) {
      boat.group.position.y = boat.baseY + Math.sin(t * 1.35 + boat.phase) * 0.09;
      boat.group.rotation.z = Math.sin(t * 1.05 + boat.phase * 0.8) * 0.045;
      boat.group.rotation.x = Math.cos(t * 0.85 + boat.phase * 1.2) * 0.03;
    }

    // Gliding nostalgic 2000s T1 Tram along Divanyolu Caddesi
    if (this.tramGroup && this.tramTotalLen > 20) {
      if (this.tramPauseTimer > 0) {
        this.tramPauseTimer = Math.max(0, this.tramPauseTimer - dt);
      } else {
        const margin = 10;
        const speed = 7.4;
        this.tramDist += this.tramDir * speed * dt;
        if (this.tramDist >= this.tramTotalLen - margin) {
          this.tramDist = this.tramTotalLen - margin;
          this.tramDir = -1;
          this.tramPauseTimer = 2.4;
        } else if (this.tramDist <= margin) {
          this.tramDist = margin;
          this.tramDir = 1;
          this.tramPauseTimer = 2.4;
        }
        this.positionTramAtDistance(this.tramDist);
      }
    }

    // Cruising Şehir Hatları Bosphorus vapur offshore
    if (this.vapurGroup) {
      this.vapurX += this.vapurDir * dt * 4.2;
      if (this.vapurX > 95) {
        this.vapurX = 95;
        this.vapurDir = -1;
      } else if (this.vapurX < -95) {
        this.vapurX = -95;
        this.vapurDir = 1;
      }
      this.vapurGroup.position.set(this.vapurX, -0.15 + Math.sin(t * 1.1) * 0.08, this.vapurBaseZ);
      this.vapurGroup.rotation.y = this.vapurDir > 0 ? 0 : Math.PI;
      this.vapurGroup.rotation.x = Math.sin(t * 0.72) * 0.02;
    }

    // Blinking red aviation beacons on Boğaziçi Köprüsü towers
    if (this.bridgeBeacons.length > 0) {
      const pulse = Math.sin(t * 2.6) > 0.25 ? 1.0 : 0.22;
      for (const beacon of this.bridgeBeacons) {
        beacon.visible = pulse > 0.5;
      }
    }

    // Gentle floating golden dust / sun motes
    if (this.dustPoints.visible) {
      const attr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.dustPhases.length; i++) {
        const ph = this.dustPhases[i];
        const bx = this.dustBasePos[i * 3];
        const by = this.dustBasePos[i * 3 + 1];
        const bz = this.dustBasePos[i * 3 + 2];
        attr.setXYZ(
          i,
          bx + Math.sin(t * 0.35 + ph) * 1.2,
          by + Math.sin(t * 0.48 + ph * 1.7) * 0.65,
          bz + Math.cos(t * 0.29 + ph * 0.9) * 1.2,
        );
      }
      attr.needsUpdate = true;
    }

    // Gentle grass wind sway throttled to ~15 Hz so CPU stays idle for 60 FPS
    this.windAccum += dt;
    if (this.windAccum < 0.066 || this.grassCrossMesh.count <= 165) return;
    this.windAccum = 0;
    const count = Math.min(this.grassCrossMesh.count, 180);
    for (let i = 0; i < count; i++) {
      const gd = this.grassData[i];
      if (gd.s === 0) continue;
      this.dummy.position.set(gd.x, gd.y, gd.z);
      this.dummy.scale.setScalar(gd.s);
      this.dummy.rotation.set(Math.sin(t * 1.85 + gd.phase) * 0.1, gd.rot, Math.cos(t * 1.3 + gd.phase) * 0.04);
      this.dummy.updateMatrix();
      this.grassCrossMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.grassCrossMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.wallPbr.dispose();
    this.marblePbr.dispose();
    this.plasterWarmPbr.dispose();
    this.plasterCreamPbr.dispose();
    this.roofPbr.dispose();
    this.woodPbr.dispose();
    this.leadDomePbr.dispose();
    this.waterTex.dispose();
    this.waterNormalTex.dispose();
    this.windowGlowTex.dispose();
    this.grassBladeTex.dispose();
    this.glowSpriteTex.dispose();
    for (const tex of this.ownedTextures) tex.dispose();
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
  }
}
