import * as THREE from 'three';
import {
  SHORELINE_Z,
  WORLD_HALF,
  type GraphicsQuality,
  type NpcInfo,
  type TimeOfDay,
  type ZoneId,
} from '../types/game';
import { AtmosphereSystem } from './atmosphere';
import {
  IstanbulArchitecture,
  type CircleCollider,
  type RectCollider,
} from './istanbulArchitecture';
import { DEFAULT_SURICI_MAP_DATA, parseOsmGeoJson, type OsmGeoJson, type OsmMapData } from './osmLoader';
import { getTerrainHeight, TerrainSystem } from './terrain';
import { createStoneWallTexture, createWoodTexture } from './textures';
import { CISTERN_SMITH_NPC, YerebatanDungeonScene } from './yerebatanDungeon';
import { ZoneManager } from './zoneManager';
import { buildFerryCaptainMesh } from './zones/zoneTypes';

export const NPCS: NpcInfo[] = [
  {
    id: 'blacksmith',
    name: 'Kapalıçarşı Demircisi',
    title: 'Usta Timur (+0 → +9)',
    x: -10,
    z: -8,
    interactRadius: 4.4,
    zone: 'surici',
  },
  {
    id: 'shopkeeper',
    name: 'Köşe Bakkalı',
    title: 'Hacı Memiş (Erzak)',
    x: 10,
    z: -8,
    interactRadius: 4.4,
    zone: 'surici',
  },
  {
    id: 'cistern_keeper',
    name: 'Sarnıç Bekçisi',
    title: 'Yerebatan Sarnıcı (9 Kat Zindan)',
    x: 0,
    z: -14,
    interactRadius: 4.6,
    zone: 'surici',
  },
  {
    id: 'stable_boy',
    name: 'Seyis',
    title: 'Osmanlı Küheylanı (Zırhlı At)',
    x: -14,
    z: 9,
    interactRadius: 4.6,
    zone: 'surici',
  },
  {
    id: 'archaeologist',
    name: 'Suriçi Arkeoloğu',
    title: 'Kalıcı Statü Araştırmaları',
    x: 14,
    z: 9,
    interactRadius: 4.6,
    zone: 'surici',
  },
  {
    id: 'fisherman',
    name: 'Boğaz Balıkçısı',
    title: 'Olta, Yem & Balıkçılık (F5)',
    x: 2.2,
    z: 86,
    interactRadius: 5.2,
    zone: 'surici',
  },
  {
    id: 'ferry_captain',
    name: 'Vapur Kaptanı',
    title: 'Harita Işınlayıcı (Bakırköy / Rumeli / Belgrad)',
    x: -2.4,
    z: 82,
    interactRadius: 5.4,
    zone: 'surici',
  },
  { id: 'ai_stall_1', name: '++BK & TAŞ PAZARI++', title: 'Oyuncu Tezgâhı', x: -12, z: 0, interactRadius: 4.2, zone: 'surici' },
  { id: 'ai_stall_2', name: 'DOLUNAYCI DAYI', title: '30 Lv Özel Silahlar', x: 12, z: 0, interactRadius: 4.2, zone: 'surici' },
  { id: 'ai_stall_3', name: 'İNCİ & EFSUN', title: 'Oyuncu Tezgâhı', x: -7, z: 14, interactRadius: 4.2, zone: 'surici' },
  { id: 'ai_stall_4', name: 'SURİÇİ DEMİR TİCARET', title: 'Oyuncu Tezgâhı', x: 7, z: 14, interactRadius: 4.2, zone: 'surici' },
  { id: 'ai_stall_5', name: 'BALIKÇI HALİ', title: 'Oyuncu Tezgâhı', x: -17, z: -2, interactRadius: 4.2, zone: 'surici' },
];

export { CISTERN_SMITH_NPC, getTerrainHeight };
export type { CircleCollider, RectCollider };

