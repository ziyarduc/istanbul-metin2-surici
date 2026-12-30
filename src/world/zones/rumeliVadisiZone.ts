import * as THREE from 'three';
import type { NpcInfo } from '../../types/game';
import type { CircleCollider, RectCollider } from '../istanbulArchitecture';
import {
  createByzantineWallPbr,
  createMacroNoiseTexture,
  createStoneWallTexture,
  createWetStonePbr,
  createWoodTexture,
} from '../textures';
import { buildFerryCaptainMesh, disposeObjectTree, type BuiltZoneScene } from './zoneTypes';

export const RUMELI_HALF = 130; // 260m x 260m

interface IslandDef {
  cx: number;
  cz: number;
  radius: number;
  height: number;
}

const ISLANDS: IslandDef[] = [
  { cx: 0, cz: 0, radius: 34, height: 2.4 }, // Center Rumeli Hisarı fortress island
  { cx: 0, cz: 76, radius: 28, height: 1.6 }, // South ferry landing / safe island
  { cx: -74, cz: 4, radius: 28, height: 1.8 }, // West island
  { cx: 74, cz: 4, radius: 28, height: 1.8 }, // East island
  { cx: 0, cz: -76, radius: 28, height: 2.0 }, // North island
];

interface BridgeDef {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
  archHeight: number;
}

const BRIDGES: BridgeDef[] = [
  { x1: 0, z1: 31, x2: 0, z2: 52, halfWidth: 5.5, archHeight: 3.1 }, // South <-> Center
  { x1: 0, z1: -31, x2: 0, z2: -52, halfWidth: 5.5, archHeight: 3.2 }, // Center <-> North
  { x1: -31, z1: 2, x2: -49, z2: 2, halfWidth: 5.5, archHeight: 3.0 }, // West <-> Center
  { x1: 31, z1: 2, x2: 49, z2: 2, halfWidth: 5.5, archHeight: 3.0 }, // East <-> Center
];

function getBridgeHeight(x: number, z: number): number | null {
  for (const b of BRIDGES) {
    const minX = Math.min(b.x1, b.x2);
    const maxX = Math.max(b.x1, b.x2);
    const minZ = Math.min(b.z1, b.z2);
    const maxZ = Math.max(b.z1, b.z2);
    const horiz = Math.abs(b.x2 - b.x1) > Math.abs(b.z2 - b.z1);
    if (horiz) {
      if (x >= minX - 3 && x <= maxX + 3 && Math.abs(z - b.z1) <= b.halfWidth) {
        const t = Math.max(0, Math.min(1, (x - minX) / (maxX - minX)));
        return 1.65 + Math.sin(t * Math.PI) * b.archHeight;
      }
    } else {
      if (z >= minZ - 3 && z <= maxZ + 3 && Math.abs(x - b.x1) <= b.halfWidth) {
        const t = Math.max(0, Math.min(1, (z - minZ) / (maxZ - minZ)));
        return 1.65 + Math.sin(t * Math.PI) * b.archHeight;
      }
    }
  }
  return null;
}

export function isRumeliWalkable(x: number, z: number): boolean {
  if (getBridgeHeight(x, z) !== null) return true;
  for (const isl of ISLANDS) {
    if (Math.hypot(x - isl.cx, z - isl.cz) <= isl.radius - 1.4) return true;
  }
  return false;
}

export function getRumeliHeight(x: number, z: number): number {
  const bh = getBridgeHeight(x, z);
  if (bh !== null) return bh;

  let h = -2.2;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.cx, z - isl.cz);
    if (d < isl.radius + 8) {
      const t = Math.max(0, Math.min(1, 1 - d / (isl.radius + 2)));
      const ih = -2.2 + Math.pow(t, 0.42) * (isl.height + 2.2) + Math.sin(x * 0.1 + z * 0.1) * 0.14;
      if (ih > h) h = ih;
    }
  }
  return Number.isFinite(h) ? h : 0;
}

