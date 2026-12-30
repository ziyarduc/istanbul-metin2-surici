import * as THREE from 'three';
import type { NpcInfo } from '../../types/game';
import type { CircleCollider, RectCollider } from '../istanbulArchitecture';
import {
  createByzantineWallPbr,
  createMacroNoiseTexture,
  createPlasterTexture,
  createRoofTileTexture,
  createStoneWallTexture,
  createWoodTexture,
} from '../textures';
import { buildFerryCaptainMesh, disposeObjectTree, type BuiltZoneScene } from './zoneTypes';

export const BAKIRKOY_HALF = 120; // 240m x 240m
export const BAKIRKOY_SAFE_HALF = 24;
export const BAKIRKOY_SHORE_Z = 92;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function getBakirkoyHeight(x: number, z: number): number {
  const maxBox = Math.max(Math.abs(x), Math.abs(z));
  const plazaW = 1 - smoothstep(20, 38, maxBox);
  const hills =
    Math.sin(x * 0.036 + 1.1) * Math.cos(z * 0.034 - 0.5) * 0.48 +
    Math.sin(x * 0.075 + z * 0.06) * 0.18 +
    0.9;
  // Western Yedikule ridge
  const westRise = smoothstep(-50, -108, x) * 2.2;
  let h = (hills + westRise) * (1 - plazaW) + 1.4 * plazaW;

  // Southern Marmara coastal promenade slope
  const shoreBlend = smoothstep(BAKIRKOY_SHORE_Z - 14, BAKIRKOY_SHORE_Z + 4, z);
  const shoreTarget = z > BAKIRKOY_SHORE_Z ? -0.9 : 0.18;
  h = h * (1 - shoreBlend) + shoreTarget * shoreBlend;
  return Number.isFinite(h) ? h : 0;
}

