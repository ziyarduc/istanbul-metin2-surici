import * as THREE from 'three';
import type { NpcInfo } from '../../types/game';
import type { CircleCollider, RectCollider } from '../istanbulArchitecture';
import {
  createByzantineWallPbr,
  createMacroNoiseTexture,
  createStoneWallTexture,
  createWoodTexture,
} from '../textures';
import { buildFerryCaptainMesh, disposeObjectTree, type BuiltZoneScene } from './zoneTypes';

export const BELGRAD_HALF = 130; // 260m x 260m

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function getBelgradHeight(x: number, z: number): number {
  const southSafe = 1 - smoothstep(14, 30, Math.hypot(x, z - 82));
  const undulation =
    Math.sin(x * 0.032) * Math.cos(z * 0.032) * 1.15 +
    Math.sin(x * 0.07 - z * 0.055) * 0.42 +
    1.5;
  const northRidge = smoothstep(-35, -110, z) * 3.8;
  return Number((undulation + northRidge) * (1 - southSafe) + 1.2 * southSafe);
}

function createSoftGlowTex(inner: string, mid: string, size = 128): THREE.CanvasTexture {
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

function createForestMistTex(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const puffs: Array<[number, number, number, number]> = [
    [0.5, 0.5, 0.46, 0.25],
    [0.34, 0.46, 0.28, 0.18],
    [0.66, 0.56, 0.28, 0.17],
  ];
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px * size, py * size, 0, px * size, py * size, pr * size);
    g.addColorStop(0, `rgba(232, 198, 162, ${a})`);
    g.addColorStop(0.55, `rgba(182, 134, 102, ${a * 0.42})`);
    g.addColorStop(1, 'rgba(130, 86, 62, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createForestSignTex(
  line1: string,
  line2: string,
  bgHex = '#4a2e1a',
  borderHex = '#d9b56a',
  subHex = '#f0d898',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Subtle horizontal wood grain streaks
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,220,170,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, canvas.width, 2);
  }
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#fff5dc';
  ctx.fillText(line1, canvas.width / 2, 42);
  ctx.font = '600 18px sans-serif';
  ctx.fillStyle = subHex;
  ctx.fillText(line2, canvas.width / 2, 76);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildBelgradOrmaniZone(): BuiltZoneScene {
  const group = new THREE.Group();
  const circleColliders: CircleCollider[] = [];
  const rectColliders: RectCollider[] = [];
  const extraTextures: THREE.Texture[] = [];

  const stoneTex = createStoneWallTexture(3, 2);
  const woodTex = createWoodTexture();
  const byzantinePbr = createByzantineWallPbr(8, 3, 8);
  const macroNoiseTex = createMacroNoiseTexture(4);
  macroNoiseTex.repeat.set(16, 16);
  const warmGlowTex = createSoftGlowTex('rgba(255,235,175,0.95)', 'rgba(255,148,48,0.52)');
  const moteTex = createSoftGlowTex('rgba(255,244,204,0.95)', 'rgba(255,196,95,0.42)', 64);
  const mistTex = createForestMistTex(256);

  extraTextures.push(macroNoiseTex, warmGlowTex, moteTex, mistTex);

  // Rich crimson-amber-moss forest floor with winding dusty dirt trail
  const geo = new THREE.PlaneGeometry(BELGRAD_HALF * 2, BELGRAD_HALF * 2, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, getBelgradHeight(vx, vz));

    const trailDist = Math.abs(vx - Math.sin(vz * 0.03) * 18);
    const onTrail = trailDist < 6.5 || Math.abs(vz + 12) < 5.5 || Math.hypot(vx, vz - 82) < 16;
    const patchNoise = Math.sin(vx * 0.13 + vz * 0.11) + Math.cos(vx * 0.08 - vz * 0.15);

    if (onTrail) {
      c.setHex(0x755238); // warm dusty autumn trail
    } else if (patchNoise > 0.75) {
      c.setHex(0x6e3a1f); // golden-rust fallen leaf bed
    } else if (patchNoise > -0.25) {
      c.setHex(0x572a1d); // crimson leaf carpet
    } else {
      c.setHex(0x3a2c1e); // deep forest moss
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const floorMesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: macroNoiseTex,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Towering Historic Double-Tiered Arched Aqueduct (Su Kemeri) in the North
  const aqMat = new THREE.MeshStandardMaterial({
    map: byzantinePbr.map,
    normalMap: byzantinePbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: byzantinePbr.roughnessMap,
    color: 0x7a6558,
    roughness: 0.92,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d2a,
    roughness: 0.96,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x8b7e6d, roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262628, roughness: 0.55, metalness: 0.8 });

  const aqZ = -96;
  const baseAqY = getBelgradHeight(0, aqZ);

  // Top & mid aqueduct channels + projecting cornice ledges
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(160, 3.0, 6.4), aqMat);
  topDeck.position.set(0, baseAqY + 23.2, aqZ);
  topDeck.castShadow = true;
  group.add(topDeck);
  const topCornice = new THREE.Mesh(new THREE.BoxGeometry(162, 0.75, 7.2), stoneMat);
  topCornice.position.set(0, baseAqY + 24.9, aqZ);
  group.add(topCornice);

  const midDeck = new THREE.Mesh(new THREE.BoxGeometry(160, 1.9, 6.8), aqMat);
  midDeck.position.set(0, baseAqY + 12.2, aqZ);
  group.add(midDeck);

  // Piers, stepped buttresses, moss patches, double-tier semicircular arches & hanging ivy vines
  const lowerArchGeo = new THREE.TorusGeometry(6.6, 1.15, 7, 16, Math.PI);
  const upperArchGeo = new THREE.TorusGeometry(6.4, 0.95, 7, 16, Math.PI);
  const vineGeo = new THREE.BoxGeometry(0.45, 5.2, 0.35);

  for (let i = -5; i <= 5; i++) {
    const px = i * 14;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 25.2, 6.4), aqMat);
    pillar.position.set(px, baseAqY + 12.0, aqZ);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    // Stepped damp moss-covered buttress foot
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.0, 7.8), mossMat);
    buttress.position.set(px, baseAqY + 2.4, aqZ);
    group.add(buttress);

    // Semicircular masonry arches bridging to next pier
    if (i < 5) {
      const midX = px + 7;
      const lowerArch = new THREE.Mesh(lowerArchGeo, aqMat);
      lowerArch.position.set(midX, baseAqY + 5.2, aqZ);
      lowerArch.scale.set(1, 1.0, 2.2);
      group.add(lowerArch);

      const upperArch = new THREE.Mesh(upperArchGeo, aqMat);
      upperArch.position.set(midX, baseAqY + 16.2, aqZ);
      upperArch.scale.set(1, 1.0, 2.0);
      group.add(upperArch);

      // Draped hanging moss/ivy vines along arch rims
      const vineL = new THREE.Mesh(vineGeo, mossMat);
      vineL.position.set(midX - 2.4, baseAqY + 19.6, aqZ + 3.15);
      group.add(vineL);
      const vineR = new THREE.Mesh(vineGeo, mossMat);
      vineR.scale.y = 0.72 + (Math.abs(i) % 3) * 0.22;
      vineR.position.set(midX + 2.8, baseAqY + 9.2, aqZ + 3.25);
      group.add(vineR);
    }

    rectColliders.push({ minX: px - 2.1, maxX: px + 2.1, minZ: aqZ - 3.5, maxZ: aqZ + 3.5 });
  }

  // Flickering stone braziers & subtle warm light framing the central aqueduct arch
  const flames: Array<{ mesh: THREE.Mesh; halo: THREE.Sprite; phase: number }> = [];
  const addBrazier = (bx: number, by: number, bz: number, phase: number, scale = 1.0) => {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.58 * scale, 1.15 * scale, 6), stoneMat);
    ped.position.set(bx, by + 0.57 * scale, bz);
    group.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * scale, 0.25 * scale, 0.45 * scale, 8), ironMat);
    bowl.position.set(bx, by + 1.3 * scale, bz);
    group.add(bowl);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32 * scale, 0.92 * scale, 6),
      new THREE.MeshBasicMaterial({ color: 0xff922e }),
    );
    flame.position.set(bx, by + 1.85 * scale, bz);
    group.add(flame);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0.74,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(bx, by + 1.9 * scale, bz);
    halo.scale.set(3.4 * scale, 3.4 * scale, 1);
    group.add(halo);
    flames.push({ mesh: flame, halo, phase });
  };
  addBrazier(-8.5, getBelgradHeight(-8.5, aqZ + 8.5), aqZ + 8.5, 0.3, 1.25);
  addBrazier(8.5, getBelgradHeight(8.5, aqZ + 8.5), aqZ + 8.5, 1.8, 1.25);
  const aqLight = new THREE.PointLight(0xffa44a, 3.4, 46, 1.3);
  aqLight.position.set(0, baseAqY + 9.5, aqZ + 12);
  group.add(aqLight);

  // Warm stone waymarker lanterns along the winding forest trail
  for (let wz = 56; wz >= -76; wz -= 28) {
    const trailX = Math.sin(wz * 0.03) * 18;
    const lx = trailX + (wz % 56 === 0 ? 7.6 : -7.6);
    addBrazier(lx, getBelgradHeight(lx, wz), wz, wz * 0.1, 0.75);
  }

  // Dramatic backlit amber mist pooled behind & under the ancient aqueduct arches
  for (let mi = -2; mi <= 2; mi++) {
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 26),
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mist.position.set(mi * 28, baseAqY + 10.5, aqZ - 6);
    group.add(mist);
  }

  // Enriched 3-Tier Crimson, Amber, and Rust Autumn Forest Canopy (InstancedMesh)
  const treeCount = 190;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.56, 7.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2f1d16, roughness: 0.96 });
  const lowerCanopyGeo = new THREE.DodecahedronGeometry(3.55, 1);
  const midCanopyGeo = new THREE.DodecahedronGeometry(2.85, 1);
  const topCanopyGeo = new THREE.DodecahedronGeometry(2.05, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const lowerCanopies = new THREE.InstancedMesh(lowerCanopyGeo, canopyMat, treeCount);
  const midCanopies = new THREE.InstancedMesh(midCanopyGeo, canopyMat, treeCount);
  const topCanopies = new THREE.InstancedMesh(topCanopyGeo, canopyMat, treeCount);

  const lowerPalette = [0x6e1918, 0x8a2419, 0x7c2d19, 0x92331b, 0x5c1d18];
  const midPalette = [0xb8421b, 0xc95a1e, 0xa83819, 0xba5e1c, 0x9f3317];
  const topPalette = [0xd98426, 0xe09b2e, 0xc86420, 0xd47624, 0xe2a838];
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();

  let placed = 0;
  for (let i = 0; i < 450 && placed < treeCount; i++) {
    const angle = i * 2.39996;
    const rad = 16 + ((i * 37) % 108);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;

    // Leave south ferry clearing, winding trail & aqueduct view clear for fighting
    if (Math.hypot(tx, tz - 82) < 20) continue;
    if (Math.abs(tx - Math.sin(tz * 0.03) * 18) < 9.5) continue;
    if (Math.abs(tz + 12) < 8.5) continue;
    if (tz < -88) continue;

    const ty = getBelgradHeight(tx, tz);
    const sc = 0.8 + ((i * 19) % 12) * 0.075;
    const rotY = i * 0.7;

    dummy.position.set(tx, ty + 3.1 * sc, tz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sc, sc * 1.18, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    // Tier 1: wide crimson/burgundy lower crown
    dummy.position.set(tx, ty + 6.4 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.78, sc * 1.15);
    dummy.updateMatrix();
    lowerCanopies.setMatrixAt(placed, dummy.matrix);
    colorObj.setHex(lowerPalette[i % lowerPalette.length]);
    lowerCanopies.setColorAt(placed, colorObj);

    // Tier 2: slightly offset amber/rust mid crown
    const ox = Math.cos(rotY) * 0.9 * sc;
    const oz = Math.sin(rotY) * 0.9 * sc;
    dummy.position.set(tx + ox, ty + 8.3 * sc, tz + oz);
    dummy.scale.set(sc * 1.0, sc * 0.82, sc * 1.0);
    dummy.updateMatrix();
    midCanopies.setMatrixAt(placed, dummy.matrix);
    colorObj.setHex(midPalette[(i + 1) % midPalette.length]);
    midCanopies.setColorAt(placed, colorObj);

    // Tier 3: sunlit golden-ochre upper canopy peak
    dummy.position.set(tx - ox * 0.5, ty + 10.1 * sc, tz - oz * 0.5);
    dummy.scale.set(sc * 0.92, sc * 0.72, sc * 0.92);
    dummy.updateMatrix();
    topCanopies.setMatrixAt(placed, dummy.matrix);
    colorObj.setHex(topPalette[(i + 2) % topPalette.length]);
    topCanopies.setColorAt(placed, colorObj);

    if (placed % 3 === 0) {
      circleColliders.push({ x: tx, z: tz, radius: 0.9 * sc });
    }
    placed++;
  }
  trunks.count = placed;
  lowerCanopies.count = placed;
  midCanopies.count = placed;
  topCanopies.count = placed;
  if (lowerCanopies.instanceColor) lowerCanopies.instanceColor.needsUpdate = true;
  if (midCanopies.instanceColor) midCanopies.instanceColor.needsUpdate = true;
  if (topCanopies.instanceColor) topCanopies.instanceColor.needsUpdate = true;
  group.add(trunks, lowerCanopies, midCanopies, topCanopies);

  // Scattered mossy forest boulders along trail margins (visual depth, no collider traps)
  const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, mossMat, 42);
  let rPlaced = 0;
  for (let i = 0; i < 42; i++) {
    const rz = -78 + (i / 42) * 145;
    const trailX = Math.sin(rz * 0.03) * 18;
    const rx = trailX + (i % 2 === 0 ? 8.2 : -8.2) + ((i * 7) % 5) * 0.5;
    if (Math.hypot(rx, rz - 82) < 19) continue;
    const sc = 0.65 + (i % 4) * 0.25;
    dummy.position.set(rx, getBelgradHeight(rx, rz) + sc * 0.35, rz);
    dummy.rotation.set(i * 0.3, i * 0.9, i * 0.2);
    dummy.scale.set(sc * 1.3, sc * 0.68, sc * 1.1);
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);
    rPlaced++;
  }
  rocks.count = rPlaced;
  group.add(rocks);

  // Atmospheric Golden Sunbeams piercing the autumn forest fog
  const sunbeamMats: THREE.ShaderMaterial[] = [];
  const beamCoords: Array<[number, number, number]> = [
    [0, 32, 6.2],
    [14, 0, 5.4],
    [-12, -26, 6.0],
    [6, -54, 6.8],
    [0, -78, 8.2],
    [-28, 12, 5.0],
    [34, -40, 5.5],
  ];
  for (const [bx, bz, radius] of beamCoords) {
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xffc970) },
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
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vec3 N = normalize(vNormalV);
          vec3 V = normalize(vViewPos);
          float edge = pow(abs(dot(N, V)), 1.75);
          float vFade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float shimmer = 0.8 + 0.2 * sin(vUv.x * 12.56 + uTime * 0.45);
          float alpha = edge * vFade * shimmer * 0.13;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.32, radius, 26, 14, 1, true),
      beamMat,
    );
    beam.position.set(bx, getBelgradHeight(bx, bz) + 12.0, bz);
    beam.rotation.z = 0.26;
    beam.rotation.x = -0.14;
    group.add(beam);
    sunbeamMats.push(beamMat);
  }

  // Drifting Falling Autumn Leaves (lightweight InstancedMesh, 220 tumbling leaves)
  const leafCount = 220;
  const leafGeo = new THREE.PlaneGeometry(0.46, 0.28);
  const leafMat = new THREE.MeshStandardMaterial({
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const leavesMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafPalette = [0xc42d1a, 0xe0601c, 0xeba126, 0x9c2016, 0xd47d1f];
  const leafData: Array<{
    x: number;
    y: number;
    z: number;
    fallSpeed: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
  }> = [];

  for (let i = 0; i < leafCount; i++) {
    const lx = (((i * 61.37) % 100) / 100 - 0.5) * 145;
    const lz = (((i * 43.19) % 100) / 100 - 0.5) * 165;
    const ly = getBelgradHeight(lx, lz) + 0.5 + (((i * 29.7) % 100) / 100) * 16.5;
    leafData.push({
      x: lx,
      y: ly,
      z: lz,
      fallSpeed: 1.0 + ((i * 11) % 10) * 0.14,
      swayAmp: 1.2 + ((i * 7) % 10) * 0.16,
      swayFreq: 0.8 + ((i * 13) % 10) * 0.08,
      phase: i * 0.92,
    });
    colorObj.setHex(leafPalette[i % leafPalette.length]);
    leavesMesh.setColorAt(i, colorObj);
  }
  if (leavesMesh.instanceColor) leavesMesh.instanceColor.needsUpdate = true;
  group.add(leavesMesh);

  // Gleaming golden dust/pollen motes drifting through the forest sunbeams
  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  const moteBaseY = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const x = (((i * 47.1) % 100) / 100 - 0.5) * 130;
    const z = (((i * 37.9) % 100) / 100 - 0.5) * 160;
    const y = getBelgradHeight(x, z) + 1.5 + (((i * 23.3) % 100) / 100) * 11.5;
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
      color: 0xffe29c,
      size: 0.44,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  group.add(motePoints);

  // Golden safe-zone ring & corner braziers at south clearing
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(15.5, 16.4, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb74d, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 1.32, 82);
  group.add(ring);
  for (const angle of [0.6, 2.54, 3.74, 5.68]) {
    const bx = Math.cos(angle) * 16.6;
    const bz = 82 + Math.sin(angle) * 16.6;
    addBrazier(bx, getBelgradHeight(bx, bz), bz, angle, 0.85);
  }

  // 2000s Historic Istanbul Belgrad Ormanı Props: Signage, Ottoman Orman Çeşmesi & Picnic Area
  const belgradSignTex = createForestSignTex('BELGRAD ORMANI', 'KIZIL ORMAN · MAĞLOVA', '#3d2514', '#e0b862');
  const maglovaSignTex = createForestSignTex('MAĞLOVA KEMERİ', 'MİMAR SİNAN · 1563', '#2e241b', '#d9b56a');
  const kitabeTex = createForestSignTex('ORMAN ÇEŞMESİ', 'VALİDE SULTAN · HAYRATI', '#d8cdb4', '#8f7d5e', '#4d3a22');
  extraTextures.push(belgradSignTex, maglovaSignTex, kitabeTex);

  const woodRusticMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x6b4a2c, roughness: 0.92 });
  const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0x8d3a28, roughness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29838, roughness: 0.35, metalness: 0.82 });

  // Mağlova / Valide Sultan Kemeri authentic monument plaque near northern aqueduct trail
  const aqSignX = -9.8;
  const aqSignZ = -76;
  const aqSignY = getBelgradHeight(aqSignX, aqSignZ);
  const aqPlaqueGrp = new THREE.Group();
  aqPlaqueGrp.position.set(aqSignX, aqSignY, aqSignZ);
  aqPlaqueGrp.rotation.y = 0.28;
  for (const px of [-1.25, 1.25]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), stoneMat);
    p.position.set(px, 1.1, 0);
    p.castShadow = true;
    aqPlaqueGrp.add(p);
  }
  const aqBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.15, 0.14),
    [stoneMat, stoneMat, stoneMat, stoneMat, new THREE.MeshBasicMaterial({ map: maglovaSignTex }), new THREE.MeshBasicMaterial({ map: maglovaSignTex })],
  );
  aqBoard.position.y = 2.05;
  aqPlaqueGrp.add(aqBoard);
  group.add(aqPlaqueGrp);

  // Wooden BELGRAD ORMANI trailhead sign with hanging warm lantern at south clearing north exit
  const trailSignX = 7.8;
  const trailSignZ = 67.5;
  const trailSignY = getBelgradHeight(trailSignX, trailSignZ);
  const trailGrp = new THREE.Group();
  trailGrp.position.set(trailSignX, trailSignY, trailSignZ);
  trailGrp.rotation.y = -0.32;
  for (const px of [-1.5, 1.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 4.0, 6), woodRusticMat);
    post.position.set(px, 2.0, 0);
    post.castShadow = true;
    trailGrp.add(post);
  }
  const trailBeam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.24, 0.24), woodRusticMat);
  trailBeam.position.y = 3.85;
  trailGrp.add(trailBeam);
  const trailRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.9), tileRoofMat);
  trailRoof.position.y = 4.06;
  trailGrp.add(trailRoof);
  const trailBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 1.2, 0.14),
    [woodRusticMat, woodRusticMat, woodRusticMat, woodRusticMat, new THREE.MeshBasicMaterial({ map: belgradSignTex }), new THREE.MeshBasicMaterial({ map: belgradSignTex })],
  );
  trailBoard.position.y = 2.95;
  trailGrp.add(trailBoard);
  const hangLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe096 }),
  );
  hangLantern.position.set(-1.5, 3.45, 0.52);
  trailGrp.add(hangLantern);
  const hangHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlowTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  hangHalo.position.copy(hangLantern.position);
  hangHalo.scale.set(2.4, 2.4, 1);
  trailGrp.add(hangHalo);
  group.add(trailGrp);

  // Carved Ottoman Stone Orman Çeşmesi (forest fountain) near safe camp
  const fountX = -11.5;
  const fountZ = 76.5;
  const fountY = getBelgradHeight(fountX, fountZ);
  const fountGrp = new THREE.Group();
  fountGrp.position.set(fountX, fountY, fountZ);
  fountGrp.rotation.y = 0.62;
  const fBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.6, 1.45), stoneMat);
  fBase.position.y = 1.8;
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  fountGrp.add(fBase);
  const fRoof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.15, 4), tileRoofMat);
  fRoof.rotation.y = Math.PI / 4;
  fRoof.position.y = 4.18;
  fountGrp.add(fRoof);
  const fArch = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 6, 16, Math.PI), brassMat);
  fArch.position.set(0, 1.75, 0.72);
  fountGrp.add(fArch);
  const fKitabe = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.62, 0.1),
    new THREE.MeshBasicMaterial({ map: kitabeTex }),
  );
  fKitabe.position.set(0, 2.95, 0.76);
  fountGrp.add(fKitabe);
  const fSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 6), brassMat);
  fSpout.rotation.x = Math.PI / 2;
  fSpout.position.set(0, 1.32, 0.9);
  fountGrp.add(fSpout);
  const fTrough = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 1.15), stoneMat);
  fTrough.position.set(0, 0.34, 1.25);
  fountGrp.add(fTrough);
  const fWaterMat = new THREE.MeshStandardMaterial({
    color: 0x3ca6c2,
    emissive: 0x164a5e,
    emissiveIntensity: 0.42,
    roughness: 0.12,
    metalness: 0.65,
    transparent: true,
    opacity: 0.86,
  });
  const fWater = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.85), fWaterMat);
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.set(0, 0.69, 1.25);
  fountGrp.add(fWater);
  const fStreamMat = new THREE.MeshBasicMaterial({
    color: 0xbef2ff,
    transparent: true,
    opacity: 0.72,
  });
  const fStream = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.64, 6), fStreamMat);
  fStream.position.set(0, 1.0, 1.1);
  fountGrp.add(fStream);
  group.add(fountGrp);
  circleColliders.push({ x: fountX, z: fountZ, radius: 1.9 });

  // Rustic wooden picnic benches along the grassy rim of the south safe clearing
  const picnicSpots: Array<[number, number, number]> = [
    [11.5, 81.5, -0.45],
    [-10.5, 87.5, 0.55],
    [9.5, 88.5, -0.25],
  ];
  for (const [px, pz, rot] of picnicSpots) {
    const pg = new THREE.Group();
    pg.position.set(px, getBelgradHeight(px, pz), pz);
    pg.rotation.y = rot;
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.95), woodRusticMat);
    tTop.position.y = 0.78;
    tTop.castShadow = true;
    pg.add(tTop);
    for (const bz of [-0.72, 0.72]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.36), woodRusticMat);
      bench.position.set(0, 0.44, bz);
      bench.castShadow = true;
      pg.add(bench);
    }
    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.65), woodRusticMat);
      leg.position.set(lx, 0.39, 0);
      pg.add(leg);
    }
    group.add(pg);
  }

  // Warm golden-crimson woodland camp fill light near Orman Çeşmesi & trailhead
  const campLight = new THREE.PointLight(0xffb462, 2.5, 34, 1.35);
  campLight.position.set(0, 5.5, 76);
  group.add(campLight);

  // Ferry Captain NPC
  const ferryNpc: NpcInfo = {
    id: 'ferry_captain',
    name: 'Vapur Kaptanı',
    title: 'Harita Işınlayıcı (Suriçi / Bakırköy / Vadi)',
    x: 0,
    z: 76,
    interactRadius: 5.2,
    zone: 'belgrad_ormani',
  };
  group.add(buildFerryCaptainMesh(ferryNpc.x, getBelgradHeight(ferryNpc.x, ferryNpc.z), ferryNpc.z, stoneTex, woodTex));

  let elapsed = 0;

  return {
    zoneId: 'belgrad_ormani',
    group,
    halfSize: BELGRAD_HALF,
    npcs: [ferryNpc],
    circleColliders,
    rectColliders,
    getHeight: getBelgradHeight,
    clampPosition: (x, z, radius) => {
      let nx = Math.max(-BELGRAD_HALF + 8, Math.min(BELGRAD_HALF - 8, x));
      let nz = Math.max(-BELGRAD_HALF + 8, Math.min(BELGRAD_HALF - 8, z));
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

      // Animated sunbeam shimmer
      for (const bm of sunbeamMats) {
        bm.uniforms.uTime.value = elapsed;
      }

      // Flickering trail lanterns & aqueduct braziers
      for (const f of flames) {
        const fl = 0.9 + Math.sin(elapsed * 7.1 + f.phase) * 0.16;
        f.mesh.scale.set(0.95, fl, 0.95);
        const hs = 3.1 + (fl - 0.9) * 1.9;
        f.halo.scale.set(hs, hs, 1);
      }
      aqLight.intensity = 3.2 + Math.sin(elapsed * 5.2) * 0.45;
      campLight.intensity = 2.4 + Math.sin(elapsed * 2.1) * 0.25;
      const hs = 2.35 + Math.sin(elapsed * 3.1) * 0.16;
      hangHalo.scale.set(hs, hs, 1);
      fStream.scale.x = 0.85 + Math.sin(elapsed * 12.0) * 0.2;
      fStream.scale.z = 0.85 + Math.cos(elapsed * 11.0) * 0.2;
      fWaterMat.emissiveIntensity = 0.38 + Math.sin(elapsed * 3.4) * 0.08;

      // Falling & tumbling autumn leaves
      for (let i = 0; i < leafData.length; i++) {
        const ld = leafData[i];
        ld.y -= ld.fallSpeed * dt;
        const groundY = getBelgradHeight(ld.x, ld.z) + 0.18;
        if (ld.y < groundY) {
          ld.y = groundY + 15.5 + (i % 5);
        }
        const swayX = Math.sin(elapsed * ld.swayFreq + ld.phase) * ld.swayAmp;
        const swayZ = Math.cos(elapsed * ld.swayFreq * 0.8 + ld.phase) * ld.swayAmp * 0.7;
        dummy.position.set(ld.x + swayX, ld.y, ld.z + swayZ);
        dummy.rotation.set(
          elapsed * 1.4 + ld.phase,
          elapsed * 0.9 + ld.phase * 1.3,
          Math.sin(elapsed * 2.2 + ld.phase) * 0.8,
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        leavesMesh.setMatrixAt(i, dummy.matrix);
      }
      leavesMesh.instanceMatrix.needsUpdate = true;

      // Floating sunlit dust motes
      const attr = motePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteBaseY.length; i++) {
        attr.setY(i, moteBaseY[i] + Math.sin(elapsed * 0.62 + i * 0.8) * 0.85);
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