function createSoftRadialTex(inner: string, mid: string, size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(0.75, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createMistPatchTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const puffs: Array<[number, number, number, number]> = [
    [0.5, 0.5, 0.46, 0.28],
    [0.34, 0.45, 0.28, 0.2],
    [0.68, 0.56, 0.29, 0.19],
    [0.48, 0.65, 0.26, 0.15],
  ];
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px * size, py * size, 0, px * size, py * size, pr * size);
    g.addColorStop(0, `rgba(215, 232, 238, ${a})`);
    g.addColorStop(0.55, `rgba(165, 198, 210, ${a * 0.42})`);
    g.addColorStop(1, 'rgba(120, 160, 178, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFortressBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#a31c1e');
  grad.addColorStop(0.72, '#731115');
  grad.addColorStop(1, '#44090c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  ctx.strokeStyle = '#e0b94f';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 56, 118);

  ctx.fillStyle = '#efd06b';
  ctx.beginPath();
  ctx.arc(32, 48, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b1619';
  ctx.beginPath();
  ctx.arc(37, 48, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEnamelSignTex(
  line1: string,
  line2?: string,
  bgHex = '#0f3f7a',
  borderHex = '#f2f0e8',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = line2 ? 96 : 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  ctx.fillStyle = '#f8f8f2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText(line1, canvas.width / 2, 34);
    ctx.font = '600 17px sans-serif';
    ctx.fillStyle = '#e7cf7a';
    ctx.fillText(line2, canvas.width / 2, 66);
  } else {
    ctx.font = 'bold 27px sans-serif';
    ctx.fillText(line1, canvas.width / 2, canvas.height / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTeaClothTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const step = 16;
  for (let y = 0; y < 64; y += step) {
    for (let x = 0; x < 64; x += step) {
      const even = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = even ? '#a82220' : '#f2eadc';
      ctx.fillRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface GullState {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  radius: number;
  baseY: number;
  speed: number;
  phase: number;
}

export function buildRumeliVadisiZone(): BuiltZoneScene {
  const group = new THREE.Group();
  const circleColliders: CircleCollider[] = [];
  const rectColliders: RectCollider[] = [];
  const extraTextures: THREE.Texture[] = [];

  const stoneTex = createStoneWallTexture(3, 2);
  const woodTex = createWoodTexture();
  const byzantinePbr = createByzantineWallPbr(3, 3, 8);
  const wetStonePbr = createWetStonePbr(4, 2, 8);
  const macroNoiseTex = createMacroNoiseTexture(4);
  macroNoiseTex.repeat.set(6, 6);
  const warmGlowTex = createSoftRadialTex('rgba(255,244,200,0.95)', 'rgba(255,152,48,0.52)');
  const mistTex = createMistPatchTexture(256);
  const bannerTex = createFortressBannerTexture();

  extraTextures.push(macroNoiseTex, warmGlowTex, mistTex, bannerTex);

  // Shimmering Bosphorus Strait ShaderMaterial with dynamic foam around all 5 rocky islands
  const islandUniforms = ISLANDS.map((isl) => new THREE.Vector3(isl.cx, isl.cz, isl.radius + 1.8));
  const seaShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uIslands: { value: islandUniforms },
      uDeepColor: { value: new THREE.Color(0x093545) },
      uShallowColor: { value: new THREE.Color(0x146d7b) },
      uSunColor: { value: new THREE.Color(0xffd28a) },
      uSkyColor: { value: new THREE.Color(0xb8cad4) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.14 + uTime * 1.45) * 0.11
              + cos(wp.z * 0.18 - uTime * 1.25) * 0.09
              + sin((wp.x - wp.z) * 0.09 + uTime * 0.85) * 0.05;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uIslands[5];
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;

        // Compute minimum signed distance to any island shoreline
        float minDist = 100.0;
        for (int i = 0; i < 5; i++) {
          float d = length(p - uIslands[i].xy) - uIslands[i].z;
          minDist = min(minDist, d);
        }

        // Bosphorus current flow lines + dual wave normals
        float flow = sin(p.y * 0.22 - uTime * 1.55 + sin(p.x * 0.09) * 2.2);
        float crossW = cos(p.x * 0.28 + uTime * 1.2 + cos(p.y * 0.17) * 1.5);
        float ripple = sin((p.x + p.y) * 0.55 + uTime * 2.1) * 0.08;
        vec3 N = normalize(vec3(crossW * 0.17 + ripple, 1.0, flow * 0.18 - ripple));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        float shallowMix = 1.0 - smoothstep(0.0, 14.0, max(0.0, minDist));
        vec3 baseCol = mix(uDeepColor, uShallowColor, shallowMix * 0.85 + 0.12 * (0.5 + 0.5 * flow));
        baseCol = mix(baseCol, uSkyColor, fresnel * 0.42);

        // Golden-hour sun shimmer streaks on Bosphorus strait
        vec3 sunDir = normalize(vec3(0.42, 0.28, -0.82));
        float spec = pow(max(dot(reflect(-sunDir, N), V), 0.0), 48.0);
        float glint = pow(max(dot(reflect(-sunDir, N), V), 0.0), 11.0) * 0.14;
        baseCol += uSunColor * (spec * 1.15 + glint);

        // Animated lapping white foam rings around every rocky island
        float surfWave = sin(uTime * 2.0 + atan(p.y, p.x) * 6.0 + minDist * 0.7) * 0.55;
        float foamOuter = smoothstep(2.9, 0.15, abs(minDist - 0.85 - surfWave));
        float foamInner = smoothstep(1.25, 0.0, abs(minDist - 0.15 + surfWave * 0.4));
        float foamBand = clamp(foamOuter * 0.72 + foamInner * 0.85, 0.0, 0.92);
        // Subtle foam crests on open water currents
        float whitecap = smoothstep(0.9, 1.0, flow * crossW) * 0.22;

        vec3 finalCol = mix(baseCol, vec3(0.93, 0.96, 0.97), clamp(foamBand + whitecap, 0.0, 0.94));
        float alpha = clamp(0.84 + fresnel * 0.13 + foamBand * 0.14, 0.8, 0.98);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
  const seaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(RUMELI_HALF * 2.45, RUMELI_HALF * 2.45, 72, 72),
    seaShaderMat,
  );
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.y = 0.0;
  group.add(seaMesh);

  // Materials
  const rockMat = new THREE.MeshStandardMaterial({
    map: wetStonePbr.map,
    normalMap: wetStonePbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: wetStonePbr.roughnessMap,
    color: 0x6f7066,
    roughness: 0.88,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: macroNoiseTex,
    color: 0x526e44,
    roughness: 0.94,
  });
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x9b907d,
    roughness: 0.88,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xa69b84,
    roughness: 0.84,
  });
  const castleMat = new THREE.MeshStandardMaterial({
    map: byzantinePbr.map,
    normalMap: byzantinePbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: byzantinePbr.roughnessMap,
    color: 0x968773,
    roughness: 0.89,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x384148, roughness: 0.72, metalness: 0.24 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.52, metalness: 0.82 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x7a5c30, roughness: 0.42, metalness: 0.75 });
  const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe49a });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });

  // 1. Build 4 rocky islands + south safe ferry island + shoreline cliff boulders
  const boulderGeo = new THREE.DodecahedronGeometry(1.9, 0);
  const boulders = new THREE.InstancedMesh(boulderGeo, rockMat, 75);
  const dummy = new THREE.Object3D();
  let bPlaced = 0;

  ISLANDS.forEach((isl, idx) => {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(isl.radius, isl.radius + 5.6, isl.height + 3.4, 24),
      rockMat,
    );
    base.position.set(isl.cx, (isl.height - 3.4) / 2, isl.cz);
    base.receiveShadow = true;
    group.add(base);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(isl.radius - 1.1, isl.radius + 0.2, 0.4, 24),
      idx === 1 ? plazaStoneMat : grassMat,
    );
    cap.position.set(isl.cx, isl.height + 0.05, isl.cz);
    cap.receiveShadow = true;
    group.add(cap);

    // Low decorative weathered stone rim around center Rumeli island
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(isl.radius - 0.6, 0.45, 6, 32),
      rockMat,
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.set(isl.cx, isl.height + 0.12, isl.cz);
    group.add(trim);

    // Shoreline boulders around waterline for rugged rocky silhouette
    const countOnIsl = idx === 0 ? 18 : 14;
    for (let k = 0; k < countOnIsl && bPlaced < 75; k++) {
      const a = (k / countOnIsl) * Math.PI * 2 + idx * 0.5;
      const rx = isl.cx + Math.cos(a) * (isl.radius + 2.4);
      const rz = isl.cz + Math.sin(a) * (isl.radius + 2.4);
      // Avoid bridge approaches
      if (Math.abs(rx) < 8 || Math.abs(rz - 2) < 8) continue;
      const sc = 0.7 + ((k * 13 + idx * 7) % 10) * 0.1;
      dummy.position.set(rx, -0.15 + sc * 0.55, rz);
      dummy.rotation.set(k * 0.4, a, k * 0.3);
      dummy.scale.set(sc * 1.4, sc * 0.9, sc * 1.15);
      dummy.updateMatrix();
      boulders.setMatrixAt(bPlaced, dummy.matrix);
      bPlaced++;
    }
  });
  boulders.count = bPlaced;
  group.add(boulders);

  // Track lanterns, flames, and waving banners for animation
  const lanternHalos: THREE.Sprite[] = [];
  const flames: Array<{ mesh: THREE.Mesh; halo: THREE.Sprite; phase: number }> = [];
  const wavingBanners: Array<{ mesh: THREE.Mesh; phase: number; baseRotY: number }> = [];

  const addBridgeLantern = (lx: number, ly: number, lz: number) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.55, 0.68), bridgeMat);
    post.position.set(lx, ly + 0.75, lz);
    post.castShadow = true;
    group.add(post);

    const ironStem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.25, 6), ironMat);
    ironStem.position.set(lx, ly + 2.05, lz);
    group.add(ironStem);

    const glass = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lanternGlassMat);
    glass.position.set(lx, ly + 2.82, lz);
    group.add(glass);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), ironMat);
    cap.position.set(lx, ly + 3.12, lz);
    group.add(cap);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(lx, ly + 2.82, lz);
    halo.scale.set(2.9, 2.9, 1);
    group.add(halo);
    lanternHalos.push(halo);
  };

  const addBrazier = (bx: number, by: number, bz: number, phase: number, scale = 1.0) => {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5 * scale, 0.26 * scale, 0.62 * scale, 8),
      ironMat,
    );
    bowl.position.set(bx, by + 0.31 * scale, bz);
    group.add(bowl);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36 * scale, 1.05 * scale, 6),
      new THREE.MeshBasicMaterial({ color: 0xff8b28 }),
    );
    flame.position.set(bx, by + 1.0 * scale, bz);
    group.add(flame);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(bx, by + 1.05 * scale, bz);
    halo.scale.set(3.8 * scale, 3.8 * scale, 1);
    group.add(halo);
    flames.push({ mesh: flame, halo, phase });
  };

  // 2. Walkable arched stone bridges with parapets, coping caps, stone piers & lanterns
  for (const b of BRIDGES) {
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const len = Math.hypot(dx, dz) + 8;
    const cx = (b.x1 + b.x2) / 2;
    const cz = (b.z1 + b.z2) / 2;
    const horiz = Math.abs(dx) > Math.abs(dz);
    const segs = 10;

    for (let s = 0; s < segs; s++) {
      const t = (s + 0.5) / segs;
      const sx = horiz ? Math.min(b.x1, b.x2) - 4 + t * len : cx;
      const sz = horiz ? cz : Math.min(b.z1, b.z2) - 4 + t * len;
      const sy = 1.65 + Math.sin(t * Math.PI) * b.archHeight;
      const segW = horiz ? len / segs + 0.5 : b.halfWidth * 2;
      const segD = horiz ? b.halfWidth * 2 : len / segs + 0.5;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.95, segD), bridgeMat);
      deck.position.set(sx, sy - 0.45, sz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      // Stepped stone parapets with coping caps
      for (const side of [-1, 1]) {
        const rx = horiz ? sx : sx + side * (b.halfWidth - 0.22);
        const rz = horiz ? sz + side * (b.halfWidth - 0.22) : sz;
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? segW : 0.48, 0.95, horiz ? 0.48 : segD),
          bridgeMat,
        );
        rail.position.set(rx, sy + 0.48, rz);
        rail.castShadow = true;
        group.add(rail);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? segW + 0.08 : 0.68, 0.22, horiz ? 0.68 : segD + 0.08),
          plazaStoneMat,
        );
        cap.position.set(rx, sy + 1.02, rz);
        group.add(cap);

        // Place glowing stone lanterns at bridge entrances and apex
        if (s === 0 || s === segs - 1 || s === Math.floor(segs / 2)) {
          addBridgeLantern(rx, sy, rz);
        }
      }
    }

    // Twin masonry arch piers anchoring the bridge into the Bosphorus
    for (const side of [-1, 1]) {
      const px = horiz ? cx + side * 6.5 : cx;
      const pz = horiz ? cz : cz + side * 6.5;
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? 2.4 : b.halfWidth * 2 + 1.4, 5.2, horiz ? b.halfWidth * 2 + 1.4 : 2.4),
        rockMat,
      );
      pier.position.set(px, 1.0, pz);
      group.add(pier);
    }
  }

  // 3. Dramatic Rumeli Hisarı Fortress on the center island (courtyard stays wide open!)
  const merlonGeo = new THREE.BoxGeometry(1.15, 1.45, 1.15);
  const towerPositions: Array<[number, number, number]> = [
    [-19, -19, 18.5],
    [19, -19, 18.5],
    [-19, 19, 16.5],
    [19, 19, 16.5],
  ];
  towerPositions.forEach(([tx, tz, th], idx) => {
    // Flared wet stone talus base
    const talus = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 6.1, 2.8, 12), rockMat);
    talus.position.set(tx, 2.4 + 1.2, tz);
    group.add(talus);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 5.05, th, 12), castleMat);
    tower.position.set(tx, 2.4 + th / 2, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    // Projecting machicolation corbel ring near battlements
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(5.05, 4.55, 1.1, 12), plazaStoneMat);
    ring.position.set(tx, 2.4 + th - 0.65, tz);
    group.add(ring);

    // Crenellated merlons encircling turret top
    for (let m = 0; m < 10; m++) {
      const a = (m / 10) * Math.PI * 2;
      const merlon = new THREE.Mesh(merlonGeo, castleMat);
      merlon.position.set(tx + Math.cos(a) * 4.7, 2.4 + th + 0.55, tz + Math.sin(a) * 4.7);
      merlon.rotation.y = -a;
      group.add(merlon);
    }

    // Tall conical lead-slate roof + brass finial spire
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5.25, 5.2, 12), roofMat);
    cone.position.set(tx, 2.4 + th + 2.9, tz);
    cone.castShadow = true;
    group.add(cone);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), bronzeMat);
    finial.position.set(tx, 2.4 + th + 5.9, tz);
    group.add(finial);

    // Flagpole & waving crimson/gold fortress banner
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 6), ironMat);
    pole.position.set(tx, 2.4 + th + 7.8, tz);
    group.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.85, 4, 1), bannerMat);
    flag.position.set(tx + 1.65, 2.4 + th + 9.2, tz);
    group.add(flag);
    wavingBanners.push({ mesh: flag, phase: idx * 1.4, baseRotY: 0 });

    // Hanging wall banner facing courtyard
    const faceAngle = Math.atan2(-tx, -tz);
    const wallFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 4.6), bannerMat);
    wallFlag.position.set(tx + Math.sin(faceAngle) * 4.95, 2.4 + th * 0.58, tz + Math.cos(faceAngle) * 4.95);
    wallFlag.rotation.y = faceAngle;
    group.add(wallFlag);
    wavingBanners.push({ mesh: wallFlag, phase: idx * 1.9 + 0.7, baseRotY: faceAngle });

    // Flickering tower brazier facing the courtyard + 1 warm point light per tower
    const bx = tx + Math.sin(faceAngle) * 4.65;
    const bz = tz + Math.cos(faceAngle) * 4.65;
    addBrazier(bx, 2.4 + th + 0.05, bz, idx * 1.5, 1.25);

    const tLight = new THREE.PointLight(0xff8c32, 3.0, 32, 1.4);
    tLight.position.set(bx, 2.4 + th + 1.6, bz);
    group.add(tLight);

    circleColliders.push({ x: tx, z: tz, radius: 4.8 });
  });

  // 4 Wide Cardinal Fortress Gate Portals (framing bridge entries, completely walkable!)
  const gateCoords: Array<[number, number, number]> = [
    [0, 29, 0],
    [0, -29, 0],
    [-29, 2, Math.PI / 2],
    [29, 2, Math.PI / 2],
  ];
  gateCoords.forEach(([gx, gz, rotY], idx) => {
    const gate = new THREE.Group();
    gate.position.set(gx, 2.4, gz);
    gate.rotation.y = rotY;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.85, 8, 18, Math.PI), castleMat);
    arch.position.y = 3.2;
    gate.add(arch);
    for (const sx of [-6.4, 6.4]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 4.4, 2.2), castleMat);
      jamb.position.set(sx, 2.2, 0);
      jamb.castShadow = true;
      gate.add(jamb);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(14.8, 1.45, 2.3), castleMat);
    lintel.position.y = 9.7;
    gate.add(lintel);
    group.add(gate);

    // Subtle ground-level braziers framing courtyard approach outside walkable bridge width
    const offX = rotY === 0 ? 6.8 : 0;
    const offZ = rotY === 0 ? 0 : 6.8;
    addBrazier(gx - offX, 2.4, gz - offZ, idx * 1.1, 0.9);
    addBrazier(gx + offX, 2.4, gz + offZ, idx * 1.1 + 0.8, 0.9);
  });

  // Safe zone golden ring on south landing island
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(19.5, 20.5, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd24c, side: THREE.DoubleSide, transparent: true, opacity: 0.58 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 1.88, 76);
  group.add(ring);

  // Ferry Captain on South Safe Island
  const ferryNpc: NpcInfo = {
    id: 'ferry_captain',
    name: 'Vapur Kaptanı',
    title: 'Harita Işınlayıcı (Suriçi / Bakırköy / Belgrad)',
    x: 0,
    z: 70,
    interactRadius: 5.2,
    zone: 'rumeli_vadisi',
  };
  group.add(buildFerryCaptainMesh(ferryNpc.x, getRumeliHeight(ferryNpc.x, ferryNpc.z), ferryNpc.z, stoneTex, woodTex));

  // Moored bobbing Bosphorus skiff at the south landing island
  const skiffMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x62442c, roughness: 0.88 });
  const skiff = new THREE.Group();
  skiff.position.set(16, 0.08, 108);
  skiff.rotation.y = 0.5;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 6.2), skiffMat);
  skiff.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.26, 2.0, 4), skiffMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.z = 3.95;
  skiff.add(bow);
  group.add(skiff);

  // 2000s Historic Istanbul Textures for Sahil Yolu signs & tea-garden tables
  const rumeliSignTex = createEnamelSignTex('RUMELİ HİSARI', '1452 · BOĞAZİÇİ');
  const bebekSignTex = createEnamelSignTex('BEBEK SAHİLİ', 'SAHİL YOLU · BEŞİKTAŞ');
  const bogazSignTex = createEnamelSignTex('HİSAR REİSİ', 'KALE AVLUSU', '#4d321c', '#d8b45c');
  const teaClothTex = createTeaClothTex();
  extraTextures.push(rumeliSignTex, bebekSignTex, bogazSignTex, teaClothTex);

  // Iconic Fatih Sultan Mehmet / Boğaziçi Suspension Bridge silhouette on northern horizon
  const suspGroup = new THREE.Group();
  const bridgeZ = -124;
  const deckY = 26;
  const towerHalfSpan = 64;
  const towerSteelMat = new THREE.MeshStandardMaterial({
    color: 0xbac7d2,
    roughness: 0.48,
    metalness: 0.42,
  });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xd8dfe6 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const deckLampMat = new THREE.MeshBasicMaterial({ color: 0xffdca0 });

  // Elevated suspension roadway deck
  const suspDeck = new THREE.Mesh(new THREE.BoxGeometry(250, 2.2, 6.4), towerSteelMat);
  suspDeck.position.set(0, deckY, bridgeZ);
  suspGroup.add(suspDeck);

  // Twin H-frame steel towers
  for (const side of [-1, 1]) {
    const tx = side * towerHalfSpan;
    for (const lz of [-3.4, 3.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 54, 2.2), towerSteelMat);
      leg.position.set(tx, 26, bridgeZ + lz);
      suspGroup.add(leg);
    }
    for (const cy of [18, 36, 50]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 8.2), towerSteelMat);
      cross.position.set(tx, cy, bridgeZ);
      suspGroup.add(cross);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), beaconMat);
    beacon.position.set(tx, 54.0, bridgeZ);
    suspGroup.add(beacon);
  }

  // Sweeping main parabolic suspension cables + vertical suspender rods
  const addCableSpan = (pts: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.36, 6, false), cableMat);
    suspGroup.add(tube);
  };
  for (const cz of [bridgeZ - 3.0, bridgeZ + 3.0]) {
    addCableSpan([
      new THREE.Vector3(-124, deckY + 2, cz),
      new THREE.Vector3(-94, deckY + 11, cz),
      new THREE.Vector3(-towerHalfSpan, 52.5, cz),
    ]);
    addCableSpan([
      new THREE.Vector3(-towerHalfSpan, 52.5, cz),
      new THREE.Vector3(-30, deckY + 10.5, cz),
      new THREE.Vector3(0, deckY + 4.8, cz),
      new THREE.Vector3(30, deckY + 10.5, cz),
      new THREE.Vector3(towerHalfSpan, 52.5, cz),
    ]);
    addCableSpan([
      new THREE.Vector3(towerHalfSpan, 52.5, cz),
      new THREE.Vector3(94, deckY + 11, cz),
      new THREE.Vector3(124, deckY + 2, cz),
    ]);
  }
  const suspenderGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 4);
  for (let sx = -112; sx <= 112; sx += 12) {
    if (Math.abs(Math.abs(sx) - towerHalfSpan) < 3) continue;
    let cableY = deckY + 5.0;
    if (Math.abs(sx) <= towerHalfSpan) {
      const nt = sx / towerHalfSpan;
      cableY = deckY + 4.8 + nt * nt * (52.5 - (deckY + 4.8));
    } else {
      const nt = (Math.abs(sx) - towerHalfSpan) / (124 - towerHalfSpan);
      cableY = 52.5 - nt * (52.5 - (deckY + 2.0));
    }
    const len = Math.max(1, cableY - deckY);
    for (const cz of [bridgeZ - 3.0, bridgeZ + 3.0]) {
      const rod = new THREE.Mesh(suspenderGeo, cableMat);
      rod.scale.y = len;
      rod.position.set(sx, deckY + len / 2, cz);
      suspGroup.add(rod);
    }
    // Glowing bridge streetlamp dots
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), deckLampMat);
    lamp.position.set(sx, deckY + 2.0, bridgeZ + 3.1);
    suspGroup.add(lamp);
  }
  group.add(suspGroup);

  // White-and-yellow Boğaz Vapuru gliding past the northern strait beneath the suspension bridge
  const bogazVapur = new THREE.Group();
  bogazVapur.position.set(-40, 0.25, -112);
  const vWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.65 });
  const vHullMat = new THREE.MeshStandardMaterial({ color: 0x1c2b3a, roughness: 0.72 });
  const vYellowMat = new THREE.MeshStandardMaterial({ color: 0xe6b62e, roughness: 0.55 });
  const vWinMat = new THREE.MeshBasicMaterial({ color: 0xffe09c });
  const bvHull = new THREE.Mesh(new THREE.BoxGeometry(22, 2.1, 5.6), vHullMat);
  bvHull.position.y = 0.5;
  bogazVapur.add(bvHull);
  const bvDeck1 = new THREE.Mesh(new THREE.BoxGeometry(18.5, 2.0, 4.9), vWhiteMat);
  bvDeck1.position.y = 2.45;
  bogazVapur.add(bvDeck1);
  const bvDeck2 = new THREE.Mesh(new THREE.BoxGeometry(13, 1.7, 4.2), vWhiteMat);
  bvDeck2.position.y = 4.2;
  bogazVapur.add(bvDeck2);
  const bvWin1 = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.52, 5.02), vWinMat);
  bvWin1.position.y = 2.65;
  bogazVapur.add(bvWin1);
  const bvWin2 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.48, 4.32), vWinMat);
  bvWin2.position.y = 4.35;
  bogazVapur.add(bvWin2);
  const bvFunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 3.8, 10), vYellowMat);
  bvFunnel.position.set(1.2, 6.4, 0);
  bogazVapur.add(bvFunnel);
  const bvBand = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.75, 10), ironMat);
  bvBand.position.set(1.2, 7.9, 0);
  bogazVapur.add(bvBand);
  const bvWake = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4.6),
    new THREE.MeshBasicMaterial({ color: 0xe8f3f7, transparent: true, opacity: 0.36, depthWrite: false }),
  );
  bvWake.rotation.x = -Math.PI / 2;
  bvWake.position.set(-18.5, -0.32, 0);
  bogazVapur.add(bvWake);
  group.add(bogazVapur);

  // Authentic Sahil Yolu gooseneck street lamps along the south safe island promenade rim
  const sahilAngles = [0.45, 1.15, 1.98, 2.68, 3.55, 5.88];
  for (const sa of sahilAngles) {
    const lx = Math.cos(sa) * 24.4;
    const lz = 76 + Math.sin(sa) * 24.4;
    const ly = ISLANDS[1].height;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.3, 6), ironMat);
    pole.position.set(lx, ly + 2.15, lz);
    group.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), ironMat);
    arm.position.set(lx - Math.cos(sa) * 0.4, ly + 4.3, lz - Math.sin(sa) * 0.4);
    arm.rotation.y = -sa;
    group.add(arm);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternGlassMat);
    bulb.position.set(lx - Math.cos(sa) * 0.8, ly + 4.05, lz - Math.sin(sa) * 0.8);
    group.add(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(bulb.position);
    halo.scale.set(2.8, 2.8, 1);
    group.add(halo);
    lanternHalos.push(halo);
  }

  // Classic Turkish Enamel Street Signposts (RUMELİ HİSARI, BEBEK SAHİLİ, HİSAR REİSİ)
  const addStreetSign = (sx: number, sz: number, tex: THREE.CanvasTexture, rotY = 0) => {
    const sy = getRumeliHeight(sx, sz);
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), ironMat);
    pole.position.y = 1.7;
    sg.add(pole);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 1.0, 0.08),
      [ironMat, ironMat, ironMat, ironMat, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })],
    );
    board.position.y = 3.25;
    sg.add(board);
    group.add(sg);
  };
  addStreetSign(7.2, 54.5, rumeliSignTex, -0.2);
  addStreetSign(14.5, 72.5, bebekSignTex, -0.65);
  addStreetSign(8.4, 31.8, bogazSignTex, -0.15);

  // Authentic Boğaz Çay Bahçesi corner on south safe island (low wooden tables + tabure stools)
  const teaClothMat = new THREE.MeshStandardMaterial({ map: teaClothTex, roughness: 0.85 });
  const teaWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x7c5330, roughness: 0.88 });
  const teaSpots: Array<[number, number]> = [
    [-13.5, 78.5],
    [-16.8, 81.2],
    [-11.8, 83.4],
  ];
  for (const [tx, tz] of teaSpots) {
    const ty = ISLANDS[1].height;
    const tg = new THREE.Group();
    tg.position.set(tx, ty + 0.15, tz);
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.45), teaClothMat);
    tTop.position.y = 0.72;
    tg.add(tTop);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.72, 6), ironMat);
    tLeg.position.y = 0.36;
    tg.add(tLeg);
    // Tiny brass semaver on first table, tea glass glints on all
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.14, 6),
      new THREE.MeshBasicMaterial({ color: 0xd94820 }),
    );
    glass.position.set(0.26, 0.84, 0.16);
    tg.add(glass);
    if (tx < -15) {
      const semaver = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.48, 8), bronzeMat);
      semaver.position.set(-0.2, 1.0, -0.15);
      tg.add(semaver);
    }
    // 3 classic low wooden tabure stools around each table
    for (let si = 0; si < 3; si++) {
      const sa = si * 2.1 + 0.4;
      const stool = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), teaWoodMat);
      stool.position.set(Math.cos(sa) * 1.15, 0.19, Math.sin(sa) * 1.15);
      tg.add(stool);
    }
    group.add(tg);
  }
  // Overhead festive string lights bridging the tea-garden corner
  for (let bi = 0; bi < 7; bi++) {
    const bt = bi / 6;
    const bx = -18.2 + bt * 7.8;
    const bz = 76.2 + bt * 8.2;
    const by = ISLANDS[1].height + 3.4 - Math.sin(bt * Math.PI) * 0.45;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), lanternGlassMat);
    bulb.position.set(bx, by, bz);
    group.add(bulb);
  }
  for (const [px, pz] of [[-18.2, 76.2], [-10.4, 84.4]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6), teaWoodMat);
    post.position.set(px, ISLANDS[1].height + 1.8, pz);
    group.add(post);
  }

  // Multi-tiered Instanced Mediterranean Pines on outer islands + island landmark braziers
  const treeCount = 54;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.25, 0.38, 3.0, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b3827, roughness: 0.94 }),
    treeCount,
  );
  const crownMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const crownsA = new THREE.InstancedMesh(new THREE.ConeGeometry(2.35, 4.2, 7), crownMat, treeCount);
  const crownsB = new THREE.InstancedMesh(new THREE.ConeGeometry(1.65, 3.9, 7), crownMat, treeCount);
  const pinePalette = [0x244830, 0x2e5838, 0x1f3d28, 0x375f38];
  const cTmp = new THREE.Color();
  let placed = 0;

  for (const isl of [ISLANDS[2], ISLANDS[3], ISLANDS[4]]) {
    // Landmark brazier on each outer island
    addBrazier(isl.cx, isl.height, isl.cz, isl.cx * 0.05 + isl.cz * 0.05, 1.15);

    for (let k = 0; k < 18 && placed < treeCount; k++) {
      const a = (k / 18) * Math.PI * 2;
      const r = isl.radius - 5.2;
      const tx = isl.cx + Math.cos(a) * r;
      const tz = isl.cz + Math.sin(a) * r;
      // Avoid bridge mouths
      if (Math.abs(tx) < 7 && isl.cx === 0) continue;
      if (Math.abs(tz - 2) < 7 && isl.cz === 4) continue;
      const ty = isl.height;
      const sc = 0.85 + ((k * 17) % 10) * 0.05;

      dummy.position.set(tx, ty + 1.5 * sc, tz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 4.1 * sc, tz);
      dummy.updateMatrix();
      crownsA.setMatrixAt(placed, dummy.matrix);
      cTmp.setHex(pinePalette[placed % pinePalette.length]);
      crownsA.setColorAt(placed, cTmp);

      dummy.position.set(tx, ty + 6.4 * sc, tz);
      dummy.updateMatrix();
      crownsB.setMatrixAt(placed, dummy.matrix);
      cTmp.offsetHSL(0.01, 0, 0.05);
      crownsB.setColorAt(placed, cTmp);
      placed++;
    }
  }
  trunks.count = placed;
  crownsA.count = placed;
  crownsB.count = placed;
  if (crownsA.instanceColor) crownsA.instanceColor.needsUpdate = true;
  if (crownsB.instanceColor) crownsB.instanceColor.needsUpdate = true;
  group.add(trunks, crownsA, crownsB);

  // Atmospheric Bosphorus Valley Mist layers drifting between the islands
  const mistLayers: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  const mistSpecs: Array<[number, number, number, number]> = [
    [-38, 36, 46, 0.95],
    [40, 36, 48, 0.85],
    [-40, -38, 52, 1.05],
    [38, -38, 50, 0.9],
    [0, 50, 38, 0.72],
    [0, -52, 42, 0.82],
  ];
  mistSpecs.forEach(([mx, mz, scale, y], i) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(scale, scale),
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: 0xd0e4ea,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = i * 1.2;
    mesh.position.set(mx, y, mz);
    group.add(mesh);
    mistLayers.push({ mesh, baseX: mx, baseZ: mz, speed: 0.25 + (i % 3) * 0.07, phase: i * 1.6 });
  });

  // Soaring Bosphorus seagulls circling the Rumeli Hisarı towers
  const gulls: GullState[] = [];
  const gullMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.15, 0.34);
  const bodyGeo = new THREE.BoxGeometry(0.22, 0.15, 0.72);
  for (let i = 0; i < 6; i++) {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(bodyGeo, gullMat));
    const wingL = new THREE.Mesh(wingGeo, gullMat);
    wingL.position.set(-0.6, 0.05, 0);
    root.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, gullMat);
    wingR.position.set(0.6, 0.05, 0);
    root.add(wingR);
    group.add(root);
    gulls.push({
      root,
      wingL,
      wingR,
      radius: 26 + (i % 3) * 14,
      baseY: 24 + (i % 4) * 3.5,
      speed: 0.24 + (i % 3) * 0.06,
      phase: i * 1.05,
    });
  }

  let elapsed = 0;

  return {
    zoneId: 'rumeli_vadisi',
    group,
    halfSize: RUMELI_HALF,
    npcs: [ferryNpc],
    circleColliders,
    rectColliders,
    getHeight: getRumeliHeight,
    clampPosition: (x, z, radius) => {
      let nx = Math.max(-RUMELI_HALF + 10, Math.min(RUMELI_HALF - 10, x));
      let nz = Math.max(-RUMELI_HALF + 10, Math.min(RUMELI_HALF - 10, z));

      // Keep entities on islands or walkable arched bridges
      if (!isRumeliWalkable(nx, nz)) {
        let bestX = nx;
        let bestZ = nz;
        let bestDist = Infinity;
        for (const isl of ISLANDS) {
          const d = Math.hypot(nx - isl.cx, nz - isl.cz);
          const overflow = d - (isl.radius - 1.6);
          if (overflow < bestDist) {
            bestDist = overflow;
            const scale = (isl.radius - 1.6) / (d || 1);
            bestX = isl.cx + (nx - isl.cx) * scale;
            bestZ = isl.cz + (nz - isl.cz) * scale;
          }
        }
        nx = bestX;
        nz = bestZ;
      }

      for (const c of circleColliders) {
        const dx = nx - c.x;
        const dz = nz - c.z;
        const minD = c.radius + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.001;
          nx = c.x + (dx / d) * minD;
          nz = c.z + (dz / d) * minD;
        }
      }
      return { x: nx, z: nz };
    },
    update: (dt: number) => {
      elapsed += dt;
      seaShaderMat.uniforms.uTime.value = elapsed;

      // Bobbing Bosphorus skiff
      skiff.position.y = 0.08 + Math.sin(elapsed * 1.55) * 0.14;
      skiff.rotation.z = Math.sin(elapsed * 1.1) * 0.045;

      // White-yellow Boğaz Vapuru cruising beneath the northern suspension bridge
      bogazVapur.position.x = ((elapsed * 4.6 + 85) % 240) - 120;
      bogazVapur.position.y = 0.22 + Math.sin(elapsed * 1.3 + 0.6) * 0.12;
      bogazVapur.rotation.z = Math.sin(elapsed * 0.9) * 0.015;

      // Waving Rumeli Hisarı banners
      for (const b of wavingBanners) {
        b.mesh.rotation.y = b.baseRotY + Math.sin(elapsed * 3.0 + b.phase) * 0.18;
      }

      // Flickering fortress braziers & warm bridge lanterns
      for (const f of flames) {
        const fl = 0.9 + Math.sin(elapsed * 7.4 + f.phase) * 0.18;
        f.mesh.scale.set(0.95, fl, 0.95);
        const hs = 3.6 + (fl - 0.9) * 2.2;
        f.halo.scale.set(hs, hs, 1);
      }
      for (let i = 0; i < lanternHalos.length; i++) {
        const s = 2.75 + Math.sin(elapsed * 2.3 + i * 1.1) * 0.18;
        lanternHalos[i].scale.set(s, s, 1);
      }

      // Drifting atmospheric valley mist
      for (const m of mistLayers) {
        m.mesh.position.x = m.baseX + Math.sin(elapsed * m.speed * 0.4 + m.phase) * 6.5;
        m.mesh.position.z = m.baseZ + Math.cos(elapsed * m.speed * 0.35 + m.phase) * 5.2;
        m.mesh.rotation.z += dt * 0.018;
      }

      // Soaring gulls circling the fortress
      for (const g of gulls) {
        const a = elapsed * g.speed + g.phase;
        g.root.position.set(
          Math.cos(a) * g.radius,
          g.baseY + Math.sin(elapsed * 0.8 + g.phase) * 1.4,
          Math.sin(a) * g.radius,
        );
        g.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
        const flap = Math.sin(elapsed * 4.2 + g.phase * 1.7) * 0.38;
        g.wingL.rotation.z = flap;
        g.wingR.rotation.z = -flap;
      }
    },
    dispose: () => {
      disposeObjectTree(group);
      extraTextures.forEach((t) => t.dispose());
      byzantinePbr.dispose();
      wetStonePbr.dispose();
      stoneTex.dispose();
      woodTex.dispose();
    },
  };
}