function createGlowSpriteTexture(inner: string, mid: string, size = 128): THREE.CanvasTexture {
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

function createWindowGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#332215';
  ctx.fillRect(0, 0, 64, 96);

  const grad = ctx.createLinearGradient(0, 8, 0, 88);
  grad.addColorStop(0, '#ffe39a');
  grad.addColorStop(0.6, '#f5aa46');
  grad.addColorStop(1, '#c96b20');
  ctx.fillStyle = grad;
  ctx.fillRect(7, 8, 50, 80);

  // Ottoman wood lattice mullions
  ctx.fillStyle = '#3a2414';
  ctx.fillRect(30, 8, 4, 80);
  ctx.fillRect(7, 36, 50, 4);
  ctx.fillRect(7, 62, 50, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#9e1c1c');
  grad.addColorStop(0.75, '#7a1216');
  grad.addColorStop(1, '#4c0b0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  // Gold border & crescent emblem
  ctx.strokeStyle = '#d9b24c';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 56, 118);

  ctx.fillStyle = '#e8c45a';
  ctx.beginPath();
  ctx.arc(32, 46, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b1619';
  ctx.beginPath();
  ctx.arc(37, 46, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAwningTexture(stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#e8dcc4';
    ctx.fillRect(i * 16, 0, 16, 64);
  }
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
  textHex = '#f8f8f2',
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
  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(line1, canvas.width / 2, 34);
    ctx.font = '600 17px sans-serif';
    ctx.fillStyle = '#e7cf7a';
    ctx.fillText(line2, canvas.width / 2, 66);
  } else {
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(line1, canvas.width / 2, canvas.height / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoadDashTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2d3034';
  ctx.fillRect(0, 0, 512, 128);
  // Subtle aggregate grain
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 512;
    const y = (i * 41) % 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Curb edge stripes
  ctx.fillStyle = 'rgba(225,220,205,0.45)';
  ctx.fillRect(0, 6, 512, 4);
  ctx.fillRect(0, 118, 512, 4);
  // Center dashed lane markings
  ctx.fillStyle = 'rgba(235,212,135,0.72)';
  for (let dx = 18; dx < 512; dx += 96) {
    ctx.fillRect(dx, 61, 48, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(9, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTaxiStripeTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e7b924';
  ctx.fillRect(0, 0, 128, 64);
  // Classic Istanbul taxi black/yellow checkerband
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#181818' : '#e7b924';
    ctx.fillRect(i * 8, 22, 8, 8);
    ctx.fillStyle = i % 2 === 1 ? '#181818' : '#e7b924';
    ctx.fillRect(i * 8, 30, 8, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface GullEntry {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
}

export function buildBakirkoyYedikuleZone(): BuiltZoneScene {
  const group = new THREE.Group();
  const circleColliders: CircleCollider[] = [];
  const rectColliders: RectCollider[] = [];
  const extraTextures: THREE.Texture[] = [];

  const stoneTex = createStoneWallTexture(3, 2);
  const woodTex = createWoodTexture();
  const roofTileTex = createRoofTileTexture();
  const plasterTex = createPlasterTexture(0);
  const plasterWarmTex = createPlasterTexture(0.03);
  const macroNoiseTex = createMacroNoiseTexture(4);
  macroNoiseTex.repeat.set(16, 16);
  const byzantinePbr = createByzantineWallPbr(4, 2, 8);
  const warmGlowTex = createGlowSpriteTexture('rgba(255,242,195,0.95)', 'rgba(255,158,52,0.52)');
  const moteTex = createGlowSpriteTexture('rgba(255,244,200,0.95)', 'rgba(255,206,120,0.42)', 64);
  const windowTex = createWindowGlowTexture();
  const bannerTex = createBannerTexture();
  const awningRedTex = createAwningTexture('#8e2924');
  const awningBlueTex = createAwningTexture('#244f6e');

  extraTextures.push(
    roofTileTex,
    plasterTex,
    plasterWarmTex,
    macroNoiseTex,
    warmGlowTex,
    moteTex,
    windowTex,
    bannerTex,
    awningRedTex,
    awningBlueTex,
  );

  // Terrain mesh (72x72 for crisp hills + fast FPS) with subtle macro-noise texture detail
  const terrainGeo = new THREE.PlaneGeometry(BAKIRKOY_HALF * 2, BAKIRKOY_HALF * 2, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getBakirkoyHeight(vx, vz);
    pos.setY(i, vy);

    const nVar = Math.sin(vx * 0.14 + vz * 0.11) * 0.04;
    if (vz > BAKIRKOY_SHORE_Z - 7) {
      tmpColor.setHex(0x9a8d74); // warm coastal sandy promenade
    } else if (Math.abs(vx) < 25 && Math.abs(vz) < 25) {
      tmpColor.setHex(0x968976); // Bakırköy cobblestone plaza
    } else if (Math.abs(vx) < 5.5 || Math.abs(vz - 46) < 4.5 || vz > 76) {
      tmpColor.setHex(0x82735c); // dirt roads / coast walk
    } else {
      tmpColor.setHex(0x5c6844); // Marmara meadow
    }
    tmpColor.offsetHSL(0, 0, nVar);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: macroNoiseTex,
    roughness: 0.93,
    metalness: 0.03,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering Marmara Sea (custom GLSL ShaderMaterial with shoreline foam)
  const seaShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uShoreZ: { value: BAKIRKOY_SHORE_Z - 1.5 },
      uDeepColor: { value: new THREE.Color(0x0d3a52) },
      uShallowColor: { value: new THREE.Color(0x1f6b7d) },
      uSunColor: { value: new THREE.Color(0xffd28c) },
      uSkyColor: { value: new THREE.Color(0xe6b482) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.16 + uTime * 1.35) * 0.09
              + cos(wp.z * 0.22 - uTime * 1.1) * 0.06;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uShoreZ;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float distShore = max(0.0, p.y - uShoreZ);

        // Dual wave normal perturbation
        float w1 = sin(p.x * 0.34 + uTime * 1.45 + sin(p.y * 0.19) * 1.4);
        float w2 = cos(p.y * 0.42 - uTime * 1.2 + cos(p.x * 0.24) * 1.2);
        vec3 N = normalize(vec3(w1 * 0.16 + w2 * 0.06, 1.0, w2 * 0.18 - w1 * 0.07));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

        vec3 baseCol = mix(uShallowColor, uDeepColor, smoothstep(0.0, 26.0, distShore));
        baseCol = mix(baseCol, uSkyColor, fresnel * 0.48);

        // Golden-hour sun shimmer path across Marmara waves
        vec3 sunDir = normalize(vec3(0.45, 0.24, 0.85));
        float spec = pow(max(dot(reflect(-sunDir, N), V), 0.0), 52.0);
        float glint = pow(max(dot(reflect(-sunDir, N), V), 0.0), 12.0) * 0.16;
        baseCol += uSunColor * (spec * 1.15 + glint);

        // Animated shoreline foam lapping against the promenade & pier
        float waveLap = sin(uTime * 1.85 + p.x * 0.26) * 0.65;
        float shoreFoam = smoothstep(3.4, 0.2, abs(distShore - 1.1 - waveLap))
                        * (0.55 + 0.45 * sin(p.x * 0.75 - uTime * 2.1));
        float pierDist = max(0.0, abs(p.x) - 3.8);
        float pierFoam = smoothstep(2.2, 0.0, pierDist) * step(p.y, uShoreZ + 17.5) * 0.35;
        float foam = clamp(shoreFoam * 0.75 + pierFoam, 0.0, 0.85);
        vec3 finalCol = mix(baseCol, vec3(0.92, 0.94, 0.96), foam);

        float alpha = clamp(0.76 + fresnel * 0.2 + foam * 0.18, 0.72, 0.95);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
  const seaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(BAKIRKOY_HALF * 2.3, 64, 48, 16),
    seaShaderMat,
  );
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(0, -0.32, BAKIRKOY_SHORE_Z + 20);
  group.add(seaMesh);

  // Materials
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xa69b86, roughness: 0.88 });
  const woodTrimMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x5c3e26, roughness: 0.86 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.55, metalness: 0.82 });
  const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x70562e, roughness: 0.42, metalness: 0.76 });
  const wallMat = new THREE.MeshStandardMaterial({
    map: byzantinePbr.map,
    normalMap: byzantinePbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: byzantinePbr.roughnessMap,
    color: 0xa88f79,
    roughness: 0.9,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b444b, roughness: 0.76, metalness: 0.2 });
  const brickBandMat = new THREE.MeshStandardMaterial({ color: 0x80372b, roughness: 0.88 });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });

  // Shared helper for warm iron lamppost with glowing glass & halo sprite
  const lampHalos: THREE.Sprite[] = [];
  const addLamppost = (lx: number, ly: number, lz: number, height = 3.9, scaleHalo = 2.6) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, height, 6), ironMat);
    post.position.set(lx, ly + height / 2, lz);
    post.castShadow = true;
    group.add(post);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 6), ironMat);
    base.position.set(lx, ly + 0.17, lz);
    group.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 6), ironMat);
    cap.position.set(lx, ly + height + 0.45, lz);
    group.add(cap);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.38, 0.26), lanternGlassMat);
    glass.position.set(lx, ly + height + 0.18, lz);
    group.add(glass);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(lx, ly + height + 0.18, lz);
    halo.scale.set(scaleHalo, scaleHalo, 1);
    group.add(halo);
    lampHalos.push(halo);
  };

  // Safe zone golden stone rim around Bakırköy plaza
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc9a44a,
    emissive: 0x5c4410,
    emissiveIntensity: 0.45,
    roughness: 0.68,
    metalness: 0.25,
  });
  const rimGeo = new THREE.BoxGeometry(BAKIRKOY_SAFE_HALF * 2, 0.16, 0.38);
  for (const rz of [-BAKIRKOY_SAFE_HALF, BAKIRKOY_SAFE_HALF]) {
    const m = new THREE.Mesh(rimGeo, rimMat);
    m.position.set(0, 1.44, rz);
    group.add(m);
  }
  const rimGeoZ = new THREE.BoxGeometry(0.38, 0.16, BAKIRKOY_SAFE_HALF * 2);
  for (const rx of [-BAKIRKOY_SAFE_HALF, BAKIRKOY_SAFE_HALF]) {
    const m = new THREE.Mesh(rimGeoZ, rimMat);
    m.position.set(rx, 1.44, 0);
    group.add(m);
  }

  // Market Square Warm Lamps around plaza rim + 2 gentle pooled point lights
  const plazaLampCoords: Array<[number, number]> = [
    [-16, -16], [16, -16], [-16, 16], [16, 16],
    [-23, -6], [23, -6], [-23, 8], [23, 8],
  ];
  for (const [lx, lz] of plazaLampCoords) {
    addLamppost(lx, getBakirkoyHeight(lx, lz), lz, 3.85, 2.75);
  }
  const plazaLightA = new THREE.PointLight(0xffb55a, 2.4, 34, 1.4);
  plazaLightA.position.set(-10, 5.2, -10);
  group.add(plazaLightA);
  const plazaLightB = new THREE.PointLight(0xffb55a, 2.4, 34, 1.4);
  plazaLightB.position.set(10, 5.2, 10);
  group.add(plazaLightB);

  // Central Bakırköy Liberty Monument (anıt) with stepped marble plinth, finial & braziers
  const monStep = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 0.55, 8), stoneMat);
  monStep.position.set(0, 1.65, 0);
  monStep.receiveShadow = true;
  group.add(monStep);
  const monBase = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.35, 1.15, 8), stoneMat);
  monBase.position.set(0, 2.45, 0);
  monBase.castShadow = true;
  monBase.receiveShadow = true;
  group.add(monBase);
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.12, 7.6, 8), stoneMat);
  obelisk.position.set(0, 6.5, 0);
  obelisk.castShadow = true;
  group.add(obelisk);
  const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 16), bronzeMat);
  goldCollar.rotation.x = Math.PI / 2;
  goldCollar.position.set(0, 3.15, 0);
  group.add(goldCollar);
  const monFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bronzeMat);
  monFinial.position.set(0, 10.7, 0);
  group.add(monFinial);
  circleColliders.push({ x: 0, z: 0, radius: 3.4 });

  // Animated waving banners & flickering braziers tracker
  const wavingBanners: Array<{ mesh: THREE.Mesh; phase: number; baseRotY: number }> = [];
  const flames: Array<{ mesh: THREE.Mesh; halo: THREE.Sprite; phase: number }> = [];

  const addBrazier = (bx: number, by: number, bz: number, phase: number) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.55, 8), ironMat);
    stand.position.set(bx, by + 0.27, bz);
    group.add(stand);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.9, 6),
      new THREE.MeshBasicMaterial({ color: 0xff8e2b }),
    );
    flame.position.set(bx, by + 0.85, bz);
    group.add(flame);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(bx, by + 0.9, bz);
    halo.scale.set(3.2, 3.2, 1);
    group.add(halo);
    flames.push({ mesh: flame, halo, phase });
  };

  // Western Yedikule Fortress Bastions, Battlements, Banners, Torches & Arched Golden Gate
  const merlonGeo = new THREE.BoxGeometry(1.15, 1.35, 1.55);
  for (let i = -3; i <= 3; i++) {
    const wz = i * 24;
    const wy = getBakirkoyHeight(-88, wz);
    if (i === 0) {
      // Monumental Golden Gate Archway with flanking towers & torches
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.4, 18.6), wallMat);
      archTop.position.set(-88, wy + 10.1, wz);
      archTop.castShadow = true;
      group.add(archTop);
      const archBand = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.85, 18.8), brickBandMat);
      archBand.position.set(-88, wy + 8.3, wz);
      group.add(archBand);
      const archRim = new THREE.Mesh(
        new THREE.TorusGeometry(6.8, 0.75, 8, 18, Math.PI),
        stoneMat,
      );
      archRim.rotation.y = Math.PI / 2;
      archRim.position.set(-86, wy + 1.4, wz);
      group.add(archRim);
      for (let m = -3; m <= 3; m++) {
        const merlon = new THREE.Mesh(merlonGeo, wallMat);
        merlon.position.set(-86.2, wy + 12.95, wz + m * 2.6);
        group.add(merlon);
      }
      addBrazier(-84.5, wy + 0.8, wz - 7.8, 0.4);
      addBrazier(-84.5, wy + 0.8, wz + 7.8, 1.9);
      const gateLight = new THREE.PointLight(0xff8e36, 3.0, 26, 1.4);
      gateLight.position.set(-84.0, wy + 4.5, wz);
      group.add(gateLight);
      continue;
    }

    const wall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 11.2, 22), wallMat);
    wall.position.set(-88, wy + 5.6, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    const band = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.85, 22.15), brickBandMat);
    band.position.set(-88, wy + 7.3, wz);
    group.add(band);
    for (let m = -3; m <= 3; m++) {
      const merlon = new THREE.Mesh(merlonGeo, wallMat);
      merlon.position.set(-86.3, wy + 11.8, wz + m * 3.1);
      group.add(merlon);
    }
    rectColliders.push({ minX: -91, maxX: -85, minZ: wz - 11.2, maxZ: wz + 11.2 });

    // Round Yedikule bastion tower with crenellations, conical roof, banner & brazier
    const tx = -89;
    const tz = wz + 11;
    const ty = getBakirkoyHeight(tx, tz);
    const towerH = i % 2 === 0 ? 15.8 : 14.5;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, towerH, 12), wallMat);
    tower.position.set(tx, ty + towerH / 2, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const towerBand = new THREE.Mesh(new THREE.CylinderGeometry(4.78, 4.82, 0.9, 12), brickBandMat);
    towerBand.position.set(tx, ty + towerH - 2.2, tz);
    group.add(towerBand);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(5.2, 4.6, 12), slateRoofMat);
    cone.position.set(tx, ty + towerH + 2.3, tz);
    cone.castShadow = true;
    group.add(cone);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), ironMat);
    pole.position.set(tx, ty + towerH + 6.1, tz);
    group.add(pole);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5, 4, 1), bannerMat);
    flag.position.set(tx + 1.35, ty + towerH + 7.2, tz);
    group.add(flag);
    wavingBanners.push({ mesh: flag, phase: i * 1.3, baseRotY: 0 });

    if (Math.abs(i) <= 2) {
      addBrazier(tx + 4.3, ty + towerH - 1.1, tz, i * 1.7 + 0.5);
    }

    circleColliders.push({ x: tx, z: tz, radius: 4.9 });
  }

  // Cumbalı Bakırköy town houses with warm glowing dusk windows, tiled roofs & striped awnings
  const housePlasterMatA = new THREE.MeshStandardMaterial({ map: plasterTex, color: 0xd1c1a2, roughness: 0.88 });
  const housePlasterMatB = new THREE.MeshStandardMaterial({ map: plasterWarmTex, color: 0xc9b498, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTileTex, color: 0x994534, roughness: 0.84 });
  const windowMat = new THREE.MeshBasicMaterial({ map: windowTex });
  const awningRedMat = new THREE.MeshStandardMaterial({ map: awningRedTex, side: THREE.DoubleSide, roughness: 0.85 });
  const awningBlueMat = new THREE.MeshStandardMaterial({ map: awningBlueTex, side: THREE.DoubleSide, roughness: 0.85 });

  const houseCoords: Array<[number, number, number, number]> = [
    [-22, -26, 9, 7],
    [22, -26, 10, 7],
    [-32, -4, 7, 10],
    [32, -4, 7, 10],
    [-24, 28, 9, 7],
    [24, 28, 9, 7],
    [46, 36, 10, 8],
    [-46, 36, 9, 8],
    [48, -32, 11, 8],
  ];
  houseCoords.forEach(([hx, hz, hw, hd], idx) => {
    const hy = getBakirkoyHeight(hx, hz);
    const hGrp = new THREE.Group();
    hGrp.position.set(hx, hy, hz);
    const baseH = 3.85;
    const upperH = 4.35;

    const ground = new THREE.Mesh(new THREE.BoxGeometry(hw, baseH, hd), stoneMat);
    ground.position.y = baseH / 2;
    ground.castShadow = true;
    ground.receiveShadow = true;
    hGrp.add(ground);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(hw + 0.95, upperH, hd + 0.95),
      idx % 2 === 0 ? housePlasterMatA : housePlasterMatB,
    );
    upper.position.y = baseH + upperH / 2;
    upper.castShadow = true;
    hGrp.add(upper);

    // Timber belt & corner posts + angled cumba support brackets
    const belt = new THREE.Mesh(new THREE.BoxGeometry(hw + 1.15, 0.34, hd + 1.15), woodTrimMat);
    belt.position.y = baseH;
    hGrp.add(belt);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(hw + 1.45, 0.28, hd + 1.45), woodTrimMat);
    eave.position.y = baseH + upperH;
    hGrp.add(eave);

    // Warm glowing dusk windows on front and back facades
    const winGeo = new THREE.PlaneGeometry(1.15, 1.75);
    const winCountX = Math.max(2, Math.floor(hw / 3.4));
    for (let wi = 0; wi < winCountX; wi++) {
      const wx = ((wi + 0.5) / winCountX - 0.5) * (hw - 1.2);
      const wFront = new THREE.Mesh(winGeo, windowMat);
      wFront.position.set(wx, baseH + 2.25, hd / 2 + 0.51);
      hGrp.add(wFront);
      const wBack = new THREE.Mesh(winGeo, windowMat);
      wBack.rotation.y = Math.PI;
      wBack.position.set(wx, baseH + 2.25, -hd / 2 - 0.51);
      hGrp.add(wBack);
    }

    // Striped Ottoman market awning facing the central square
    const awning = new THREE.Mesh(
      new THREE.PlaneGeometry(hw - 1.2, 2.2),
      idx % 2 === 0 ? awningRedMat : awningBlueMat,
    );
    const faceZ = hz < 0 ? 1 : -1;
    awning.position.set(0, 2.85, faceZ * (hd / 2 + 0.92));
    awning.rotation.x = faceZ > 0 ? -Math.PI * 0.36 : Math.PI * 0.36;
    if (faceZ < 0) awning.rotation.y = Math.PI;
    hGrp.add(awning);

    // Tiled hipped roof + chimney
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hw, hd) * 0.8, 3.1, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = baseH + upperH + 1.55;
    roof.castShadow = true;
    hGrp.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), brickBandMat);
    chimney.position.set(hw * 0.25, baseH + upperH + 1.9, -hd * 0.2);
    hGrp.add(chimney);

    group.add(hGrp);
    rectColliders.push({
      minX: hx - hw / 2 - 0.5,
      maxX: hx + hw / 2 + 0.5,
      minZ: hz - hd / 2 - 0.5,
      maxZ: hz + hd / 2 + 0.5,
    });
  });

  // Coastal Promenade Seawall, Marmara Railings, Kennedy Caddesi Strip & Warm Shore Lamps
  const seawallZ = BAKIRKOY_SHORE_Z - 2.6;
  const kennedyRoadTex = createRoadDashTex();
  const kennedySignTex = createEnamelSignTex('KENNEDY CD.', 'SAHİL YOLU · BAKIRKÖY');
  const yedikuleSignTex = createEnamelSignTex('YEDİKULE', 'SUR İÇİ · FATİH');
  const altinkapiSignTex = createEnamelSignTex('ALTINKAPI', 'YEDİKULE GAZHANESİ', '#4d321c', '#d8b45c', '#f5e8c8');
  const simitSignTex = createEnamelSignTex('SİMİT', 'TAZE · ÇITIR', '#9e1c1c', '#f5d26a', '#fff5d6');
  const taxiStripeTex = createTaxiStripeTex();
  const taxiTopTex = createEnamelSignTex('TAKSİ', undefined, '#f7e078', '#1f1f1f', '#181818');
  extraTextures.push(
    kennedyRoadTex,
    kennedySignTex,
    yedikuleSignTex,
    altinkapiSignTex,
    simitSignTex,
    taxiStripeTex,
    taxiTopTex,
  );

  // Dark asphalt Kennedy Caddesi strip conforming smoothly to the Marmara seafront terrain
  const kennedyRoadGeo = new THREE.PlaneGeometry(168, 7.6, 56, 4);
  kennedyRoadGeo.rotateX(-Math.PI / 2);
  const krPos = kennedyRoadGeo.attributes.position as THREE.BufferAttribute;
  const kennedyCenterZ = BAKIRKOY_SHORE_Z - 9.2;
  for (let i = 0; i < krPos.count; i++) {
    const wx = krPos.getX(i);
    const wz = kennedyCenterZ + krPos.getZ(i);
    krPos.setY(i, getBakirkoyHeight(wx, wz) + 0.08);
  }
  kennedyRoadGeo.computeVertexNormals();
  const kennedyRoad = new THREE.Mesh(
    kennedyRoadGeo,
    new THREE.MeshStandardMaterial({
      map: kennedyRoadTex,
      roughness: 0.92,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  kennedyRoad.position.set(0, 0, kennedyCenterZ);
  kennedyRoad.receiveShadow = true;
  group.add(kennedyRoad);

  for (const seg of [[-52, 92], [52, 92]]) {
    const [sx, sw] = seg;
    const swMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, 1.05, 0.9), stoneMat);
    swMesh.position.set(sx, 0.65, seawallZ);
    swMesh.receiveShadow = true;
    group.add(swMesh);

    // Classic cast-iron Marmara coastal railings atop the seawall
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.09, 0.09), ironMat);
    railTop.position.set(sx, 1.72, seawallZ);
    group.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.06, 0.06), ironMat);
    railMid.position.set(sx, 1.38, seawallZ);
    group.add(railMid);
    const postCount = 14;
    for (let pi = 0; pi <= postCount; pi++) {
      const px = sx - sw / 2 + (pi / postCount) * sw;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 6), ironMat);
      post.position.set(px, 1.46, seawallZ);
      group.add(post);
    }
  }
  for (let bx = -72; bx <= 72; bx += 18) {
    if (Math.abs(bx) < 8) continue;
    addLamppost(bx, 0.45, seawallZ - 1.2, 3.6, 2.4);
  }

  // Helper for classic Turkish blue-white enamel street signposts
  const addStreetSign = (
    sx: number,
    sz: number,
    tex: THREE.CanvasTexture,
    rotY = 0,
    width = 2.6,
    height = 0.95,
  ) => {
    const sy = getBakirkoyHeight(sx, sz);
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), ironMat);
    pole.position.y = 1.7;
    sg.add(pole);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 0.08),
      [ironMat, ironMat, ironMat, ironMat, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })],
    );
    board.position.y = 3.25;
    sg.add(board);
    group.add(sg);
  };
  addStreetSign(-6.8, BAKIRKOY_SHORE_Z - 5.2, kennedySignTex, 0.12);
  addStreetSign(-34, 6.5, yedikuleSignTex, Math.PI / 2 - 0.18);
  addStreetSign(-66, 11.5, altinkapiSignTex, Math.PI / 2 - 0.25, 2.8, 1.05);

  // Altınkapı (Golden Gate) bronze heritage plaque mounted over the central fortress arch
  const altinPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.5, 4.4),
    new THREE.MeshBasicMaterial({ map: altinkapiSignTex }),
  );
  altinPlaque.position.set(-85.5, getBakirkoyHeight(-88, 0) + 10.6, 0);
  group.add(altinPlaque);

  // Historic Yedikule Gazhanesi (brick gasometer drum + iron lattice frame) behind NW wall
  const gazGroup = new THREE.Group();
  const gazY = getBakirkoyHeight(-104, -42);
  gazGroup.position.set(-104, gazY, -42);
  const gazDrum = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.5, 19.5, 16), brickBandMat);
  gazDrum.position.y = 9.75;
  gazGroup.add(gazDrum);
  const gazCap = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.6, 2.2, 16), ironMat);
  gazCap.position.y = 20.6;
  gazGroup.add(gazCap);
  for (let gi = 0; gi < 8; gi++) {
    const ga = (gi / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 23.0, 0.42), ironMat);
    rib.position.set(Math.cos(ga) * 9.85, 11.5, Math.sin(ga) * 9.85);
    gazGroup.add(rib);
  }
  for (const gy of [7.5, 14.5, 21.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.9, 0.24, 6, 20), ironMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = gy;
    gazGroup.add(ring);
  }
  group.add(gazGroup);

  // Nostalgic 2000s Yellow Istanbul Taxi parked along Kennedy Caddesi
  const taxi = new THREE.Group();
  const taxiX = -15.5;
  const taxiZ = BAKIRKOY_SHORE_Z - 9.0;
  taxi.position.set(taxiX, getBakirkoyHeight(taxiX, taxiZ) + 0.08, taxiZ);
  const taxiBodyMat = new THREE.MeshStandardMaterial({
    map: taxiStripeTex,
    roughness: 0.42,
    metalness: 0.28,
  });
  const taxiYellowMat = new THREE.MeshStandardMaterial({ color: 0xe7b924, roughness: 0.42, metalness: 0.28 });
  const taxiGlassMat = new THREE.MeshStandardMaterial({ color: 0x203444, roughness: 0.16, metalness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.92 });
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.92, 1.92), taxiBodyMat);
  lowerBody.position.y = 0.76;
  lowerBody.castShadow = true;
  taxi.add(lowerBody);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 1.72), taxiGlassMat);
  cabin.position.set(-0.2, 1.56, 0);
  taxi.add(cabin);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.74), taxiYellowMat);
  roofCap.position.set(-0.2, 1.98, 0);
  taxi.add(roofCap);
  const taxiSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.78),
    new THREE.MeshBasicMaterial({ map: taxiTopTex }),
  );
  taxiSign.position.set(-0.2, 2.16, 0);
  taxi.add(taxiSign);
  for (const [wx, wz] of [[-1.35, -0.96], [-1.35, 0.96], [1.35, -0.96], [1.35, 0.96]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12), tireMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.38, wz);
    taxi.add(wheel);
  }
  const headLMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
  const tailLMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  for (const lz of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.32), headLMat);
    hl.position.set(2.22, 0.85, lz);
    taxi.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.28), tailLMat);
    tl.position.set(-2.22, 0.85, lz);
    taxi.add(tl);
  }
  group.add(taxi);
  rectColliders.push({ minX: taxiX - 2.3, maxX: taxiX + 2.3, minZ: taxiZ - 1.1, maxZ: taxiZ + 1.1 });

  // Classic Red-Glass Simitçi Arabası beside the pier promenade
  const simitCart = new THREE.Group();
  const simX = 7.6;
  const simZ = BAKIRKOY_SHORE_Z - 5.2;
  simitCart.position.set(simX, getBakirkoyHeight(simX, simZ), simZ);
  const redFrameMat = new THREE.MeshStandardMaterial({ color: 0xb0221e, roughness: 0.45, metalness: 0.28 });
  const simGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
  });
  const simitMat = new THREE.MeshStandardMaterial({ color: 0xc87d2e, roughness: 0.82 });
  const cartBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.68, 0.95), redFrameMat);
  cartBase.position.y = 0.72;
  cartBase.castShadow = true;
  simitCart.add(cartBase);
  const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 0.86), simGlassMat);
  glassCase.position.y = 1.42;
  simitCart.add(glassCase);
  const cartRoof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 0.98), redFrameMat);
  cartRoof.position.y = 1.82;
  simitCart.add(cartRoof);
  const simBanner = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.34, 0.08),
    new THREE.MeshBasicMaterial({ map: simitSignTex }),
  );
  simBanner.position.set(0, 2.02, 0.44);
  simitCart.add(simBanner);
  // Tiny stacked golden simit rings inside the red-glass case
  for (let sc = 0; sc < 4; sc++) {
    for (let sh = 0; sh < 3; sh++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 12), simitMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-0.48 + sc * 0.32, 1.15 + sh * 0.09, 0);
      simitCart.add(ring);
    }
  }
  for (const wx of [-0.62, 0.62]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.09, 10), ironMat);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(wx, 0.32, 0.5);
    simitCart.add(wh);
    const whB = wh.clone();
    whB.position.z = -0.5;
    simitCart.add(whB);
  }
  group.add(simitCart);
  circleColliders.push({ x: simX, z: simZ, radius: 1.05 });

  // Distant Şehir Hatları white-yellow vapur cruising offshore on the Marmara sea
  const vapur = new THREE.Group();
  vapur.position.set(-42, 0.25, BAKIRKOY_SHORE_Z + 43);
  const vapurWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.65 });
  const vapurHullMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.72 });
  const vapurYellowMat = new THREE.MeshStandardMaterial({ color: 0xe6b62e, roughness: 0.55 });
  const vapurWinMat = new THREE.MeshBasicMaterial({ color: 0xffe09c });
  const vHull = new THREE.Mesh(new THREE.BoxGeometry(26, 2.4, 6.2), vapurHullMat);
  vHull.position.y = 0.6;
  vapur.add(vHull);
  const vDeck1 = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 5.4), vapurWhiteMat);
  vDeck1.position.y = 2.8;
  vapur.add(vDeck1);
  const vDeck2 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.9, 4.6), vapurWhiteMat);
  vDeck2.position.y = 4.7;
  vapur.add(vDeck2);
  const vWinStrip = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.58, 5.52), vapurWinMat);
  vWinStrip.position.y = 3.0;
  vapur.add(vWinStrip);
  const vWinStrip2 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.52, 4.72), vapurWinMat);
  vWinStrip2.position.y = 4.85;
  vapur.add(vWinStrip2);
  const vFunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 4.2, 12), vapurYellowMat);
  vFunnel.position.set(1.5, 7.2, 0);
  vapur.add(vFunnel);
  const vFunnelBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.85, 12), ironMat);
  vFunnelBand.position.set(1.5, 8.85, 0);
  vapur.add(vFunnelBand);
  const vWake = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 5.2),
    new THREE.MeshBasicMaterial({
      color: 0xe6f0f4,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  vWake.rotation.x = -Math.PI / 2;
  vWake.position.set(-21, -0.35, 0);
  vapur.add(vWake);
  group.add(vapur);

  // Upgraded South Coastal Pier with pilings, bollard posts, beacon lamp & bobbing boat
  const pierMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8b6a48, roughness: 0.9 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.58, 22), pierMat);
  pier.position.set(0, 0.45, BAKIRKOY_SHORE_Z + 6);
  pier.castShadow = true;
  pier.receiveShadow = true;
  group.add(pier);
  for (let pz = 0; pz <= 20; pz += 5) {
    for (const px of [-3.3, 3.3]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8), woodTrimMat);
      piling.position.set(px, -0.35, BAKIRKOY_SHORE_Z - 4 + pz);
      group.add(piling);
    }
  }
  addLamppost(-3.1, 0.72, BAKIRKOY_SHORE_Z + 15.8, 3.0, 2.5);
  addLamppost(3.1, 0.72, BAKIRKOY_SHORE_Z + 15.8, 3.0, 2.5);

  // Bobbing wooden fishing caique moored next to the pier
  const boatGroup = new THREE.Group();
  boatGroup.position.set(8.6, 0.05, BAKIRKOY_SHORE_Z + 12.5);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 6.4), woodTrimMat);
  hull.castShadow = true;
  boatGroup.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.1, 4), woodTrimMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.z = 4.05;
  boatGroup.add(bow);
  const stern = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.9, 4), woodTrimMat);
  stern.rotation.x = -Math.PI / 2;
  stern.rotation.z = Math.PI / 4;
  stern.position.z = -3.95;
  boatGroup.add(stern);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.7), pierMat);
  bench.position.set(0, 0.35, 0.3);
  boatGroup.add(bench);
  group.add(boatGroup);

  // Multi-tiered Instanced Cypress Groves (richer organic silhouette)
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.94 });
  const leafLowerGeo = new THREE.ConeGeometry(1.85, 5.4, 7);
  const leafUpperGeo = new THREE.ConeGeometry(1.3, 5.2, 7);
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const leavesLower = new THREE.InstancedMesh(leafLowerGeo, leafMat, treeCount);
  const leavesUpper = new THREE.InstancedMesh(leafUpperGeo, leafMat, treeCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const treePalette = [0x2b4b2b, 0x345630, 0x244026, 0x3f5f32];
  let placed = 0;

  for (let i = 0; i < 190 && placed < treeCount; i++) {
    const a = i * 2.399;
    const rad = 36 + (i % 7) * 11;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad * 0.85;
    if (tz > BAKIRKOY_SHORE_Z - 12 || tx < -78) continue;
    const ty = getBakirkoyHeight(tx, tz);
    const sc = 0.82 + ((i * 17) % 10) * 0.055;

    dummy.position.set(tx, ty + 1.5 * sc, tz);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 4.4 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    leavesLower.setMatrixAt(placed, dummy.matrix);
    cTmp.setHex(treePalette[i % treePalette.length]);
    leavesLower.setColorAt(placed, cTmp);

    dummy.position.set(tx, ty + 7.2 * sc, tz);
    dummy.scale.set(sc * 0.92, sc * 1.05, sc * 0.92);
    dummy.updateMatrix();
    leavesUpper.setMatrixAt(placed, dummy.matrix);
    cTmp.offsetHSL(0.01, 0, 0.04);
    leavesUpper.setColorAt(placed, cTmp);

    placed++;
  }
  trunks.count = placed;
  leavesLower.count = placed;
  leavesUpper.count = placed;
  if (leavesLower.instanceColor) leavesLower.instanceColor.needsUpdate = true;
  if (leavesUpper.instanceColor) leavesUpper.instanceColor.needsUpdate = true;
  group.add(trunks, leavesLower, leavesUpper);

  // Ambient Flapping Seagulls soaring above the Marmara shoreline
  const gulls: GullEntry[] = [];
  const gullMat = new THREE.MeshBasicMaterial({ color: 0xf4f2ea, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.1, 0.34);
  const bodyGeo = new THREE.BoxGeometry(0.22, 0.16, 0.72);
  for (let i = 0; i < 7; i++) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, gullMat);
    root.add(body);
    const wingL = new THREE.Mesh(wingGeo, gullMat);
    wingL.position.set(-0.58, 0.06, 0);
    root.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, gullMat);
    wingR.position.set(0.58, 0.06, 0);
    root.add(wingR);
    group.add(root);

    gulls.push({
      root,
      wingL,
      wingR,
      centerX: (i - 3) * 18,
      centerZ: BAKIRKOY_SHORE_Z - 14 + (i % 3) * 12,
      radiusX: 14 + (i % 4) * 5,
      radiusZ: 9 + (i % 3) * 4,
      baseY: 16 + (i % 4) * 3.8,
      speed: 0.32 + (i % 3) * 0.09,
      phase: i * 1.4,
    });
  }

  // Golden coastal dust motes
  const moteCount = 120;
  const motePos = new Float32Array(moteCount * 3);
  const moteBaseY = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const x = (((i * 53.7) % 100) / 100 - 0.5) * 140;
    const z = (((i * 31.3) % 100) / 100 - 0.5) * 140;
    const y = getBakirkoyHeight(x, z) + 1.2 + (((i * 19.1) % 100) / 100) * 9.5;
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteBaseY[i] = y;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: moteTex,
      color: 0xffe4b0,
      size: 0.42,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  group.add(motePoints);

  // Ferry Captain NPC at plaza south entrance
  const ferryNpc: NpcInfo = {
    id: 'ferry_captain',
    name: 'Vapur Kaptanı',
    title: 'Harita Işınlayıcı (Suriçi / Vadi / Belgrad)',
    x: 0,
    z: 14,
    interactRadius: 5.0,
    zone: 'bakirkoy_yedikule',
  };
  const fy = getBakirkoyHeight(ferryNpc.x, ferryNpc.z);
  group.add(buildFerryCaptainMesh(ferryNpc.x, fy, ferryNpc.z, stoneTex, woodTex));

  let elapsed = 0;

  return {
    zoneId: 'bakirkoy_yedikule',
    group,
    halfSize: BAKIRKOY_HALF,
    npcs: [ferryNpc],
    circleColliders,
    rectColliders,
    getHeight: getBakirkoyHeight,
    clampPosition: (x, z, radius) => {
      let nx = Math.max(-BAKIRKOY_HALF + 8, Math.min(BAKIRKOY_HALF - 8, x));
      let nz = Math.max(-BAKIRKOY_HALF + 8, Math.min(BAKIRKOY_SHORE_Z - 3.5, z));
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
      for (const r of rectColliders) {
        const cx = Math.max(r.minX, Math.min(nx, r.maxX));
        const cz = Math.max(r.minZ, Math.min(nz, r.maxZ));
        const dx = nx - cx;
        const dz = nz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          const d = Math.sqrt(dSq) || 0.001;
          nx = cx + (dx / d) * radius;
          nz = cz + (dz / d) * radius;
        }
      }
      return { x: nx, z: nz };
    },
    update: (dt: number) => {
      elapsed += dt;
      seaShaderMat.uniforms.uTime.value = elapsed;

      // Bobbing fishing boat by pier
      boatGroup.position.y = 0.04 + Math.sin(elapsed * 1.65) * 0.12;
      boatGroup.rotation.z = Math.sin(elapsed * 1.25) * 0.04;
      boatGroup.rotation.x = Math.cos(elapsed * 1.05) * 0.025;

      // Offshore Şehir Hatları vapur cruising east-west along Marmara horizon
      const vx = ((elapsed * 4.2 + 95) % 240) - 120;
      vapur.position.x = vx;
      vapur.position.y = 0.18 + Math.sin(elapsed * 1.25 + 1.1) * 0.14;
      vapur.rotation.z = Math.sin(elapsed * 0.95) * 0.015;

      // Waving Yedikule fortress banners
      for (const b of wavingBanners) {
        b.mesh.rotation.y = b.baseRotY + Math.sin(elapsed * 3.1 + b.phase) * 0.2;
      }

      // Flickering bastion braziers & warm plaza lamps
      for (const f of flames) {
        const fl = 0.9 + Math.sin(elapsed * 7.2 + f.phase) * 0.16;
        f.mesh.scale.set(0.95, fl, 0.95);
        const hs = 2.9 + (fl - 0.9) * 1.8;
        f.halo.scale.set(hs, hs, 1);
      }
      for (let i = 0; i < lampHalos.length; i++) {
        const ls = 2.55 + Math.sin(elapsed * 2.4 + i * 1.3) * 0.15;
        lampHalos[i].scale.set(ls, ls, 1);
      }

      // Flapping seagulls gliding above the Marmara shoreline
      for (const g of gulls) {
        const a = elapsed * g.speed + g.phase;
        const gx = g.centerX + Math.cos(a) * g.radiusX;
        const gz = g.centerZ + Math.sin(a) * g.radiusZ;
        const gy = g.baseY + Math.sin(elapsed * 0.9 + g.phase) * 1.1;
        g.root.position.set(gx, gy, gz);
        g.root.rotation.y = Math.atan2(-Math.sin(a) * g.radiusX, Math.cos(a) * g.radiusZ);
        const flap = Math.sin(elapsed * 4.6 + g.phase * 2.1) * 0.42;
        g.wingL.rotation.z = flap;
        g.wingR.rotation.z = -flap;
      }

      // Drifting golden dust motes
      const attr = motePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteBaseY.length; i++) {
        attr.setY(i, moteBaseY[i] + Math.sin(elapsed * 0.65 + i * 0.7) * 0.75);
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      disposeObjectTree(group);
      extraTextures.forEach((t) => t.dispose());
      byzantinePbr.dispose();
      stoneTex.dispose();
      woodTex.dispose();
    },
  };
}