export class IstanbulScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly atmosphere: AtmosphereSystem;
  public readonly overworldGroup = new THREE.Group();
  public readonly cistern: YerebatanDungeonScene;
  public readonly zoneManager: ZoneManager;

  public circleColliders: CircleCollider[] = [];
  public rectColliders: RectCollider[] = [];

  private terrain: TerrainSystem;
  private architecture: IstanbulArchitecture;
  private readonly blacksmithHammerPivot: THREE.Group;
  private readonly forgeLight: THREE.PointLight;
  private readonly shopkeeperGroup: THREE.Group;
  private readonly keeperGroup: THREE.Group;
  private forgeEmberPoints: THREE.Points | null = null;
  private forgeEmberAges = new Float32Array(24);
  private forgeBasePos = new THREE.Vector3();
  private relicCrystalMesh: THREE.Mesh | null = null;
  private cisternPortalMesh: THREE.Mesh | null = null;
  private readonly stallLanterns: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private zone: ZoneId = 'surici';
  private elapsed = 0;

  // Classic Metin2 3rd-person orbit camera state (FOV 44, smooth damping)
  private yaw = 0;
  private pitch = 0.38;
  private distance = 13.0;
  private targetYaw = 0;
  private targetPitch = 0.38;
  private targetDistance = 13.0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private isOrbitDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(
    private readonly container: HTMLElement,
    initialMapData: OsmMapData = DEFAULT_SURICI_MAP_DATA,
  ) {
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    // Target Metin2 camera FOV = 44
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.4, 360);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.atmosphere = new AtmosphereSystem(this.scene, this.camera, this.renderer, width, height);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Mount overworld, Yerebatan dungeon, & dynamic ZoneManager
    this.scene.add(this.overworldGroup);
    this.cistern = new YerebatanDungeonScene();
    this.scene.add(this.cistern.group);
    this.zoneManager = new ZoneManager(this.scene);

    // 1. Subdivided topography terrain + 4-channel PBR texture splatting
    this.terrain = new TerrainSystem(initialMapData, maxAniso);
    this.overworldGroup.add(this.terrain.mesh);

    // 2. Merged realistic Istanbul architecture & instanced props
    this.architecture = new IstanbulArchitecture(initialMapData, this.atmosphere, maxAniso);
    this.overworldGroup.add(this.architecture.group);
    this.circleColliders = [...this.architecture.circleColliders];
    this.rectColliders = [...this.architecture.rectColliders];
    this.syncArchitectureAtmosphere();

    // 3. Interactive NPCs placed directly on getTerrainHeight(x, z)
    const stoneTex = createStoneWallTexture(2, 2);
    const woodTex = createWoodTexture();
    this.disposables.push(stoneTex, woodTex);

    const { hammerPivot, forgeLight } = this.buildBlacksmithNpc(stoneTex);
    this.blacksmithHammerPivot = hammerPivot;
    this.forgeLight = forgeLight;
    this.shopkeeperGroup = this.buildShopkeeperNpc(woodTex);
    this.keeperGroup = this.buildCisternKeeperNpc(stoneTex);
    this.buildPhase4Npcs(stoneTex, woodTex);
    this.buildPhase5SuriciProps(stoneTex, woodTex);
  }

  private syncArchitectureAtmosphere(): void {
    const fog = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog : undefined;
    const sunDir = this.atmosphere.sunLight.position.clone().normalize();
    this.architecture.syncAtmosphere(
      this.atmosphere.getTimeOfDay(),
      sunDir,
      fog?.color,
      fog?.density,
    );
  }

  private buildPhase5SuriciProps(stoneTex: THREE.CanvasTexture, woodTex: THREE.CanvasTexture): void {
    // Vapur Kaptanı on Suriçi pier (-2.4, 82)
    const ferry = NPCS.find((n) => n.id === 'ferry_captain');
    if (ferry) {
      const fGrp = buildFerryCaptainMesh(ferry.x, 0.78, ferry.z, stoneTex, woodTex);
      this.overworldGroup.add(fGrp);
    }

    // 5 permanent AI Kapalıçarşı bazaar stalls in Suriçi Plaza
    const stallIds = ['ai_stall_1', 'ai_stall_2', 'ai_stall_3', 'ai_stall_4', 'ai_stall_5'];
    const awningColors = [0x8b2635, 0x22577a, 0x9b6b1e, 0x2d6a4f, 0x5f376e];
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.94 });

    stallIds.forEach((id, idx) => {
      const npc = NPCS.find((n) => n.id === id);
      if (!npc) return;
      const y = getTerrainHeight(npc.x, npc.z);
      const grp = new THREE.Group();
      grp.position.set(npc.x, y, npc.z);
      grp.rotation.y = Math.atan2(-npc.x, -npc.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.4), woodMat);
      base.position.y = 0.48;
      base.castShadow = true;
      base.receiveShadow = true;
      grp.add(base);

      const rug = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 1.2), rugMat);
      rug.position.y = 0.98;
      grp.add(rug);

      for (const sx of [-1.15, 1.15]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.35, 6), woodMat);
        post.position.set(sx, 1.2, 0.55);
        grp.add(post);
      }

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.14, 1.85),
        new THREE.MeshStandardMaterial({ color: awningColors[idx % awningColors.length], roughness: 0.86 }),
      );
      canopy.position.set(0, 2.38, 0.08);
      canopy.rotation.x = 0.18;
      canopy.castShadow = true;
      grp.add(canopy);

      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb300, emissiveIntensity: 1.9 }),
      );
      lantern.position.set(1.15, 2.02, 0.65);
      grp.add(lantern);
      this.stallLanterns.push({ mesh: lantern, baseY: 2.02, phase: idx * 1.1 });

      // Glowing yellow stall signboard frame
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.36, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xb8860b, emissiveIntensity: 0.85 }),
      );
      sign.position.set(0, 2.75, 0.3);
      grp.add(sign);

      this.overworldGroup.add(grp);
      this.circleColliders.push({ x: npc.x, z: npc.z, radius: 1.35 });
    });
  }

  private buildPhase4Npcs(stoneTex: THREE.CanvasTexture, woodTex: THREE.CanvasTexture): void {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99c78, roughness: 0.78 });
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });

    // Seyis (-14, 9) with horse hitching post
    const seyis = NPCS.find((n) => n.id === 'stable_boy')!;
    const sy = getTerrainHeight(seyis.x, seyis.z);
    const seyisGrp = new THREE.Group();
    seyisGrp.position.set(seyis.x, sy, seyis.z);
    seyisGrp.rotation.y = Math.PI * 0.45;
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.5), new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }));
    sBody.position.y = 1.4;
    sBody.castShadow = true;
    seyisGrp.add(sBody);
    const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
    sHead.position.y = 2.38;
    seyisGrp.add(sHead);
    const sHat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0x3b2a1a }));
    sHat.position.y = 2.75;
    seyisGrp.add(sHat);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), woodMat);
    post.position.set(-1.3, 0.68, 0.5);
    seyisGrp.add(post);
    this.overworldGroup.add(seyisGrp);

    // Suriçi Arkeoloğu (14, 9) with relic table
    const arch = NPCS.find((n) => n.id === 'archaeologist')!;
    const ay = getTerrainHeight(arch.x, arch.z);
    const archGrp = new THREE.Group();
    archGrp.position.set(arch.x, ay, arch.z);
    archGrp.rotation.y = -Math.PI * 0.45;
    const aBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.45, 0.52), new THREE.MeshStandardMaterial({ color: 0x4b5c48, roughness: 0.82 }));
    aBody.position.y = 1.4;
    aBody.castShadow = true;
    archGrp.add(aBody);
    const aHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
    aHead.position.y = 2.38;
    archGrp.add(aHead);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 1.0), stoneMat);
    table.position.set(1.4, 0.45, 0.4);
    archGrp.add(table);
    const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0x4dd0e1, emissive: 0x168090, emissiveIntensity: 1.6 }));
    relic.position.set(1.4, 1.2, 0.4);
    archGrp.add(relic);
    this.relicCrystalMesh = relic;
    this.overworldGroup.add(archGrp);

    // Boğaz Balıkçısı (2.2, 86) on wooden pier
    const fish = NPCS.find((n) => n.id === 'fisherman')!;
    const fGrp = new THREE.Group();
    fGrp.position.set(fish.x, 0.78, fish.z);
    fGrp.rotation.y = Math.PI;
    const fBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.35, 0.5), new THREE.MeshStandardMaterial({ color: 0x264b68, roughness: 0.85 }));
    fBody.position.y = 1.35;
    fBody.castShadow = true;
    fGrp.add(fBody);
    const fHead = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), skinMat);
    fHead.position.y = 2.32;
    fGrp.add(fHead);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 3.2, 6), woodMat);
    rod.position.set(0.5, 2.0, 1.1);
    rod.rotation.x = 0.95;
    fGrp.add(rod);
    this.overworldGroup.add(fGrp);
  }

  /**
   * Optional runtime GeoJSON loader: swaps buildings and road splat map from real OSM data.
   */
  public loadOsmGeoJson(geojson: OsmGeoJson, originLatLon?: { lat: number; lon: number }): void {
    const parsed = parseOsmGeoJson(geojson, originLatLon);
    this.overworldGroup.remove(this.terrain.mesh);
    this.terrain.dispose();
    this.overworldGroup.remove(this.architecture.group);
    this.architecture.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.terrain = new TerrainSystem(parsed, maxAniso);
    this.overworldGroup.add(this.terrain.mesh);
    this.architecture = new IstanbulArchitecture(parsed, this.atmosphere, maxAniso);
    this.overworldGroup.add(this.architecture.group);
    this.circleColliders = [...this.architecture.circleColliders];
    this.rectColliders = [...this.architecture.rectColliders];
    this.syncArchitectureAtmosphere();
  }

  public getGroundHeight(x: number, z: number): number {
    if (this.zone === 'yerebatan') return 0;
    if (this.zoneManager.activeDynamicZone) {
      return this.zoneManager.activeDynamicZone.getHeight(x, z);
    }
    return getTerrainHeight(x, z);
  }

  private buildBlacksmithNpc(stoneTex: THREE.CanvasTexture): {
    hammerPivot: THREE.Group;
    forgeLight: THREE.PointLight;
  } {
    const npc = NPCS[0];
    const y0 = getTerrainHeight(npc.x, npc.z);
    const group = new THREE.Group();
    group.position.set(npc.x, y0, npc.z);
    group.rotation.y = Math.PI * 0.22;

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x36393d, metalness: 0.82, roughness: 0.36 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9966e, roughness: 0.78 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x3e2618, roughness: 0.88 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0x6e2822, roughness: 0.86 });

    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.8), stoneMat);
    hearth.position.set(-2.1, 1.1, -0.5);
    hearth.castShadow = true;
    hearth.receiveShadow = true;
    group.add(hearth);

    // High-emissive forge embers trigger selective bloom!
    const embers = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.35, 1.1),
      new THREE.MeshStandardMaterial({
        color: 0xff8c2b,
        emissive: 0xff5a12,
        emissiveIntensity: 2.2,
      }),
    );
    embers.position.set(-2.1, 2.22, -0.5);
    group.add(embers);

    const forgeLight = new THREE.PointLight(0xff7220, 2.8, 16, 1.5);
    forgeLight.position.set(-1.9, 2.8, 0.1);
    group.add(forgeLight);
    this.atmosphere.registerTorchLight(forgeLight, 2.8, 0.3);

    // Rising forge sparks above the hearth
    const eCount = this.forgeEmberAges.length;
    const ePos = new Float32Array(eCount * 3);
    this.forgeBasePos.set(-2.1, 2.38, -0.5);
    for (let i = 0; i < eCount; i++) {
      this.forgeEmberAges[i] = i / eCount;
      ePos[i * 3] = this.forgeBasePos.x;
      ePos[i * 3 + 1] = this.forgeBasePos.y;
      ePos[i * 3 + 2] = this.forgeBasePos.z;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const eMat = new THREE.PointsMaterial({
      color: 0xffa63a,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.forgeEmberPoints = new THREE.Points(eGeo, eMat);
    group.add(this.forgeEmberPoints);
    this.disposables.push(eGeo, eMat);

    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), metalMat);
    anvilBase.position.set(0, 0.3, 1.1);
    group.add(anvilBase);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.38, 0.62), metalMat);
    anvilTop.position.set(0, 0.78, 1.1);
    anvilTop.castShadow = true;
    group.add(anvilTop);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.56), apronMat);
    body.position.set(0, 1.48, 0);
    body.castShadow = true;
    group.add(body);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, 0.45), tunicMat);
    legs.position.set(0, 0.42, 0);
    group.add(legs);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), skinMat);
    head.position.set(0, 2.48, 0);
    head.castShadow = true;
    group.add(head);

    const turban = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.32, 8),
      new THREE.MeshStandardMaterial({ color: 0xbcb09a, roughness: 0.86 }),
    );
    turban.position.set(0, 2.86, 0);
    group.add(turban);

    const hammerPivot = new THREE.Group();
    hammerPivot.position.set(0.62, 1.98, 0.1);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 0.28), skinMat);
    arm.position.set(0, -0.32, 0.18);
    arm.rotation.x = -0.5;
    hammerPivot.add(arm);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.95, 6),
      new THREE.MeshStandardMaterial({ color: 0x52341e, roughness: 0.88 }),
    );
    handle.position.set(0, -0.55, 0.72);
    handle.rotation.x = Math.PI * 0.42;
    hammerPivot.add(handle);

    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.48), metalMat);
    hammerHead.position.set(0, -0.52, 1.15);
    hammerPivot.add(hammerHead);
    group.add(hammerPivot);

    this.overworldGroup.add(group);
    this.circleColliders.push({ x: npc.x, z: npc.z, radius: 1.5 });
    return { hammerPivot, forgeLight };
  }

  private buildShopkeeperNpc(woodTex: THREE.CanvasTexture): THREE.Group {
    const npc = NPCS[1];
    const y0 = getTerrainHeight(npc.x, npc.z);
    const group = new THREE.Group();
    group.position.set(npc.x, y0, npc.z);
    group.rotation.y = -Math.PI * 0.22;

    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x7a2b25, roughness: 0.86 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xcc9b74, roughness: 0.78 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x264840, roughness: 0.85 });

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.1), woodMat);
    counter.position.set(0, 0.52, 1.15);
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    for (const sx of [-1.6, 1.6]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 6), woodMat);
      p.position.set(sx, 1.55, 1.4);
      group.add(p);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 2.2), awningMat);
    awning.position.set(0, 3.15, 0.75);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    group.add(awning);

    const bottleColors = [0xa83632, 0x3b6c9c, 0xc29c3e];
    bottleColors.forEach((col, i) => {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.18 }),
      );
      jar.position.set(-0.85 + i * 0.85, 1.25, 1.12);
      group.add(jar);
    });

    // Spice sacks beside stall
    const sackMat = new THREE.MeshStandardMaterial({ color: 0x8b7552, roughness: 0.95 });
    const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), sackMat);
    sack.scale.set(1, 0.85, 1);
    sack.position.set(-2.1, 0.34, 1.25);
    group.add(sack);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.35, 0.54), vestMat);
    body.position.set(0, 1.42, 0);
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), skinMat);
    head.position.set(0, 2.4, 0);
    head.castShadow = true;
    group.add(head);

    const fez = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.32, 8),
      new THREE.MeshStandardMaterial({ color: 0x821e20, roughness: 0.8 }),
    );
    fez.position.set(0, 2.86, 0);
    group.add(fez);

    this.overworldGroup.add(group);
    this.circleColliders.push({ x: npc.x, z: npc.z + 0.6, radius: 1.8 });
    return group;
  }

  private buildCisternKeeperNpc(stoneTex: THREE.CanvasTexture): THREE.Group {
    const npc = NPCS[2];
    const y0 = getTerrainHeight(npc.x, npc.z);
    const group = new THREE.Group();
    group.position.set(npc.x, y0, npc.z);

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x5c696f, roughness: 0.88 });
    const portalMat = new THREE.MeshStandardMaterial({
      color: 0x26d0ce,
      emissive: 0x1aaab0,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    });

    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.34, 8, 18, Math.PI), stoneMat);
    arch.position.set(0, 1.5, -1.6);
    group.add(arch);
    const portal = new THREE.Mesh(new THREE.CircleGeometry(1.9, 16, 0, Math.PI), portalMat);
    portal.position.set(0, 1.5, -1.62);
    group.add(portal);
    this.cisternPortalMesh = portal;

    const pLight = new THREE.PointLight(0x26d0ce, 2.1, 14);
    pLight.position.set(0, 2.2, -1.2);
    group.add(pLight);
    this.atmosphere.registerTorchLight(pLight, 2.1, 0.16);

    const cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.58, 1.75, 8),
      new THREE.MeshStandardMaterial({ color: 0x183c48, roughness: 0.82 }),
    );
    cloak.position.y = 0.9;
    cloak.castShadow = true;
    group.add(cloak);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.54, 0.54),
      new THREE.MeshStandardMaterial({ color: 0xc99c78, roughness: 0.78 }),
    );
    head.position.y = 2.1;
    group.add(head);

    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x102832, roughness: 0.85 }),
    );
    hood.position.y = 2.55;
    group.add(hood);

    this.overworldGroup.add(group);
    this.circleColliders.push({ x: npc.x, z: npc.z - 0.8, radius: 1.5 });
    return group;
  }

  public setZone(zone: ZoneId, floor = 1): void {
    this.zone = zone;
    const isCistern = zone === 'yerebatan';
    const isSurici = zone === 'surici';

    // Strict disposal of prior dynamic zone before switching
    if (isCistern || isSurici) {
      this.zoneManager.unloadDynamicZone();
    } else {
      this.zoneManager.loadZone(zone);
    }

    this.overworldGroup.visible = isSurici;
    this.cistern.group.visible = isCistern;
    this.atmosphere.setZone(zone, floor);
    this.syncArchitectureAtmosphere();
  }

  public getActiveNpcs(): NpcInfo[] {
    if (this.zone === 'yerebatan') return [];
    if (this.zoneManager.activeDynamicZone) return this.zoneManager.activeDynamicZone.npcs;
    return NPCS;
  }

  public getZone(): ZoneId {
    return this.zone;
  }

  public getGraphicsQuality(): GraphicsQuality {
    return this.atmosphere.getQuality();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.atmosphere.setQuality(quality);
    this.architecture.setQuality(quality);
  }

  public getTimeOfDay(): TimeOfDay {
    return this.atmosphere.getTimeOfDay();
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.atmosphere.setTimeOfDay(mode);
    this.syncArchitectureAtmosphere();
  }

  public toggleTimeOfDay(): TimeOfDay {
    const next = this.atmosphere.toggleTimeOfDay();
    this.syncArchitectureAtmosphere();
    return next;
  }

  public getCameraYaw(): number {
    return this.yaw;
  }

  public triggerCameraShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public startOrbitDrag(clientX: number, clientY: number): void {
    this.isOrbitDragging = true;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
  }

  public moveOrbitDrag(clientX: number, clientY: number): void {
    if (!this.isOrbitDragging) return;
    const dx = clientX - this.lastPointerX;
    const dy = clientY - this.lastPointerY;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
    this.targetYaw -= dx * 0.0068;
    this.targetPitch = Math.max(0.16, Math.min(1.12, this.targetPitch + dy * 0.0055));
  }

  public endOrbitDrag(): void {
    this.isOrbitDragging = false;
  }

  public zoomCamera(deltaY: number): void {
    this.targetDistance = Math.max(6.5, Math.min(24.0, this.targetDistance + deltaY * 0.012));
  }

  public update(dt: number, focusX: number, focusZ: number): void {
    this.elapsed += dt;
    this.atmosphere.update(dt);

    if (this.zone === 'yerebatan') {
      this.cistern.update(dt);
    } else if (this.zoneManager.activeDynamicZone) {
      this.zoneManager.activeDynamicZone.update(dt);
    } else {
      this.terrain.update(dt);
      this.architecture.update(dt);
      const hammerCycle = (this.elapsed * 2.2) % (Math.PI * 2);
      const swing = Math.sin(hammerCycle);
      this.blacksmithHammerPivot.rotation.x = swing > 0 ? -swing * 0.95 : -swing * 0.25;
      if (swing < -0.7) {
        this.forgeLight.intensity += 0.6;
      }
      // Rising forge sparks above the hearth
      if (this.forgeEmberPoints) {
        const attr = this.forgeEmberPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < this.forgeEmberAges.length; i++) {
          this.forgeEmberAges[i] = (this.forgeEmberAges[i] + dt * 0.72) % 1.0;
          const p = this.forgeEmberAges[i];
          const swirl = this.elapsed * 1.9 + i * 1.7;
          attr.setXYZ(
            i,
            this.forgeBasePos.x + Math.sin(swirl) * (0.28 + p * 0.26),
            this.forgeBasePos.y + p * 2.15,
            this.forgeBasePos.z + Math.cos(swirl * 0.85) * (0.22 + p * 0.22),
          );
        }
        attr.needsUpdate = true;
      }
      // Rotating glowing turquoise relic crystal on Archaeologist's table
      if (this.relicCrystalMesh) {
        this.relicCrystalMesh.rotation.y += dt * 1.35;
        this.relicCrystalMesh.position.y = 1.24 + Math.sin(this.elapsed * 2.6) * 0.08;
      }
      // Gentle mystical shimmer on Yerebatan Cistern portal
      if (this.cisternPortalMesh && this.cisternPortalMesh.material instanceof THREE.MeshStandardMaterial) {
        this.cisternPortalMesh.material.emissiveIntensity = 1.35 + Math.sin(this.elapsed * 2.8) * 0.35;
        this.cisternPortalMesh.material.opacity = 0.54 + Math.sin(this.elapsed * 2.2) * 0.08;
      }
      // Gently bobbing stall lanterns
      for (const sl of this.stallLanterns) {
        sl.mesh.position.y = sl.baseY + Math.sin(this.elapsed * 2.2 + sl.phase) * 0.03;
      }
      // Subtle idle bob on keepers
      this.shopkeeperGroup.rotation.y = -Math.PI * 0.22 + Math.sin(this.elapsed * 0.8) * 0.03;
      this.keeperGroup.rotation.y = Math.sin(this.elapsed * 0.7) * 0.04;
    }

    const focusY = this.getGroundHeight(focusX, focusZ);
    const damp = 1 - Math.exp(-dt * 12);
    this.yaw += (this.targetYaw - this.yaw) * damp;
    this.pitch += (this.targetPitch - this.pitch) * damp;
    this.distance += (this.targetDistance - this.distance) * damp;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeIntensity * (this.shakeTime > 0 ? 1 : 0);
      shakeX = (Math.random() - 0.5) * 2 * amp;
      shakeY = (Math.random() - 0.5) * 2 * amp;
    } else {
      this.shakeIntensity = 0;
    }

    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    let camX = focusX + Math.sin(this.yaw) * horiz + shakeX;
    let camY = focusY + 2.0 + vert + shakeY;
    let camZ = focusZ + Math.cos(this.yaw) * horiz;

    if (this.zone === 'yerebatan') {
      const limit = 29.5;
      camX = Math.max(-limit, Math.min(limit, camX));
      camZ = Math.max(-limit, Math.min(limit, camZ));
      camY = Math.max(1.8, Math.min(12.2, camY));
    } else {
      // Never dip below ground topography
      const minCamY = this.getGroundHeight(camX, camZ) + 0.9;
      if (camY < minCamY) camY = minCamY;
    }

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(focusX, focusY + 1.55, focusZ);
  }

  public clampWorldPosition(x: number, z: number, radius = 0.65): { x: number; z: number } {
    if (this.zone === 'yerebatan') {
      return this.cistern.clampPosition(x, z, radius);
    }
    if (this.zoneManager.activeDynamicZone) {
      return this.zoneManager.activeDynamicZone.clampPosition(x, z, radius);
    }

    let nx = Math.max(-WORLD_HALF + 8, Math.min(WORLD_HALF - 8, x));
    let nz = Math.max(-WORLD_HALF + 8, Math.min(SHORELINE_Z - 3.6, z));

    if (Math.abs(x) < 3.4 && z >= SHORELINE_Z - 4 && z <= SHORELINE_Z + 18) {
      nx = Math.max(-3.3, Math.min(3.3, x));
      nz = Math.min(SHORELINE_Z + 17.5, z);
    }

    for (const c of this.circleColliders) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const minD = c.radius + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        const dist = Math.sqrt(distSq) || 0.001;
        nx = c.x + (dx / dist) * minD;
        nz = c.z + (dz / dist) * minD;
      }
    }

    for (const r of this.rectColliders) {
      const closestX = Math.max(r.minX, Math.min(nx, r.maxX));
      const closestZ = Math.max(r.minZ, Math.min(nz, r.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          nx = closestX + (dx / dist) * radius;
          nz = closestZ + (dz / dist) * radius;
        } else {
          const dLeft = Math.abs(nx - r.minX);
          const dRight = Math.abs(r.maxX - nx);
          const dTop = Math.abs(nz - r.minZ);
          const dBot = Math.abs(r.maxZ - nz);
          const min = Math.min(dLeft, dRight, dTop, dBot);
          if (min === dLeft) nx = r.minX - radius;
          else if (min === dRight) nx = r.maxX + radius;
          else if (min === dTop) nz = r.minZ - radius;
          else nz = r.maxZ + radius;
        }
      }
    }

    return { x: nx, z: nz };
  }

  public projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  public handleResize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.atmosphere.handleResize(width, height);
  }

  public render(): void {
    this.atmosphere.render();
  }

  public dispose(): void {
    this.zoneManager.dispose();
    this.terrain.dispose();
    this.architecture.dispose();
    this.cistern.dispose();
    this.atmosphere.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
