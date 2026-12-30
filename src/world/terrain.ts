import * as THREE from 'three';
import { SAFE_ZONE_HALF, SHORELINE_Z, WORLD_HALF, WORLD_SIZE } from '../types/game';
import type { OsmMapData } from './osmLoader';
import {
  createCobblestonePbr,
  createDirtPathPbr,
  createDryGrassPbr,
  createTerrainMacroRgbTexture,
  createWetStonePbr,
  type PbrTextureSet,
} from './textures';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic low-frequency edge perturbation for organic road & plaza splat transitions.
 */
function edgeNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.27 + z * 0.19) * 0.5 +
    Math.cos(x * 0.13 - z * 0.31) * 0.35 +
    Math.sin((x + z) * 0.43) * 0.15
  );
}

/**
 * Pure deterministic Istanbul topography heightmap.
 * - Elevated gentle Suriçi historic plaza plateau (~1.55m)
 * - Smooth slope descending toward Yedikule farm rolling hills (0.45m..1.15m)
 * - Smooth coastal descent to Marmara/Bosphorus shoreline (z=74..84 -> 0.0m..-0.85m)
 */
export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const maxBox = Math.max(Math.abs(x), Math.abs(z));

  // Suriçi plaza plateau kept nearly flat for fair combat & clean cobblestones
  const plateauWeight = 1 - smoothstep(SAFE_ZONE_HALF - 1, SAFE_ZONE_HALF + 20, maxBox);

  // Subtle rolling Anatolian/Thracian hill undulation outside the plaza
  const hills =
    Math.sin(x * 0.042 + 0.4) * Math.cos(z * 0.038 - 0.2) * 0.34 +
    Math.sin(x * 0.09 - z * 0.07) * 0.14 +
    0.72;

  // Northern ridge gently rises behind Yedikule walls for dramatic skyline silhouette
  const northRise = smoothstep(-28, -95, z) * 2.1;

  // Slight natural falloff from center plateau toward outer valley
  const outerBase = hills + northRise + (1 - smoothstep(26, 75, r)) * 0.4;
  let h = outerBase * (1 - plateauWeight) + 1.55 * plateauWeight;

  // Tiny cobblestone crown in center plaza
  if (plateauWeight > 0.2) {
    h += Math.cos(x * 0.12) * Math.cos(z * 0.12) * 0.04 * plateauWeight;
  }

  // Smooth descent to south Bosphorus/Marmara shoreline
  const shoreBlend = smoothstep(SHORELINE_Z - 14, SHORELINE_Z + 4, z);
  const shoreTarget = z > SHORELINE_Z ? -0.75 : 0.05;
  h = h * (1 - shoreBlend) + shoreTarget * shoreBlend;

  return Number.isFinite(h) ? h : 0;
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 0.0001) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

/**
 * 4-Channel PBR Terrain Splatting system using MeshStandardMaterial.onBeforeCompile.
 * R: Arnavut kaldırımı (cobblestone plaza & main roads)
 * G: Pale olive-green dry grass + soil
 * B: Dusty/muddy dirt trails
 * A: Wet shoreline stone / quay edge (with animated Marmara damp specular sheen)
 * Preserves native Three.js r170 PCFSoftShadowMap shadows, FogExp2, and ACES tone mapping.
 */
export class TerrainSystem {
  public readonly mesh: THREE.Mesh;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly splatTex: THREE.DataTexture;
  private readonly macroNoiseTex: THREE.CanvasTexture;
  private readonly cobbleSet: PbrTextureSet;
  private readonly grassSet: PbrTextureSet;
  private readonly dirtSet: PbrTextureSet;
  private readonly wetSet: PbrTextureSet;
  private readonly uTime = { value: 0 };

  constructor(mapData: OsmMapData, maxAnisotropy = 8) {
    const aniso = Math.min(8, Math.max(1, maxAnisotropy));
    this.cobbleSet = createCobblestonePbr(1, 1, aniso);
    this.grassSet = createDryGrassPbr(1, 1, aniso);
    this.dirtSet = createDirtPathPbr(1, 1, aniso);
    this.wetSet = createWetStonePbr(1, 1, aniso);
    this.macroNoiseTex = createTerrainMacroRgbTexture(aniso);

    // 1. Subdivided heightmap geometry (100x100 = ~2.2m spacing, smooth slopes & coastline)
    const segs = 100;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getTerrainHeight(vx, vz));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    // 2. Build 256x256 RGBA Splat Map incorporating OSM roads with organic weathered borders
    this.splatTex = this.buildSplatMap(mapData);

