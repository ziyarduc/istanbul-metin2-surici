import * as THREE from 'three';
import { CISTERN_HALF, CISTERN_SIZE, type DungeonPropInfo, type NpcInfo } from '../types/game';
import {
  createByzantineWallPbr,
  createStoneWallTexture,
  createWaterTexture,
  createWetStonePbr,
  type PbrTextureSet,
} from './textures';
import { disposeObjectTree } from './zones/zoneTypes';

export const CISTERN_SMITH_NPC: NpcInfo = {
  id: 'cistern_blacksmith',
  name: 'Sarnıç Usta Demircisi',
  title: 'Ücretsiz (+%10 şans) · Tek Seferlik',
  x: 0,
  z: -8,
  interactRadius: 4.8,
  zone: 'yerebatan',
};

export const FLOOR5_SEAL_POSITIONS: Array<[number, number]> = [
  [0, -14],
  [-13, -4],
  [13, -4],
  [-11, 12],
  [11, 12],
];

export const FLOOR8_GORGON_POS: [number, number] = [0, -22];

function createSoftGlowTexture(
  innerColor: string,
  midColor: string,
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSanctuaryRingTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft outer emerald aura
  const aura = ctx.createRadialGradient(c, c, c * 0.25, c, c, c * 0.98);
  aura.addColorStop(0.0, 'rgba(20, 90, 56, 0.05)');
  aura.addColorStop(0.55, 'rgba(32, 190, 110, 0.16)');
  aura.addColorStop(0.72, 'rgba(57, 255, 110, 0.36)');
  aura.addColorStop(0.84, 'rgba(18, 120, 75, 0.14)');
  aura.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Concentric carved Byzantine rings
  ctx.strokeStyle = 'rgba(98, 255, 140, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(52, 210, 125, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, c * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  // Radial rune ticks around the sanctuary ring
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(165, 255, 185, 0.92)' : 'rgba(62, 220, 130, 0.55)';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.62);
    ctx.lineTo(0, -c * (i % 3 === 0 ? 0.74 : 0.69));
    ctx.stroke();
    if (i % 6 === 0) {
      ctx.beginPath();
      ctx.moveTo(-10, -c * 0.54);
      ctx.lineTo(0, -c * 0.6);
      ctx.lineTo(10, -c * 0.54);
      ctx.lineTo(0, -c * 0.48);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const puffs: Array<[number, number, number, number]> = [
    [0.5, 0.5, 0.48, 0.34],
    [0.34, 0.44, 0.28, 0.22],
    [0.67, 0.53, 0.3, 0.24],
    [0.48, 0.64, 0.26, 0.18],
    [0.56, 0.36, 0.25, 0.16],
  ];
  for (const [px, py, pr, alpha] of puffs) {
    const gx = px * size;
    const gy = py * size;
    const gr = pr * size;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grad.addColorStop(0, `rgba(175, 222, 232, ${alpha})`);
    grad.addColorStop(0.55, `rgba(115, 172, 188, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(70, 120, 138, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface TorchFxEntry {
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  halo: THREE.Sprite;
  light?: THREE.PointLight;
  isAmber: boolean;
  phase: number;
  baseIntensity: number;
}

interface EmberSystem {
  points: THREE.Points;
  positions: Float32Array;
  baseX: Float32Array;
  baseZ: Float32Array;
  baseY: Float32Array;
  speeds: Float32Array;
  phases: Float32Array;
  count: number;
}

export class YerebatanDungeonScene {
  public readonly group = new THREE.Group();
  public readonly columnColliders: Array<{ x: number; z: number; radius: number }> = [];

  private readonly waterMesh: THREE.Mesh;
  private readonly waterShaderMat: THREE.ShaderMaterial;
  private readonly waterTex: THREE.CanvasTexture;
  private readonly stoneTex: THREE.CanvasTexture;
  private readonly brickPbr: PbrTextureSet;
  private readonly wetStonePbr: PbrTextureSet;
  private readonly extraTextures: THREE.Texture[] = [];

  private readonly torchLights: THREE.PointLight[] = [];
  private readonly torchFx: TorchFxEntry[] = [];
  private readonly columnGlowSprites: THREE.Mesh[] = [];
  private readonly lightShaftMats: THREE.ShaderMaterial[] = [];
  private readonly causticRings: THREE.Mesh[] = [];
  private readonly mistLayers: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  private readonly emberSystem: EmberSystem;
  private readonly motePoints: THREE.Points;
  private readonly moteMat: THREE.PointsMaterial;
  private readonly moteBaseY: Float32Array;
  private readonly motePhases: Float32Array;
  private readonly moteSpeeds: Float32Array;

  private readonly sealGroup = new THREE.Group();
  private readonly sealMeshes: Array<{
    id: string;
    ring: THREE.Mesh;
    innerRing: THREE.Mesh;
    beam: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    beamMat: THREE.MeshBasicMaterial;
  }> = [];

  private readonly smithGroup = new THREE.Group();
  private readonly smithHammerPivot: THREE.Group;
  private readonly smithEmbers: THREE.Mesh;
  private readonly smithSparks: EmberSystem;
  private readonly smithLight: THREE.PointLight;

  private readonly gorgonPillarGroup = new THREE.Group();
  private readonly gorgonLight: THREE.PointLight;
  private readonly gorgonBeamMat: THREE.MeshBasicMaterial;

  private readonly medusaColumnsGroup = new THREE.Group();
  private readonly medusaRingOuter: THREE.Mesh;
  private readonly medusaRingInner: THREE.Mesh;
  private readonly medusaAuraMat: THREE.MeshBasicMaterial;
  private readonly medusaEyeHalos: THREE.Sprite[] = [];
  private readonly medusaSpores: EmberSystem;
  private readonly medusaLights: THREE.PointLight[] = [];

  private currentFloor = 1;
  private elapsed = 0;

  constructor() {
    this.group.visible = false;
    this.stoneTex = createStoneWallTexture(6, 3);
    this.waterTex = createWaterTexture();
    this.brickPbr = createByzantineWallPbr(8, 3, 8);
    this.wetStonePbr = createWetStonePbr(4, 4, 8);

    const amberGlowTex = createSoftGlowTexture('rgba(255,244,200,0.95)', 'rgba(255,140,42,0.52)');
    const cyanGlowTex = createSoftGlowTexture('rgba(215,255,255,0.92)', 'rgba(38,208,206,0.48)');
    const emeraldGlowTex = createSoftGlowTexture('rgba(215,255,220,0.95)', 'rgba(42,245,95,0.5)');
    const moteTex = createSoftGlowTexture('rgba(255,255,255,0.95)', 'rgba(180,235,245,0.4)', 64);
    const mistTex = createMistTexture(256);
    const sanctuaryTex = createSanctuaryRingTexture(512);
    this.extraTextures.push(amberGlowTex, cyanGlowTex, emeraldGlowTex, moteTex, mistTex, sanctuaryTex);

    const wallBrickMat = new THREE.MeshStandardMaterial({
      map: this.brickPbr.map,
      normalMap: this.brickPbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.brickPbr.roughnessMap,
      color: 0x9b8677,
      roughness: 0.9,
      metalness: 0.05,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.wetStonePbr.map,
      normalMap: this.wetStonePbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.wetStonePbr.roughnessMap,
      color: 0x827870,
      roughness: 0.68,
      metalness: 0.12,
    });
    const darkMarbleMat = new THREE.MeshStandardMaterial({
      map: this.wetStonePbr.map,
      normalMap: this.wetStonePbr.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: this.wetStonePbr.roughnessMap,
      color: 0x5c5b59,
      roughness: 0.42,
      metalness: 0.24,
    });
    const carvedCapitalMat = new THREE.MeshStandardMaterial({
      map: this.stoneTex,
      color: 0x9b8e7f,
      roughness: 0.62,
      metalness: 0.12,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x4f3d28,
      roughness: 0.45,
      metalness: 0.78,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x26292d,
      roughness: 0.55,
      metalness: 0.82,
    });

    // 1. Damp submerged stone sub-floor
    const subFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(CISTERN_SIZE + 8, CISTERN_SIZE + 8),
      stoneMat,
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.y = -0.34;
    subFloor.receiveShadow = true;
    this.group.add(subFloor);

    // 2. Animated rippling reflective dark cistern water (custom GLSL ShaderMaterial)
    this.waterShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWaterTex: { value: this.waterTex },
        uDeepColor: { value: new THREE.Color(0x091d28) },
        uShallowColor: { value: new THREE.Color(0x164a5e) },
        uGlowColor: { value: new THREE.Color(0x28c8d8) },
        uTorchColor: { value: new THREE.Color(0xff9b40) },
        uReflectivity: { value: 0.62 },
        uMedusaActive: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float w = sin(p.x * 0.42 + uTime * 1.4) * 0.011
                  + cos(p.y * 0.37 - uTime * 1.15) * 0.009
                  + sin((p.x + p.y) * 0.25 + uTime * 0.85) * 0.006;
          p.z += w;
          vWave = w;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uWaterTex;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uGlowColor;
        uniform vec3 uTorchColor;
        uniform float uReflectivity;
        uniform float uMedusaActive;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vWave;

        void main() {
          vec2 wp = vWorldPos.xz;
          vec2 uvA = vUv * 4.5 + vec2(uTime * 0.018, uTime * 0.011);
          vec2 uvB = vUv * 3.2 - vec2(uTime * 0.014, -uTime * 0.017);
          float texA = texture2D(uWaterTex, uvA).r;
          float texB = texture2D(uWaterTex, uvB).g;

          // Subtle concentric ripples around central nave and outer column bay
          float rCenter = length(wp);
          float centerRipple = sin(rCenter * 2.2 - uTime * 1.9) * exp(-rCenter * 0.075);

          // Procedural normal perturbation for crisp specular torch reflections
          float nx = sin(wp.x * 1.35 + uTime * 1.6) * 0.14
                   + cos(wp.y * 1.9 - uTime * 1.2) * 0.11
                   + (texA - 0.5) * 0.38;
          float nz = cos(wp.y * 1.28 - uTime * 1.45) * 0.14
                   + sin(wp.x * 1.75 + uTime * 1.1) * 0.11
                   + (texB - 0.5) * 0.38;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

          // Fake sky/vault cool reflection + warm torch bounce reflections
          vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.32 + texA * 0.35 + texB * 0.28 + centerRipple * 0.18, 0.0, 1.0));
          float caustic = smoothstep(0.58, 0.92, texA * 0.55 + texB * 0.55);
          baseCol += uGlowColor * caustic * (0.20 + uMedusaActive * 0.18);

          // Specular glints from warm torches and cool cyan uplights
          vec3 lAmber = normalize(vec3(-0.35, 0.42, 0.35));
          vec3 lCyan = normalize(vec3(0.4, 0.55, -0.3));
          float specA = pow(max(dot(reflect(-lAmber, N), V), 0.0), 28.0);
          float specC = pow(max(dot(reflect(-lCyan, N), V), 0.0), 22.0);
          baseCol += uTorchColor * specA * (0.48 * (1.0 - uMedusaActive * 0.55));
          baseCol += uGlowColor * specC * (0.34 + uMedusaActive * 0.25);

          // Subtle concentric ring shimmer on Floor 9 Medusa sanctuary
          if (uMedusaActive > 0.01) {
            float ringA = smoothstep(0.28, 0.0, abs(rCenter - 9.5 + sin(uTime * 1.5) * 0.15));
            float ringB = smoothstep(0.18, 0.0, abs(rCenter - 13.8));
            baseCol += vec3(0.14, 0.95, 0.45) * (ringA * 0.35 + ringB * 0.18) * uMedusaActive;
          }

          // Edge darkening near perimeter walls for depth
          float wallEdge = max(abs(wp.x), abs(wp.y)) / 32.0;
          float edgeShade = mix(1.0, 0.42, smoothstep(0.68, 1.0, wallEdge));
          vec3 finalCol = mix(baseCol, baseCol + uGlowColor * 0.26, fresnel * uReflectivity) * edgeShade;

          float alpha = clamp(0.84 + fresnel * 0.13 + caustic * 0.04, 0.78, 0.96);
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    });
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CISTERN_SIZE, CISTERN_SIZE, 28, 28),
      this.waterShaderMat,
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = 0.02;
    this.group.add(this.waterMesh);

    // 3. Perimeter Byzantine Brick/Stone Walls (64x64) with pilasters & arched niches
    const wallH = 14.5;
    const walls: Array<[number, number, number, number]> = [
      [0, -CISTERN_HALF, CISTERN_SIZE + 2, 2],
      [0, CISTERN_HALF, CISTERN_SIZE + 2, 2],
      [-CISTERN_HALF, 0, 2, CISTERN_SIZE + 2],
      [CISTERN_HALF, 0, 2, CISTERN_SIZE + 2],
    ];
    for (const [wx, wz, w, d] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallBrickMat);
      m.position.set(wx, wallH / 2, wz);
      m.receiveShadow = true;
      this.group.add(m);
    }
    // Lower damp plinth ledge around walls
    const wallTrimMat = darkMarbleMat;
    const trims: Array<[number, number, number, number]> = [
      [0, -CISTERN_HALF + 1.15, CISTERN_SIZE, 0.65],
      [0, CISTERN_HALF - 1.15, CISTERN_SIZE, 0.65],
      [-CISTERN_HALF + 1.15, 0, 0.65, CISTERN_SIZE],
      [CISTERN_HALF - 1.15, 0, 0.65, CISTERN_SIZE],
    ];
    for (const [tx, tz, w, d] of trims) {
      const tMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.35, d), wallTrimMat);
      tMesh.position.set(tx, 0.67, tz);
      this.group.add(tMesh);
    }

    // 4. Vaulted dark brick ceiling slab + recessed ceiling grates
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(CISTERN_SIZE + 2, CISTERN_SIZE + 2),
      new THREE.MeshStandardMaterial({
        map: this.brickPbr.map,
        color: 0x261f1c,
        roughness: 0.96,
      }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = wallH;
    this.group.add(ceiling);

    // 5. 4x4 Grid of Monumental Carved Byzantine Columns + Vault Arches + Braziers
    const coords = [-18, -6, 6, 18];
    const colGeo = new THREE.CylinderGeometry(1.02, 1.16, wallH - 2.3, 12);
    const basePlinthGeo = new THREE.BoxGeometry(2.85, 0.65, 2.85);
    const baseStepGeo = new THREE.BoxGeometry(2.45, 0.45, 2.45);
    const torusCollarGeo = new THREE.TorusGeometry(1.16, 0.14, 8, 16);
    const neckRingGeo = new THREE.TorusGeometry(1.04, 0.11, 8, 16);
    const capitalBasketGeo = new THREE.CylinderGeometry(1.48, 1.03, 1.05, 8);
    const impostGeo = new THREE.BoxGeometry(2.92, 0.52, 2.92);
    const voluteGeo = new THREE.SphereGeometry(0.26, 8, 6);
    const glowDiscGeo = new THREE.PlaneGeometry(4.9, 4.9);

    const flameAmberMat = new THREE.MeshBasicMaterial({ color: 0xff8a24 });
    const flameCoreAmberMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
    const flameCyanMat = new THREE.MeshBasicMaterial({ color: 0x26e2e0 });
    const flameCoreCyanMat = new THREE.MeshBasicMaterial({ color: 0xd9ffff });

    const torchOrigins: Array<{ x: number; y: number; z: number; isAmber: boolean }> = [];

    for (let ix = 0; ix < coords.length; ix++) {
      for (let iz = 0; iz < coords.length; iz++) {
        const cx = coords[ix];
        const cz = coords[iz];
        if (Math.abs(cx) === 6 && Math.abs(cz) === 6) continue;

        const colGroup = new THREE.Group();
        colGroup.position.set(cx, 0, cz);

        // Stepped wet-stone plinth base
        const plinth = new THREE.Mesh(basePlinthGeo, stoneMat);
        plinth.position.y = 0.25;
        plinth.receiveShadow = true;
        colGroup.add(plinth);

        const step = new THREE.Mesh(baseStepGeo, carvedCapitalMat);
        step.position.y = 0.78;
        colGroup.add(step);

        const baseCollar = new THREE.Mesh(torusCollarGeo, carvedCapitalMat);
        baseCollar.rotation.x = Math.PI / 2;
        baseCollar.position.y = 1.08;
        colGroup.add(baseCollar);

        // Fluted damp marble shaft
        const col = new THREE.Mesh(colGeo, darkMarbleMat);
        col.position.y = 1.0 + (wallH - 2.3) / 2;
        col.castShadow = true;
        col.receiveShadow = true;
        colGroup.add(col);

        // Ornate carved Byzantine capital + astragal ring + corner volutes + impost
        const neckRing = new THREE.Mesh(neckRingGeo, carvedCapitalMat);
        neckRing.rotation.x = Math.PI / 2;
        neckRing.position.y = wallH - 1.98;
        colGroup.add(neckRing);

        const basket = new THREE.Mesh(capitalBasketGeo, carvedCapitalMat);
        basket.position.y = wallH - 1.4;
        basket.rotation.y = Math.PI / 8;
        colGroup.add(basket);

        const impost = new THREE.Mesh(impostGeo, wallBrickMat);
        impost.position.y = wallH - 0.62;
        colGroup.add(impost);

        for (const vx of [-1.18, 1.18]) {
          for (const vz of [-1.18, 1.18]) {
            const vol = new THREE.Mesh(voluteGeo, carvedCapitalMat);
            vol.position.set(vx, wallH - 1.02, vz);
            colGroup.add(vol);
          }
        }

        // Feathered underwater radial glow decal
        const isAmberCol = (ix + iz) % 2 === 0 && ix % 2 === 0;
        const glowMat = new THREE.MeshBasicMaterial({
          map: isAmberCol ? amberGlowTex : cyanGlowTex,
          transparent: true,
          opacity: isAmberCol ? 0.34 : 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const glowDisc = new THREE.Mesh(glowDiscGeo, glowMat);
        glowDisc.rotation.x = -Math.PI / 2;
        glowDisc.position.y = 0.045;
        colGroup.add(glowDisc);
        this.columnGlowSprites.push(glowDisc);

        // Ornate iron wall sconces & flickering braziers on alternating columns
        if ((ix + iz) % 2 === 0) {
          const isAmber = ix % 2 === 0;
          const dirZ = cz < 0 ? 1 : -1;
          const bx = 0;
          const bz = dirZ * 1.48;
          const by = 3.85;

          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.62), ironMat);
          bracket.position.set(bx, by - 0.15, dirZ * 1.24);
          colGroup.add(bracket);

          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.16, 0.38, 8), bronzeMat);
          bowl.position.set(bx, by + 0.02, bz);
          colGroup.add(bowl);

          const outerFlame = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.72, 7),
            isAmber ? flameAmberMat : flameCyanMat,
          );
          outerFlame.position.set(bx, by + 0.5, bz);
          colGroup.add(outerFlame);

          const innerFlame = new THREE.Mesh(
            new THREE.ConeGeometry(0.12, 0.42, 6),
            isAmber ? flameCoreAmberMat : flameCoreCyanMat,
          );
          innerFlame.position.set(bx, by + 0.42, bz);
          colGroup.add(innerFlame);

          const haloMat = new THREE.SpriteMaterial({
            map: isAmber ? amberGlowTex : cyanGlowTex,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const halo = new THREE.Sprite(haloMat);
          halo.position.set(bx, by + 0.55, bz);
          halo.scale.set(2.9, 2.9, 1);
          colGroup.add(halo);

          const pLight = new THREE.PointLight(
            isAmber ? 0xff8030 : 0x26d8d4,
            isAmber ? 2.5 : 2.3,
            24,
            1.45,
          );
          pLight.position.set(cx + bx, by + 0.75, cz + dirZ * 1.85);
          this.group.add(pLight);
          this.torchLights.push(pLight);

          this.torchFx.push({
            flameOuter: outerFlame,
            flameInner: innerFlame,
            halo,
            light: pLight,
            isAmber,
            phase: ix * 1.9 + iz * 2.7,
            baseIntensity: isAmber ? 2.5 : 2.3,
          });

          torchOrigins.push({ x: cx + bx, y: by + 0.65, z: cz + bz, isAmber });
        }

        this.group.add(colGroup);
        this.columnColliders.push({ x: cx, z: cz, radius: 1.55 });
      }
    }

    // Overhead Byzantine groin-vault arch ribs & keystone beams
    const archSpanGeo = new THREE.TorusGeometry(6.0, 0.52, 6, 16, Math.PI);
    const buildVaultRow = (isXAxis: boolean, fixedCoord: number) => {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(isXAxis ? 40 : 1.5, 1.35, isXAxis ? 1.5 : 40),
        wallBrickMat,
      );
      beam.position.set(isXAxis ? 0 : fixedCoord, wallH - 0.9, isXAxis ? fixedCoord : 0);
      this.group.add(beam);

      for (const mid of [-12, 0, 12]) {
        const arch = new THREE.Mesh(archSpanGeo, carvedCapitalMat);
        arch.position.set(isXAxis ? mid : fixedCoord, wallH - 6.8, isXAxis ? fixedCoord : mid);
        if (!isXAxis) arch.rotation.y = Math.PI / 2;
        this.group.add(arch);
      }
    };
    for (const c of [-18, 18]) {
      buildVaultRow(true, c);
      buildVaultRow(false, c);
    }

    // 6. Ceiling Grates + Subtle Vertical Volumetric Light Shafts
    const shaftPositions: Array<[number, number, number]> = [
      [0, -4, 4.4],
      [-12, -12, 3.0],
      [12, -12, 3.0],
      [-12, 12, 2.8],
      [12, 12, 2.8],
    ];
    for (const [sx, sz, bottomR] of shaftPositions) {
      // Iron ceiling grate frame + bars
      const grateGroup = new THREE.Group();
      grateGroup.position.set(sx, wallH - 0.12, sz);
      const grateFrame = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 16), ironMat);
      grateFrame.rotation.x = Math.PI / 2;
      grateGroup.add(grateFrame);
      const grateGlow = new THREE.Mesh(
        new THREE.CircleGeometry(1.25, 16),
        new THREE.MeshBasicMaterial({
          color: 0x62d8e8,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
        }),
      );
      grateGlow.rotation.x = Math.PI / 2;
      grateGlow.position.y = 0.04;
      grateGroup.add(grateGlow);
      for (let b = -1; b <= 1; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 2.45), ironMat);
        bar.position.x = b * 0.55;
        grateGroup.add(bar);
      }
      this.group.add(grateGroup);

      // Soft vertical light beam shader cone
      const shaftMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(0x52c8de) },
          uOpacity: { value: 0.16 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewPos;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mv.xyz;
            vNormalV = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewPos;
          void main() {
            vec3 N = normalize(vNormalV);
            vec3 V = normalize(vViewPos);
            float edge = pow(abs(dot(N, V)), 1.65);
            float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
            float streak = 0.8 + 0.2 * sin(vUv.x * 18.84 + uTime * 0.45) * cos(vUv.y * 8.0 - uTime * 0.6);
            float alpha = edge * vFade * streak * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, bottomR, wallH, 16, 1, true),
        shaftMat,
      );
      shaft.position.set(sx, wallH / 2, sz);
      this.group.add(shaft);
      this.lightShaftMats.push(shaftMat);

      // Soft caustic disc where shaft strikes the water
      const caustic = new THREE.Mesh(
        new THREE.PlaneGeometry(bottomR * 2.1, bottomR * 2.1),
        new THREE.MeshBasicMaterial({
          map: cyanGlowTex,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      caustic.rotation.x = -Math.PI / 2;
      caustic.position.set(sx, 0.055, sz);
      this.group.add(caustic);
      this.causticRings.push(caustic);
    }

    // 7. Rising ember sprites from braziers
    this.emberSystem = this.buildEmberSystem(torchOrigins, 5, moteTex);
    this.group.add(this.emberSystem.points);

    // 8. Drifting damp mist layers hovering just above the water
    const mistCoords: Array<[number, number, number, number, number]> = [
      [-10, -8, 22, 0.28, 0.45],
      [10, -10, 24, 0.34, 0.38],
      [0, 6, 26, 0.25, 0.52],
      [-14, 14, 20, 0.31, 0.4],
      [14, 12, 22, 0.29, 0.48],
      [0, -18, 24, 0.36, 0.35],
    ];
    for (let i = 0; i < mistCoords.length; i++) {
      const [mx, mz, scale, yPos, speed] = mistCoords[i];
      const mat = new THREE.MeshBasicMaterial({
        map: mistTex,
        color: 0x62b4c2,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = i * 1.1;
      mesh.position.set(mx, yPos, mz);
      this.group.add(mesh);
      this.mistLayers.push({ mesh, mat, baseX: mx, baseZ: mz, speed, phase: i * 1.7 });
    }

    // 9. Floating damp dust / water motes in the cistern air
    const moteCount = 150;
    const motePositions = new Float32Array(moteCount * 3);
    this.moteBaseY = new Float32Array(moteCount);
    this.motePhases = new Float32Array(moteCount);
    this.moteSpeeds = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const x = (((i * 73.17) % 100) / 100 - 0.5) * (CISTERN_SIZE - 6);
      const z = (((i * 41.93) % 100) / 100 - 0.5) * (CISTERN_SIZE - 6);
      const y = 0.8 + (((i * 19.71) % 100) / 100) * (wallH - 2.5);
      motePositions[i * 3] = x;
      motePositions[i * 3 + 1] = y;
      motePositions[i * 3 + 2] = z;
      this.moteBaseY[i] = y;
      this.motePhases[i] = i * 0.85;
      this.moteSpeeds[i] = 0.35 + ((i * 13) % 10) * 0.05;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.moteMat = new THREE.PointsMaterial({
      map: moteTex,
      color: 0xa6e8f2,
      size: 0.34,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.motePoints = new THREE.Points(moteGeo, this.moteMat);
    this.group.add(this.motePoints);

    // 10. Floor 5: 5 Antik Su Mührü Pillars
    this.buildSealPillars(darkMarbleMat, carvedCapitalMat);
    this.group.add(this.sealGroup);

    // 11. Floor 6: Sarnıç Usta Demircisi + Arcane Forge
    const smithBuilt = this.buildCisternBlacksmith(stoneMat, ironMat, cyanGlowTex, moteTex);
    this.smithHammerPivot = smithBuilt.hammerPivot;
    this.smithEmbers = smithBuilt.embers;
    this.smithSparks = smithBuilt.sparks;
    this.smithLight = smithBuilt.light;
    this.group.add(this.smithGroup);

    // 12. Floor 8: North Gorgon Sütunu
    const gorgonBuilt = this.buildGorgonPillar(darkMarbleMat, carvedCapitalMat, emeraldGlowTex);
    this.gorgonLight = gorgonBuilt.light;
    this.gorgonBeamMat = gorgonBuilt.beamMat;
    this.group.add(this.gorgonPillarGroup);

    // 13. Floor 9: Two Monumental Inverted Medusa Head Columns + Sanctuary Glow Ring
    const medusaBuilt = this.buildInvertedMedusaColumns(
      darkMarbleMat,
      carvedCapitalMat,
      emeraldGlowTex,
      sanctuaryTex,
      moteTex,
    );
    this.medusaRingOuter = medusaBuilt.ringOuter;
    this.medusaRingInner = medusaBuilt.ringInner;
    this.medusaAuraMat = medusaBuilt.auraMat;
    this.medusaSpores = medusaBuilt.spores;
    this.group.add(this.medusaColumnsGroup);
  }

  private buildEmberSystem(
    origins: Array<{ x: number; y: number; z: number; isAmber: boolean }>,
    perOrigin: number,
    spriteTex: THREE.CanvasTexture,
  ): EmberSystem {
    const count = origins.length * perOrigin;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseX = new Float32Array(count);
    const baseY = new Float32Array(count);
    const baseZ = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const cTmp = new THREE.Color();

    let idx = 0;
    for (const o of origins) {
      for (let k = 0; k < perOrigin; k++) {
        baseX[idx] = o.x;
        baseY[idx] = o.y;
        baseZ[idx] = o.z;
        positions[idx * 3] = o.x;
        positions[idx * 3 + 1] = o.y + k * 0.45;
        positions[idx * 3 + 2] = o.z;
        speeds[idx] = 0.7 + ((idx * 17) % 10) * 0.08;
        phases[idx] = idx * 1.13;
        cTmp.setHex(o.isAmber ? (k % 2 === 0 ? 0xffae42 : 0xffe082) : 0x45f2ee);
        colors[idx * 3] = cTmp.r;
        colors[idx * 3 + 1] = cTmp.g;
        colors[idx * 3 + 2] = cTmp.b;
        idx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      map: spriteTex,
      vertexColors: true,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    return {
      points: new THREE.Points(geo, mat),
      positions,
      baseX,
      baseY,
      baseZ,
      speeds,
      phases,
      count,
    };
  }

  private updateEmberSystem(sys: EmberSystem, dt: number, riseHeight = 2.6, spread = 0.26): void {
    const posAttr = sys.points.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sys.count; i++) {
      const p = sys.phases[i];
      let y = sys.positions[i * 3 + 1] + dt * sys.speeds[i];
      if (y > sys.baseY[i] + riseHeight) {
        y = sys.baseY[i];
      }
      const prog = (y - sys.baseY[i]) / riseHeight;
      const sway = Math.sin(this.elapsed * 3.1 + p) * spread * (0.4 + prog);
      const drift = Math.cos(this.elapsed * 2.4 + p * 1.3) * spread * (0.4 + prog);
      sys.positions[i * 3] = sys.baseX[i] + sway;
      sys.positions[i * 3 + 1] = y;
      sys.positions[i * 3 + 2] = sys.baseZ[i] + drift;
    }
    posAttr.needsUpdate = true;
  }

  private buildSealPillars(stoneMat: THREE.MeshStandardMaterial, capMat: THREE.MeshStandardMaterial): void {
    this.sealGroup.visible = false;
    FLOOR5_SEAL_POSITIONS.forEach(([x, z], i) => {
      const p = new THREE.Group();
      p.position.set(x, 0, z);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 0.55, 8), capMat);
      base.position.y = 0.28;
      p.add(base);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.88, 3.0, 8), stoneMat);
      pillar.position.y = 1.9;
      pillar.castShadow = true;
      p.add(pillar);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.72, 0.45, 8), capMat);
      cap.position.y = 3.55;
      p.add(cap);

      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd24c,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 8, 22), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.65;
      p.add(ring);

      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 6, 18), mat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 3.8;
      p.add(innerRing);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x58d68d,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 11.5, 10, 1, true), beamMat);
      beam.position.y = 9.2;
      p.add(beam);

      this.sealGroup.add(p);
      this.sealMeshes.push({ id: `seal_${i}`, ring, innerRing, beam, mat, beamMat });
    });
  }

  private buildCisternBlacksmith(
    stoneMat: THREE.Material,
    ironMat: THREE.Material,
    cyanGlowTex: THREE.CanvasTexture,
    moteTex: THREE.CanvasTexture,
  ): { hammerPivot: THREE.Group; embers: THREE.Mesh; sparks: EmberSystem; light: THREE.PointLight } {
    this.smithGroup.visible = false;
    this.smithGroup.position.set(CISTERN_SMITH_NPC.x, 0, CISTERN_SMITH_NPC.z);

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x454e56, metalness: 0.88, roughness: 0.24 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a074, roughness: 0.78 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x2c1b3d, roughness: 0.82 });

    // Glowing arcane forge hearth
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.1, 1.85), stoneMat);
    hearth.position.set(-2.3, 1.05, -0.4);
    hearth.castShadow = true;
    this.smithGroup.add(hearth);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 1.25), stoneMat);
    chimney.position.set(-2.3, 3.1, -0.55);
    this.smithGroup.add(chimney);

    const embers = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.36, 1.15),
      new THREE.MeshBasicMaterial({ color: 0x56ecff }),
    );
    embers.position.set(-2.3, 2.16, -0.4);
    this.smithGroup.add(embers);

    const forgeHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cyanGlowTex,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    forgeHalo.position.set(-2.3, 2.45, -0.2);
    forgeHalo.scale.set(4.0, 3.6, 1);
    this.smithGroup.add(forgeHalo);

    const light = new THREE.PointLight(0x45e6ff, 3.2, 20, 1.4);
    light.position.set(-2.0, 2.9, 0.4);
    this.smithGroup.add(light);

    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.72), metalMat);
    anvil.position.set(0, 0.41, 1.2);
    this.smithGroup.add(anvil);
    const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 6), metalMat);
    anvilHorn.rotation.z = Math.PI / 2;
    anvilHorn.position.set(0.95, 0.68, 1.2);
    this.smithGroup.add(anvilHorn);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.42, 0.62), apronMat);
    body.position.set(0, 1.45, 0);
    body.castShadow = true;
    this.smithGroup.add(body);
    for (const sx of [-0.62, 0.62]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.44), ironMat);
      pauldron.position.set(sx, 2.02, 0);
      this.smithGroup.add(pauldron);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), skinMat);
    head.position.set(0, 2.48, 0);
    this.smithGroup.add(head);

    const hammerPivot = new THREE.Group();
    hammerPivot.position.set(0.65, 1.98, 0.1);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.95), stoneMat);
    handle.position.set(0, -0.45, 0.55);
    hammerPivot.add(handle);
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.48), metalMat);
    hMesh.position.set(0, -0.45, 0.98);
    hammerPivot.add(hMesh);
    this.smithGroup.add(hammerPivot);

    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.08, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0x52e5ff }),
    );
    marker.position.set(0, 3.7, 0);
    marker.name = 'smithMarker';
    this.smithGroup.add(marker);

    const sparks = this.buildEmberSystem(
      [{ x: -2.3, y: 2.25, z: -0.4, isAmber: false }],
      14,
      moteTex,
    );
    this.smithGroup.add(sparks.points);

    return { hammerPivot, embers, sparks, light };
  }

  private buildGorgonPillar(
    stoneMat: THREE.Material,
    capMat: THREE.Material,
    emeraldGlowTex: THREE.CanvasTexture,
  ): { light: THREE.PointLight; beamMat: THREE.MeshBasicMaterial } {
    this.gorgonPillarGroup.visible = false;
    this.gorgonPillarGroup.position.set(FLOOR8_GORGON_POS[0], 0, FLOOR8_GORGON_POS[1]);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.35, 0.8, 8), capMat);
    base.position.y = 0.4;
    this.gorgonPillarGroup.add(base);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.72, 3.6, 8), stoneMat);
    ped.position.y = 2.6;
    ped.castShadow = true;
    this.gorgonPillarGroup.add(ped);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.16, 8, 16), capMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 4.35;
    this.gorgonPillarGroup.add(collar);

    const keySlot = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshBasicMaterial({ color: 0x62ff9b }),
    );
    keySlot.position.y = 5.2;
    keySlot.name = 'gorgonSlot';
    this.gorgonPillarGroup.add(keySlot);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x45ff82,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.4, 9.5, 12, 1, true), beamMat);
    beam.position.y = 9.0;
    this.gorgonPillarGroup.add(beam);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: emeraldGlowTex,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.y = 5.2;
    glow.scale.set(4.5, 4.5, 1);
    this.gorgonPillarGroup.add(glow);

    const light = new THREE.PointLight(0x45ff82, 2.2, 20, 1.5);
    light.position.set(0, 5.2, 1.2);
    this.gorgonPillarGroup.add(light);

    return { light, beamMat };
  }

  private buildInvertedMedusaColumns(
    stoneMat: THREE.Material,
    capMat: THREE.Material,
    emeraldGlowTex: THREE.CanvasTexture,
    sanctuaryTex: THREE.CanvasTexture,
    moteTex: THREE.CanvasTexture,
  ): {
    ringOuter: THREE.Mesh;
    ringInner: THREE.Mesh;
    auraMat: THREE.MeshBasicMaterial;
    spores: EmberSystem;
  } {
    this.medusaColumnsGroup.visible = false;
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xb1a898,
      roughness: 0.62,
      metalness: 0.14,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x52ff62 });
    const snakeMat = new THREE.MeshStandardMaterial({
      color: 0x2f6844,
      roughness: 0.48,
      metalness: 0.16,
    });

    for (const sx of [-11, 11]) {
      const grp = new THREE.Group();
      grp.position.set(sx, 0, -21);

      // Submerged stone sanctuary dais
      const dais = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 4.8), capMat);
      dais.position.y = 0.08;
      grp.add(dais);

      // Tall column rising above the inverted sculpted Medusa head
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.62, 10.6, 12), stoneMat);
      col.position.y = 8.4;
      col.castShadow = true;
      grp.add(col);

      const capRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.18, 8, 18), capMat);
      capRing.rotation.x = Math.PI / 2;
      capRing.position.y = 3.25;
      grp.add(capRing);

      // Sculpted upside-down Medusa head block with carved features
      const headPivot = new THREE.Group();
      headPivot.position.y = 1.72;
      headPivot.rotation.z = Math.PI; // Inverted!

      const head = new THREE.Mesh(new THREE.BoxGeometry(2.85, 3.1, 2.85), headMat);
      head.castShadow = true;
      headPivot.add(head);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.38, 0.42), capMat);
      brow.position.set(0, 0.72, 1.38);
      headPivot.add(brow);

      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.52), headMat);
      nose.position.set(0, 0.08, 1.48);
      headPivot.add(nose);

      const lips = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.34), capMat);
      lips.position.set(0, -0.78, 1.38);
      headPivot.add(lips);

      for (const ex of [-0.62, 0.62]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.24), eyeMat);
        eye.position.set(ex, 0.42, 1.44);
        headPivot.add(eye);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: emeraldGlowTex,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        halo.position.set(ex, 0.42, 1.62);
        halo.scale.set(1.5, 1.1, 1);
        headPivot.add(halo);
        this.medusaEyeHalos.push(halo);
      }

      grp.add(headPivot);

      // Writhing sculpted serpent locks curving around the submerged base
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const snake = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.17, 7, 12), snakeMat);
        snake.position.set(Math.cos(a) * 1.56, 0.42 + (i % 2) * 0.52, Math.sin(a) * 1.56);
        snake.rotation.y = a;
        snake.rotation.x = 0.28 * (i % 2 === 0 ? 1 : -1);
        grp.add(snake);
      }

      // Eerie green-jade uplight framing the Medusa sanctuary
      const mLight = new THREE.PointLight(0x36e668, 3.4, 26, 1.4);
      mLight.position.set(0, 2.5, 2.8);
      grp.add(mLight);
      this.medusaLights.push(mLight);

      this.medusaColumnsGroup.add(grp);
    }

    // Deep Sanctuary Glow Ring resting on the dark obsidian water of Floor 9
    const auraMat = new THREE.MeshBasicMaterial({
      map: sanctuaryTex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringOuter = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), auraMat);
    ringOuter.rotation.x = -Math.PI / 2;
    ringOuter.position.set(0, 0.06, -4);
    this.medusaColumnsGroup.add(ringOuter);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x39ff88,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringInner = new THREE.Mesh(new THREE.RingGeometry(8.8, 9.25, 48), innerRingMat);
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.set(0, 0.075, -4);
    this.medusaColumnsGroup.add(ringInner);

    // Rising abyssal emerald spores around the Medusa altar & columns
    const sporeOrigins: Array<{ x: number; y: number; z: number; isAmber: boolean }> = [
      { x: -11, y: 0.4, z: -20, isAmber: false },
      { x: 11, y: 0.4, z: -20, isAmber: false },
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      sporeOrigins.push({
        x: Math.cos(a) * 9.5,
        y: 0.2,
        z: -4 + Math.sin(a) * 9.5,
        isAmber: false,
      });
    }
    const spores = this.buildEmberSystem(sporeOrigins, 5, moteTex);
    this.medusaColumnsGroup.add(spores.points);

    return { ringOuter, ringInner, auraMat, spores };
  }

  public setFloorState(
    floor: number,
    sealsOpened: number,
    smithSpawned: boolean,
    hasMedusaKey: boolean,
  ): void {
    this.currentFloor = floor;
    const depth = (floor - 1) / 8;

    if (floor === 9) {
      this.waterShaderMat.uniforms.uDeepColor.value.setHex(0x05090d);
      this.waterShaderMat.uniforms.uShallowColor.value.setHex(0x0b241d);
      this.waterShaderMat.uniforms.uGlowColor.value.setHex(0x32eb78);
      this.waterShaderMat.uniforms.uReflectivity.value = 0.92;
      this.waterShaderMat.uniforms.uMedusaActive.value = 1.0;

      for (const sm of this.lightShaftMats) {
        sm.uniforms.uColor.value.setHex(0x36c978);
        sm.uniforms.uOpacity.value = 0.13;
      }
      for (const m of this.mistLayers) {
        m.mat.color.setHex(0x2d8a5c);
        m.mat.opacity = 0.22;
      }
      this.moteMat.color.setHex(0x7effaa);
    } else {
      const dr = Math.round(9 * (1 - depth * 0.45));
      const dg = Math.round(29 * (1 - depth * 0.4));
      const db = Math.round(40 * (1 - depth * 0.35));
      this.waterShaderMat.uniforms.uDeepColor.value.setRGB(dr / 255, dg / 255, db / 255);

      const sr = Math.round(22 * (1 - depth * 0.5));
      const sg = Math.round(74 * (1 - depth * 0.4));
      const sb = Math.round(94 * (1 - depth * 0.35));
      this.waterShaderMat.uniforms.uShallowColor.value.setRGB(sr / 255, sg / 255, sb / 255);
      this.waterShaderMat.uniforms.uGlowColor.value.setHex(0x28c8d8);
      this.waterShaderMat.uniforms.uReflectivity.value = 0.62;
      this.waterShaderMat.uniforms.uMedusaActive.value = 0.0;

      for (const sm of this.lightShaftMats) {
        sm.uniforms.uColor.value.setHex(0x52c8de);
        sm.uniforms.uOpacity.value = 0.16 - depth * 0.04;
      }
      for (const m of this.mistLayers) {
        m.mat.color.setHex(0x62b4c2);
        m.mat.opacity = 0.14 + depth * 0.06;
      }
      this.moteMat.color.setHex(0xa6e8f2);
    }

    this.sealGroup.visible = floor === 5;
    if (floor === 5) {
      this.sealMeshes.forEach((s, idx) => {
        const opened = idx < sealsOpened;
        s.mat.color.setHex(opened ? 0x58d68d : 0xffd24c);
        s.beamMat.opacity = opened ? 0.22 : 0.0;
      });
    }

    this.smithGroup.visible = floor === 6 && smithSpawned;
    this.gorgonPillarGroup.visible = floor === 8;
    if (floor === 8) {
      const slot = this.gorgonPillarGroup.getObjectByName('gorgonSlot') as THREE.Mesh | undefined;
      if (slot) {
        (slot.material as THREE.MeshBasicMaterial).color.setHex(hasMedusaKey ? 0x39ff14 : 0x5c6b73);
      }
      this.gorgonBeamMat.opacity = hasMedusaKey ? 0.26 : 0.04;
      this.gorgonLight.intensity = hasMedusaKey ? 3.2 : 0.8;
    }
    this.medusaColumnsGroup.visible = floor === 9;
  }

  public getSealProps(sealsOpened: number): DungeonPropInfo[] {
    return FLOOR5_SEAL_POSITIONS.map(([x, z], i) => ({
      id: `seal_${i}`,
      kind: 'seal',
      name: `Antik Su Mührü #${i + 1}`,
      x,
      z,
      opened: i < sealsOpened,
    }));
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.waterShaderMat.uniforms.uTime.value = this.elapsed;

    // Flickering warm-amber & mystic-turquoise torches, flames, halos, and lights
    for (let i = 0; i < this.torchFx.length; i++) {
      const tf = this.torchFx[i];
      const f1 = Math.sin(this.elapsed * 6.8 + tf.phase);
      const f2 = Math.sin(this.elapsed * 13.7 + tf.phase * 1.7) * 0.45;
      const flicker = 0.85 + (f1 + f2) * 0.14;

      tf.flameOuter.scale.set(
        0.92 + Math.sin(this.elapsed * 9.2 + tf.phase) * 0.12,
        flicker * 1.08,
        0.92 + Math.cos(this.elapsed * 8.4 + tf.phase) * 0.12,
      );
      tf.flameInner.scale.set(0.95, 0.9 + (f1 * 0.2 + 0.15), 0.95);
      const haloScale = 2.65 + (flicker - 0.85) * 2.2;
      tf.halo.scale.set(haloScale, haloScale, 1);
      if (tf.light) {
        tf.light.intensity = tf.baseIntensity * flicker * (this.currentFloor === 9 ? 0.65 : 1.0);
      }
    }

    // Subtle underwater column glow breathing
    for (let i = 0; i < this.columnGlowSprites.length; i++) {
      const s = 1 + Math.sin(this.elapsed * 1.8 + i * 0.9) * 0.08;
      this.columnGlowSprites[i].scale.set(s, s, 1);
    }

    // Animated light shafts & water caustics
    for (const sm of this.lightShaftMats) {
      sm.uniforms.uTime.value = this.elapsed;
    }
    for (let i = 0; i < this.causticRings.length; i++) {
      const sc = 0.94 + Math.sin(this.elapsed * 1.5 + i * 1.2) * 0.1;
      this.causticRings[i].scale.set(sc, sc, 1);
      this.causticRings[i].rotation.z += dt * (i % 2 === 0 ? 0.08 : -0.06);
    }

    // Rising embers from braziers
    this.updateEmberSystem(this.emberSystem, dt, 2.5, 0.25);

    // Drifting damp mist layers
    for (const m of this.mistLayers) {
      m.mesh.position.x = m.baseX + Math.sin(this.elapsed * m.speed * 0.4 + m.phase) * 3.8;
      m.mesh.position.z = m.baseZ + Math.cos(this.elapsed * m.speed * 0.32 + m.phase) * 3.2;
      m.mesh.rotation.z += dt * 0.025 * (m.phase % 2 > 1 ? 1 : -1);
    }

    // Drifting damp dust motes
    const moteAttr = this.motePoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.moteBaseY.length; i++) {
      const p = this.motePhases[i];
      const y = this.moteBaseY[i] + Math.sin(this.elapsed * this.moteSpeeds[i] + p) * 0.95;
      moteAttr.setY(i, y);
    }
    moteAttr.needsUpdate = true;

    // Floor 5 seal ring animation
    if (this.sealGroup.visible) {
      this.sealMeshes.forEach((s, i) => {
        s.ring.rotation.z += dt * (1.2 + i * 0.1);
        s.innerRing.rotation.z -= dt * (1.8 + i * 0.15);
        s.innerRing.position.y = 3.8 + Math.sin(this.elapsed * 2.6 + i) * 0.14;
      });
    }

    // Floor 6 Cistern Blacksmith idle hammer swing & arcane sparks
    if (this.smithGroup.visible) {
      const sw = Math.sin(this.elapsed * 2.6);
      this.smithHammerPivot.rotation.x = sw > 0 ? -sw * 0.9 : -sw * 0.2;
      const m = this.smithGroup.getObjectByName('smithMarker');
      if (m) m.rotation.y += dt * 2.2;
      this.smithEmbers.scale.y = 0.92 + Math.sin(this.elapsed * 7.5) * 0.14;
      this.smithLight.intensity = 3.0 + Math.sin(this.elapsed * 6.2) * 0.45;
      this.updateEmberSystem(this.smithSparks, dt, 2.2, 0.35);
    }

    // Floor 8 Gorgon Pillar crystal float
    if (this.gorgonPillarGroup.visible) {
      const slot = this.gorgonPillarGroup.getObjectByName('gorgonSlot');
      if (slot) {
        slot.rotation.y += dt * 2.4;
        slot.position.y = 5.2 + Math.sin(this.elapsed * 3.0) * 0.2;
      }
    }

    // Floor 9 Inverted Medusa Sanctuary pulsing rings & spores
    if (this.medusaColumnsGroup.visible) {
      this.medusaRingOuter.rotation.z += dt * 0.08;
      const pulse = 1.0 + Math.sin(this.elapsed * 1.9) * 0.035;
      this.medusaRingInner.scale.set(pulse, pulse, 1);
      this.medusaAuraMat.opacity = 0.72 + Math.sin(this.elapsed * 1.7) * 0.14;
      for (let i = 0; i < this.medusaEyeHalos.length; i++) {
        const es = 1.35 + Math.sin(this.elapsed * 3.6 + i) * 0.22;
        this.medusaEyeHalos[i].scale.set(es, es * 0.78, 1);
      }
      for (let i = 0; i < this.medusaLights.length; i++) {
        this.medusaLights[i].intensity = 3.1 + Math.sin(this.elapsed * 2.8 + i * 1.5) * 0.55;
      }
      this.updateEmberSystem(this.medusaSpores, dt, 4.2, 0.55);
    }
  }

  public clampPosition(x: number, z: number, radius = 0.65): { x: number; z: number } {
    const limit = CISTERN_HALF - 1.8 - radius;
    let nx = Math.max(-limit, Math.min(limit, x));
    let nz = Math.max(-limit, Math.min(limit, z));

    for (const c of this.columnColliders) {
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
    return { x: nx, z: nz };
  }

  public dispose(): void {
    disposeObjectTree(this.group);
    this.extraTextures.forEach((t) => t.dispose());
    this.brickPbr.dispose();
    this.wetStonePbr.dispose();
    this.stoneTex.dispose();
    this.waterTex.dispose();
  }
}