    // 3. PBR MeshStandardMaterial with 4-channel onBeforeCompile splatting + anti-tiling + wet shoreline sheen
    // Using grassSet.normalMap on native material guarantees USE_NORMALMAP_TANGENTSPACE & `tbn`
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.grassSet.map,
      normalMap: this.grassSet.normalMap,
      roughness: 1.0,
      metalness: 0.03,
    });

    const uSplat = { value: this.splatTex };
    const uMacro = { value: this.macroNoiseTex };
    const uDiffR = { value: this.cobbleSet.map };
    const uDiffB = { value: this.dirtSet.map };
    const uDiffA = { value: this.wetSet.map };
    const uNormR = { value: this.cobbleSet.normalMap };
    const uNormB = { value: this.dirtSet.normalMap };
    const uNormA = { value: this.wetSet.normalMap };
    const uRoughR = { value: this.cobbleSet.roughnessMap };
    const uRoughG = { value: this.grassSet.roughnessMap };
    const uRoughWet = { value: this.wetSet.roughnessMap };
    const uTime = this.uTime;
    const uShoreZ = { value: SHORELINE_Z };

    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uSplatMap = uSplat;
      shader.uniforms.uMacroNoise = uMacro;
      shader.uniforms.uDiffR = uDiffR;
      shader.uniforms.uDiffB = uDiffB;
      shader.uniforms.uDiffA = uDiffA;
      shader.uniforms.uNormR = uNormR;
      shader.uniforms.uNormB = uNormB;
      shader.uniforms.uNormA = uNormA;
      shader.uniforms.uRoughR = uRoughR;
      shader.uniforms.uRoughG = uRoughG;
      shader.uniforms.uRoughWet = uRoughWet;
      shader.uniforms.uTime = uTime;
      shader.uniforms.uShoreZ = uShoreZ;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vTerrainUv;
          varying vec3 vTerrainWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTerrainUv = uv;
          vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vTerrainUv;
          varying vec3 vTerrainWorldPos;
          uniform sampler2D uSplatMap;
          uniform sampler2D uMacroNoise;
          uniform sampler2D uDiffR;
          uniform sampler2D uDiffB;
          uniform sampler2D uDiffA;
          uniform sampler2D uNormR;
          uniform sampler2D uNormB;
          uniform sampler2D uNormA;
          uniform sampler2D uRoughR;
          uniform sampler2D uRoughG;
          uniform sampler2D uRoughWet;
          uniform float uTime;
          uniform float uShoreZ;`,
        )
        .replace(
          '#include <map_fragment>',
          `vec4 rawSplat = texture2D( uSplatMap, vTerrainUv );
          vec4 splatW = rawSplat / max(0.0001, rawSplat.r + rawSplat.g + rawSplat.b + rawSplat.a);
          vec2 tUv = vTerrainUv * 26.0;
          // Rotated secondary macro UV eliminates visible tiling repetition on wide hills
          mat2 macroRot = mat2(0.82, -0.57, 0.57, 0.82);
          vec2 tUvMacro = macroRot * (vTerrainUv * 10.5);

          vec3 macroSample = texture2D( uMacroNoise, vTerrainUv * 3.8 ).rgb;
          vec3 macroFine = texture2D( uMacroNoise, vTerrainUv * 11.2 ).rgb;
          float macroMod = mix(0.80, 1.15, macroSample.r * 0.72 + macroFine.r * 0.28);
          float dryShift = smoothstep(0.32, 0.78, macroSample.g);
          float dampPocket = smoothstep(0.55, 0.90, macroSample.b);

          // Animated gentle shoreline lapping wetness near Marmara/Bosphorus water edge
          float waveLap = sin(vTerrainWorldPos.x * 0.22 + uTime * 1.35) * 0.85
                        + cos(vTerrainWorldPos.x * 0.47 - uTime * 0.92) * 0.45;
          float shoreWet = smoothstep(uShoreZ - 9.5 + waveLap, uShoreZ - 1.5 + waveLap * 0.4, vTerrainWorldPos.z);
          float wetFactor = clamp(max(splatW.a, shoreWet * 0.92), 0.0, 1.0);

          vec3 blendedCol = vec3(0.0);
          if (splatW.r > 0.01) {
            vec3 cClose = texture2D( uDiffR, tUv * 1.08 ).rgb;
            vec3 cFar = texture2D( uDiffR, tUvMacro * 0.95 ).rgb;
            vec3 cobbleCol = mix(cClose, cFar, 0.16);
            // Subtle worn dust/moss tint pockets across the historic plaza
            cobbleCol = mix(cobbleCol, cobbleCol * vec3(0.90, 0.94, 0.82), dampPocket * 0.22);
            blendedCol += cobbleCol * splatW.r;
          }
          if (splatW.g > 0.01) {
            vec3 g1 = texture2D( map, tUv * 1.05 ).rgb;
            vec3 g2 = texture2D( map, tUvMacro ).rgb;
            vec3 grassCol = mix(g1, g2, 0.34);
            // Anatolian late-summer olive vs golden-dry grass modulation
            grassCol = mix(grassCol * vec3(0.92, 1.04, 0.88), grassCol * vec3(1.16, 1.02, 0.78), dryShift * 0.55);
            blendedCol += grassCol * splatW.g;
          }
          if (splatW.b > 0.01) {
            vec3 d1 = texture2D( uDiffB, tUv * 0.9 ).rgb;
            vec3 d2 = texture2D( uDiffB, tUvMacro * 1.1 ).rgb;
            blendedCol += mix(d1, d2, 0.28) * splatW.b;
          }
          if (splatW.a > 0.01) {
            vec3 wCol = texture2D( uDiffA, tUv * 1.15 ).rgb;
            blendedCol += wCol * splatW.a;
          }

          // Subtle darkening where terrain gets saturated by Marmara water spray
          float wetDarken = mix(1.0, 0.62, wetFactor * 0.85);
          // Slight soft edge grounding around low coastal lip
          float shoreAo = mix(0.84, 1.0, smoothstep(-0.8, 0.8, vTerrainWorldPos.y));
          diffuseColor.rgb *= blendedCol * macroMod * wetDarken * shoreAo;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = roughness;
          float rCobble = 0.86;
          float rGrass = 0.93;
          float rWet = 0.34;
          if (splatW.r > 0.01) {
            rCobble = texture2D( uRoughR, tUv * 1.08 ).g;
          }
          if (splatW.g + splatW.b > 0.01) {
            rGrass = texture2D( uRoughG, tUv * 1.05 ).g;
          }
          if (wetFactor > 0.01) {
            rWet = texture2D( uRoughWet, tUv * 1.15 ).g;
          }
          float baseRough = clamp(rCobble, 0.76, 0.94) * splatW.r
                          + clamp(rGrass, 0.86, 0.96) * (splatW.g + splatW.b)
                          + clamp(rWet, 0.20, 0.44) * splatW.a;
          // Lapping wet specular sheen lowers roughness sharply near Marmara water
          roughnessFactor *= mix(baseRough, clamp(rWet * 0.68, 0.14, 0.32), wetFactor * 0.88);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#if defined( USE_NORMALMAP_TANGENTSPACE )
            vec3 blendedN = vec3(0.0);
            if (splatW.r > 0.01) blendedN += (texture2D( uNormR, tUv * 1.08 ).xyz * 2.0 - 1.0) * splatW.r;
            if (splatW.g > 0.01) blendedN += (texture2D( normalMap, tUv * 1.05 ).xyz * 2.0 - 1.0) * splatW.g;
            if (splatW.b > 0.01) blendedN += (texture2D( uNormB, tUv * 0.9 ).xyz * 2.0 - 1.0) * splatW.b;
            if (splatW.a > 0.01) blendedN += (texture2D( uNormA, tUv * 1.15 ).xyz * 2.0 - 1.0) * splatW.a;
            vec3 mapN = normalize( blendedN + vec3(0.0, 0.0, 0.001) );
            // Slightly smoother wet film relaxes micro-normal amplitude near the waterline
            float nStrength = mix(1.15, 0.72, wetFactor * 0.65);
            mapN.xy *= normalScale * nStrength;
            normal = normalize( tbn * mapN );
          #endif`,
        );
    };

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'istanbulTerrain';
  }

  private buildSplatMap(mapData: OsmMapData): THREE.DataTexture {
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    for (let iy = 0; iy < size; iy++) {
      // PlaneGeometry UV v runs bottom->top -> after rotateX(-PI/2), +Z is iy=0
      const v = iy / (size - 1);
      const u_z = (0.5 - v) * WORLD_SIZE;
      for (let ix = 0; ix < size; ix++) {
        const u = ix / (size - 1);
        const wx = (u - 0.5) * WORLD_SIZE;
        const wz = u_z;
        const n = edgeNoise(wx, wz);

        let wR = 0; // Cobblestone
        let wG = 1; // Dry olive grass
        let wB = 0; // Dirt trail
        let wA = 0; // Wet shoreline stone

        // Suriçi plaza cobblestone with subtle organic curb transition
        const boxDist = Math.max(Math.abs(wx), Math.abs(wz)) + n * 0.45;
        if (boxDist < SAFE_ZONE_HALF + 2.8) {
          const blend = 1 - smoothstep(SAFE_ZONE_HALF - 1.4, SAFE_ZONE_HALF + 2.8, boxDist);
          wR = Math.max(wR, blend);
          wG *= 1 - blend * 0.94;
        }

        // OSM road splines with worn organic borders
        for (const road of mapData.roads) {
          const halfW = road.width * 0.5;
          for (let p = 0; p < road.points.length - 1; p++) {
            const a = road.points[p];
            const b = road.points[p + 1];
            const dSq = distToSegmentSq(wx, wz, a.x, a.z, b.x, b.z);
            if (dSq < (halfW + 3.6) ** 2) {
              const dist = Math.sqrt(dSq) + n * 0.65;
              const blend = 1 - smoothstep(halfW - 0.7, halfW + 2.5, dist);
              if (road.kind === 'cobble' || road.kind === 'avenue' || road.kind === 'tram') {
                wR = Math.max(wR, blend);
                wG *= 1 - blend * 0.94;
              } else {
                wB = Math.max(wB, blend);
                wG *= 1 - blend * 0.88;
              }
            }
          }
        }

        // Subtle dirt shoulder dusting along the plaza perimeter
        if (boxDist >= SAFE_ZONE_HALF + 0.6 && boxDist <= SAFE_ZONE_HALF + 5.6) {
          const dust = Math.sin(((boxDist - (SAFE_ZONE_HALF + 0.6)) / 5.0) * Math.PI);
          wB = Math.max(wB, dust * 0.42);
        }

        // Wet shoreline quay stone along south coast
        const shoreZPerturbed = wz + n * 1.1;
        if (shoreZPerturbed > SHORELINE_Z - 10) {
          const wet = smoothstep(SHORELINE_Z - 10, SHORELINE_Z - 1.8, shoreZPerturbed);
          wA = Math.max(wA, wet);
          wG *= 1 - wet * 0.94;
          wB *= 1 - wet * 0.88;
        }

        const sum = Math.max(0.001, wR + wG + wB + wA);
        const idx = (iy * size + ix) * 4;
        data[idx] = Math.round((wR / sum) * 255);
        data[idx + 1] = Math.round((wG / sum) * 255);
        data[idx + 2] = Math.round((wB / sum) * 255);
        data[idx + 3] = Math.round((wA / sum) * 255);
      }
    }

    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  public update(dt: number): void {
    this.uTime.value += dt;
  }

  public getMaxWorldCoord(): number {
    return WORLD_HALF;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.splatTex.dispose();
    this.macroNoiseTex.dispose();
    this.cobbleSet.dispose();
    this.grassSet.dispose();
    this.dirtSet.dispose();
    this.wetSet.dispose();
  }
}
