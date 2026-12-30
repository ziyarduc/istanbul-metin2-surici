import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a callback wrapped across tile boundaries so textures repeat seamlessly.
 */
function drawWrapped(
  size: number,
  x: number,
  y: number,
  radius: number,
  fn: (wx: number, wy: number) => void,
): void {
  const xs = [x];
  if (x - radius < 0) xs.push(x + size);
  if (x + radius > size) xs.push(x - size);
  const ys = [y];
  if (y - radius < 0) ys.push(y + size);
  if (y + radius > size) ys.push(y - size);
  for (const wx of xs) {
    for (const wy of ys) {
      fn(wx, wy);
    }
  }
}

/**
 * Bakes subtle crevice ambient occlusion from a heightmap directly into the diffuse canvas
 * so mortar seams, roof grooves, and plank joints feel deeply recessed.
 */
function bakeCreviceAo(
  diffCanvas: HTMLCanvasElement,
  heightCanvas: HTMLCanvasElement,
  strength = 0.42,
): void {
  const w = diffCanvas.width;
  const h = diffCanvas.height;
  const dCtx = diffCanvas.getContext('2d')!;
  const hCtx = heightCanvas.getContext('2d')!;
  const dImg = dCtx.getImageData(0, 0, w, h);
  const hData = hCtx.getImageData(0, 0, w, h).data;
  const d = dImg.data;

  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const hv = hData[idx] / 255;
    // Deepest troughs darken noticeably while flat raised faces stay untouched
    const ao = 1 - strength * Math.pow(Math.max(0, 1 - hv), 1.75);
    d[idx] = Math.max(0, Math.min(255, Math.round(d[idx] * ao)));
    d[idx + 1] = Math.max(0, Math.min(255, Math.round(d[idx + 1] * ao)));
    d[idx + 2] = Math.max(0, Math.min(255, Math.round(d[idx + 2] * ao)));
  }

  dCtx.putImageData(dImg, 0, 0);
}

/**
 * Periodic value noise helper for seamless procedural fBm patterns.
 */
function createPeriodicNoise(period: number, seed: number): (u: number, v: number) => number {
  const rand = createSeededRandom(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  const at = (ix: number, iy: number): number => {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    return grid[wy * period + wx];
  };

  return (u: number, v: number) => {
    const x = u * period;
    const y = v * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = at(x0, y0);
    const n10 = at(x0 + 1, y0);
    const n01 = at(x0, y0 + 1);
    const n11 = at(x0 + 1, y0 + 1);
    return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
  };
}

/**
 * Generates a high-contrast tangent-space Normal Map from a grayscale height canvas using a Sobel filter.
 */
export function generateNormalMapFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength = 2.8,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const out = oCtx.createImageData(w, h);

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;

      const invLen = 1 / Math.hypot(dX, dY, dZ);
      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nz = dZ * invLen;

      const idx = (y * w + x) * 4;
      out.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out.data[idx + 3] = 255;
    }
  }

  oCtx.putImageData(out, 0, 0);
  return finalizeTexture(outCanvas, repeatX, repeatY, false, anisotropy);
}

/**
 * Generates a linear Roughness Map from a height canvas mapped into [minRough, maxRough].
 */
function generateRoughnessMap(
  heightCanvas: HTMLCanvasElement,
  minRough: number,
  maxRough: number,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
  contrastGamma = 1.0,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const out = oCtx.createImageData(w, h);

  for (let i = 0; i < w * h; i++) {
    // Crevices stay rougher (dust/mortar/moss), raised worn caps slightly smoother
    const heightVal = Math.pow(src[i * 4] / 255, contrastGamma);
    const rough = maxRough - heightVal * (maxRough - minRough);
    const byte = Math.max(0, Math.min(255, Math.round(rough * 255)));
    const idx = i * 4;
    out.data[idx] = byte;
    out.data[idx + 1] = byte;
    out.data[idx + 2] = byte;
    out.data[idx + 3] = 255;
  }

  oCtx.putImageData(out, 0, 0);
  return finalizeTexture(outCanvas, repeatX, repeatY, false, anisotropy);
}

/**
 * Seamless grayscale macro-noise texture safe for direct MeshStandardMaterial `map` binding
 * in expansion zones without introducing color casts.
 */
export function createMacroNoiseTexture(anisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const r1 = createPeriodicNoise(4, 4441);
  const r2 = createPeriodicNoise(9, 4447);
  const r3 = createPeriodicNoise(19, 4451);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const lum = r1(u, v) * 0.52 + r2(u, v) * 0.31 + r3(u, v) * 0.17;
      // Soft neutral stone/soil contrast around mid-high gray so base vertex/material colors stay true
      const byte = Math.max(0, Math.min(255, Math.round((0.68 + (lum - 0.5) * 0.56) * 255)));
      const idx = (y * size + x) * 4;
      img.data[idx] = byte;
      img.data[idx + 1] = byte;
      img.data[idx + 2] = byte;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return finalizeTexture(canvas, 1, 1, false, anisotropy);
}

/**
 * Seamless multi-channel macro-noise texture used in Suriçi terrain splatting shader.
 * R: macro luminance variation, G: warm-dry / olive-lush shift, B: dampness / moss pockets.
 */
export function createTerrainMacroRgbTexture(anisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const r1 = createPeriodicNoise(4, 4441);
  const r2 = createPeriodicNoise(9, 4447);
  const r3 = createPeriodicNoise(19, 4451);
  const g1 = createPeriodicNoise(6, 5501);
  const g2 = createPeriodicNoise(14, 5507);
  const b1 = createPeriodicNoise(5, 6607);
  const b2 = createPeriodicNoise(12, 6619);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const lum = r1(u, v) * 0.52 + r2(u, v) * 0.31 + r3(u, v) * 0.17;
      const hue = g1(u, v) * 0.65 + g2(u, v) * 0.35;
      const damp = b1(u, v) * 0.6 + b2(u, v) * 0.4;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(lum * 255);
      img.data[idx + 1] = Math.round(hue * 255);
      img.data[idx + 2] = Math.round(damp * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return finalizeTexture(canvas, 1, 1, false, anisotropy);
}

/**
 * Weathered Istanbul Arnavut kaldırımı (desaturated gray-ochre cobblestone) PBR set.
 * Crisp 512x512 beveled stones, sandy mortar joints, baked crevice AO, and strong normal relief.
 */
export function createCobblestonePbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 512;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rand = createSeededRandom(1453);

  // Dark dusty mortar bed
  ctx.fillStyle = '#2d261f';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#141414';
  hCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 12;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols + 1; c++) {
      const jitterX = (rand() - 0.5) * 3.8;
      const jitterY = (rand() - 0.5) * 2.4;
      const w = colW - (5.0 + rand() * 2.0);
      const h = rowH - (4.6 + rand() * 1.8);
      const x = c * colW + offset + jitterX;
      const y = r * rowH + jitterY;

      // Muted earthy gray-ochre granite palette with subtle warm/cool block variation
      const base = Math.floor(84 + rand() * 44);
      const warmth = rand() > 0.3 ? 1 : -1;
      const red = Math.min(255, Math.max(40, base + Math.floor(8 + warmth * (4 + rand() * 8))));
      const green = Math.min(255, Math.max(40, base + Math.floor(3 + rand() * 6)));
      const blue = Math.min(255, Math.max(36, base - Math.floor(4 + warmth * (3 + rand() * 6))));
      const radius = 5 + rand() * 3;
      const hVal = Math.floor(155 + rand() * 85);

      const drawStone = (sx: number, sy: number) => {
        // Bevel halo on heightmap for rounded edges catching golden-hour grazing light
        hCtx.fillStyle = `rgb(${Math.floor(hVal * 0.48)},${Math.floor(hVal * 0.48)},${Math.floor(hVal * 0.48)})`;
        hCtx.beginPath();
        hCtx.roundRect(sx + 1, sy + 1, w, h, radius);
        hCtx.fill();

        const crownGrad = hCtx.createRadialGradient(
          sx + w * 0.48,
          sy + h * 0.44,
          2,
          sx + w * 0.5,
          sy + h * 0.5,
          Math.max(w, h) * 0.65,
        );
        crownGrad.addColorStop(0, `rgb(${Math.min(255, hVal + 18)},${Math.min(255, hVal + 18)},${Math.min(255, hVal + 18)})`);
        crownGrad.addColorStop(0.7, `rgb(${hVal},${hVal},${hVal})`);
        crownGrad.addColorStop(1, `rgb(${Math.floor(hVal * 0.55)},${Math.floor(hVal * 0.55)},${Math.floor(hVal * 0.55)})`);
        hCtx.fillStyle = crownGrad;
        hCtx.beginPath();
        hCtx.roundRect(sx + 2.5, sy + 2.5, w - 3, h - 3, radius * 0.85);
        hCtx.fill();

        // Subtle stone color gradient (worn sunlit center, darker lower edge)
        const dGrad = ctx.createLinearGradient(sx, sy, sx, sy + h);
        dGrad.addColorStop(0, `rgb(${Math.min(255, red + 10)},${Math.min(255, green + 9)},${Math.min(255, blue + 6)})`);
        dGrad.addColorStop(1, `rgb(${Math.max(20, red - 14)},${Math.max(20, green - 13)},${Math.max(20, blue - 11)})`);
        ctx.fillStyle = dGrad;
        ctx.beginPath();
        ctx.roundRect(sx + 1.5, sy + 1.5, w, h, radius);
        ctx.fill();

        // Rim highlight from foot traffic wear
        ctx.strokeStyle = 'rgba(218,202,174,0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(sx + 3, sy + 3, w - 3, h - 3, radius * 0.8);
        ctx.stroke();

        // Stone pitting & micro-chips
        for (let i = 0; i < 6; i++) {
          const px = sx + 4 + rand() * (w - 8);
          const py = sy + 4 + rand() * (h - 8);
          const pw = 1.5 + rand() * 3;
          ctx.fillStyle = rand() > 0.45 ? 'rgba(22,17,12,0.2)' : 'rgba(215,202,178,0.12)';
          ctx.fillRect(px, py, pw, pw);
          hCtx.fillStyle = rand() > 0.5 ? 'rgba(40,40,40,0.35)' : 'rgba(240,240,240,0.2)';
          hCtx.fillRect(px, py, pw, pw);
        }
      };

      // Only wrap boundary columns/rows
      if (c >= -1 && c <= cols + 1) {
        drawStone(x, y);
        if (y < rowH) drawStone(x, y + size);
        if (y + h > size - rowH) drawStone(x, y - size);
      }
    }
  }

  // Wrapped sandy dust streaks & occasional subtle moss specks in mortar
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 10 + rand() * 26;
    const isMoss = rand() > 0.72;
    drawWrapped(size, x, y, rx, (wx, wy) => {
      const g = ctx.createRadialGradient(wx, wy, 1, wx, wy, rx);
      g.addColorStop(0, isMoss ? 'rgba(64,74,42,0.18)' : 'rgba(84,72,56,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, rx, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  bakeCreviceAo(diff, hCanvas, 0.48);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 4.2, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.78, 0.95, repeatX, repeatY, anisotropy, 1.15);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Desaturated pale olive-green dry Anatolian grass + earth PBR set (seamless).
 */
export function createDryGrassPbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rand = createSeededRandom(2028);

  ctx.fillStyle = '#4a4f33';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#686868';
  hCtx.fillRect(0, 0, size, size);

  // Seamless soil & olive grass blotches
  for (let i = 0; i < 80; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 14 + rand() * 34;
    const isDirt = rand() > 0.56;
    const isDryGold = !isDirt && rand() > 0.65;
    drawWrapped(size, x, y, rad, (wx, wy) => {
      const grad = ctx.createRadialGradient(wx, wy, 2, wx, wy, rad);
      if (isDirt) {
        grad.addColorStop(0, 'rgba(98,78,54,0.48)');
      } else if (isDryGold) {
        grad.addColorStop(0, 'rgba(116,102,54,0.34)');
      } else {
        grad.addColorStop(0, 'rgba(72,88,46,0.42)');
      }
      grad.addColorStop(1, 'rgba(74,79,51,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wx, wy, rad, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = isDirt ? 'rgba(48,48,48,0.35)' : 'rgba(182,182,182,0.28)';
      hCtx.beginPath();
      hCtx.arc(wx, wy, rad * 0.65, 0, Math.PI * 2);
      hCtx.fill();
    });
  }

  // Fine dry grass blades (tilted strokes for organic meadow grain)
  ctx.lineWidth = 1.3;
  hCtx.lineWidth = 1.4;
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 6;
    const tilt = (rand() - 0.5) * 4;
    const isGolden = rand() > 0.72;
    const r = isGolden ? Math.floor(112 + rand() * 32) : Math.floor(64 + rand() * 34);
    const g = isGolden ? Math.floor(98 + rand() * 24) : Math.floor(74 + rand() * 36);
    const b = isGolden ? Math.floor(48 + rand() * 16) : Math.floor(36 + rand() * 20);
    const hv = Math.floor(115 + rand() * 125);

    drawWrapped(size, x, y, 8, (wx, wy) => {
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + tilt, wy - len);
      ctx.stroke();

      hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.beginPath();
      hCtx.moveTo(wx, wy);
      hCtx.lineTo(wx + tilt, wy - len);
      hCtx.stroke();
    });
  }

  // Tiny pebbles scattered in soil
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1.4 + rand() * 2.2;
    const shade = Math.floor(112 + rand() * 44);
    ctx.fillStyle = `rgb(${shade + 6},${shade},${shade - 10})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    hCtx.fillStyle = '#efefef';
    hCtx.beginPath();
    hCtx.arc(x, y, s, 0, Math.PI * 2);
    hCtx.fill();
  }

  bakeCreviceAo(diff, hCanvas, 0.28);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 2.6, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.87, 0.96, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Dusty worn dirt path PBR set with compacted pebbles & wagon-dust variation.
 */
export function createDirtPathPbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(3311);

  ctx.fillStyle = '#65513b';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 26;
    const dark = rand() > 0.45;
    drawWrapped(size, x, y, r, (wx, wy) => {
      const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
      g.addColorStop(0, dark ? 'rgba(58,44,30,0.32)' : 'rgba(138,114,84,0.26)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = dark ? 'rgba(38,38,38,0.38)' : 'rgba(202,202,202,0.34)';
      hCtx.beginPath();
      hCtx.arc(wx, wy, r * 0.6, 0, Math.PI * 2);
      hCtx.fill();
    });
  }

  // Scattered grit pebbles & occasional larger embedded stones
  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const big = rand() > 0.94;
    const rw = big ? 4 + rand() * 4 : 1.5 + rand() * 2.8;
    const rh = big ? 3 + rand() * 3 : 1.5 + rand() * 2.2;
    const shade = Math.floor(84 + rand() * 52);
    ctx.fillStyle = `rgb(${shade + 12},${shade},${shade - 14})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    hCtx.fillStyle = big ? '#f2f2f2' : '#d6d6d6';
    hCtx.beginPath();
    hCtx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    hCtx.fill();
  }

  bakeCreviceAo(diff, hCanvas, 0.34);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 3.2, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.86, 0.96, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Wet dark shoreline stone / damp quay edge PBR set with algae crevices & glossy water-worn tops.
 */
export function createWetStonePbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(5512);

  // Dark sea-moss mortar
  ctx.fillStyle = '#1b2624';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#181818';
  hCtx.fillRect(0, 0, size, size);

  for (let r = 0; r < 8; r++) {
    const offset = r % 2 === 0 ? 0 : 24;
    for (let c = -1; c <= 6; c++) {
      const x = c * 48 + offset;
      const y = r * 32;
      const v = Math.floor(48 + rand() * 34);
      const hv = Math.floor(145 + rand() * 90);
      ctx.fillStyle = `rgb(${v},${v + 7},${v + 9})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, 44, 28, 3);
      ctx.fill();

      // Damp sheen pitting
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(30,48,44,0.28)' : 'rgba(130,150,152,0.14)';
        ctx.fillRect(x + 4 + rand() * 36, y + 4 + rand() * 20, 4, 3);
      }

      const grad = hCtx.createLinearGradient(x, y, x, y + 32);
      grad.addColorStop(0, `rgb(${Math.min(255, hv + 15)},${Math.min(255, hv + 15)},${Math.min(255, hv + 15)})`);
      grad.addColorStop(1, `rgb(${Math.floor(hv * 0.72)},${Math.floor(hv * 0.72)},${Math.floor(hv * 0.72)})`);
      hCtx.fillStyle = grad;
      hCtx.beginPath();
      hCtx.roundRect(x + 2.5, y + 2.5, 43, 27, 3);
      hCtx.fill();
    }
  }

  bakeCreviceAo(diff, hCanvas, 0.52);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 3.8, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.24, 0.52, repeatX, repeatY, anisotropy, 1.2);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Byzantine alternating limestone & terracotta brick masonry PBR set (512x512)
 * inspired by the Theodosian Walls of Suriçi & Yedikule.
 */
export function createByzantineWallPbr(repeatX = 3, repeatY = 2, anisotropy = 8): PbrTextureSet {
  const size = 512;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(1458);

  // Warm pinkish-ochre horasan mortar
  ctx.fillStyle = '#5a493c';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#181818';
  hCtx.fillRect(0, 0, size, size);

  // Build exact repeating band layout that divides 512 evenly for clean vertical tiling:
  // Pattern: [44, 44, 36 (3 bricks)] = 124 ... use [48, 48, 32] = 128 * 4 = 512!
  const bands = [
    { h: 48, brick: false },
    { h: 48, brick: false },
    { h: 32, brick: true },
    { h: 48, brick: false },
    { h: 48, brick: false },
    { h: 32, brick: true },
    { h: 48, brick: false },
    { h: 48, brick: false },
    { h: 32, brick: true },
    { h: 48, brick: false },
    { h: 48, brick: false },
    { h: 32, brick: true },
  ];

  let y = 0;
  bands.forEach((band, bandIndex) => {
    const rows = band.brick ? 2 : 1;
    const subH = band.h / rows;
    const cols = band.brick ? 12 : 6;
    const colW = size / cols;

    for (let r = 0; r < rows; r++) {
      const cy = y + r * subH;
      const offset = (r + bandIndex) % 2 === 0 ? 0 : colW * 0.5;
      for (let c = -1; c <= cols + 1; c++) {
        const cx = c * colW + offset;
        const pad = band.brick ? 2.2 : 3.2;
        const bw = colW - pad * 2;
        const bh = subH - pad * 2;

        if (band.brick) {
          // Antique terracotta Byzantine brick
          const red = Math.floor(118 + rand() * 34);
          const green = Math.floor(58 + rand() * 20);
          const blue = Math.floor(44 + rand() * 16);
          ctx.fillStyle = `rgb(${red},${green},${blue})`;
        } else {
          // Warm weathered Küfeki limestone ashlar
          const base = Math.floor(118 + rand() * 40);
          const tint = (rand() - 0.5) * 14;
          ctx.fillStyle = `rgb(${Math.min(200, base + 12 + tint)},${Math.min(190, base + 4 + tint * 0.5)},${Math.max(55, base - 16)})`;
        }
        ctx.beginPath();
        ctx.roundRect(cx + pad, cy + pad, bw, bh, band.brick ? 1.5 : 3);
        ctx.fill();

        const hv = Math.floor(155 + rand() * 82);
        const hGrad = hCtx.createLinearGradient(cx, cy + pad, cx, cy + subH - pad);
        hGrad.addColorStop(0, `rgb(${Math.min(255, hv + 12)},${Math.min(255, hv + 12)},${Math.min(255, hv + 12)})`);
        hGrad.addColorStop(1, `rgb(${Math.floor(hv * 0.72)},${Math.floor(hv * 0.72)},${Math.floor(hv * 0.72)})`);
        hCtx.fillStyle = hGrad;
        hCtx.beginPath();
        hCtx.roundRect(cx + pad, cy + pad, bw, bh, band.brick ? 1.5 : 3);
        hCtx.fill();

        // Fine chisel pores & weathering
        const speckles = band.brick ? 3 : 7;
        for (let s = 0; s < speckles; s++) {
          const px = cx + pad + 2 + rand() * (bw - 4);
          const py = cy + pad + 2 + rand() * (bh - 4);
          ctx.fillStyle = rand() > 0.45 ? 'rgba(24,18,14,0.16)' : 'rgba(220,206,184,0.1)';
          ctx.fillRect(px, py, 2 + rand() * 3, 2);
          hCtx.fillStyle = 'rgba(42,42,42,0.28)';
          hCtx.fillRect(px, py, 2, 2);
        }
      }
    }
    y += band.h;
  });

  // Seamless rain soot streaks & subtle lichen
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const sy = rand() * size;
    const w = 6 + rand() * 14;
    const h = 22 + rand() * 52;
    const isMoss = rand() > 0.68;
    drawWrapped(size, x, sy, h * 0.5, (wx, wy) => {
      const g = ctx.createLinearGradient(wx, wy, wx, wy + h);
      g.addColorStop(0, isMoss ? 'rgba(54,66,38,0.24)' : 'rgba(26,20,16,0.24)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, w, h);
    });
  }

  bakeCreviceAo(diff, hCanvas, 0.46);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 4.1, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.82, 0.96, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Ornate veined Marmara marble PBR set for şadırvan fountain, arches, columns & curbs.
 */
export function createOttomanMarblePbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const n1 = createPeriodicNoise(5, 7103);
  const n2 = createPeriodicNoise(11, 7109);
  const n3 = createPeriodicNoise(23, 7121);
  const img = ctx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fbm = n1(u, v) * 0.55 + n2(u, v) * 0.3 + n3(u, v) * 0.15;
      const vein = Math.abs(Math.sin((u * 2.0 + v * 1.0 + fbm * 2.6) * Math.PI * 2));
      const sharpVein = Math.pow(1 - vein, 6.0);
      // Desaturated warm cream-grey Marmara marble (never blinding white)
      const base = 152 + fbm * 24 - sharpVein * 46;
      const r = Math.min(205, Math.max(82, base + 6));
      const g = Math.min(198, Math.max(80, base + 2 - sharpVein * 4));
      const b = Math.min(186, Math.max(76, base - 10 + sharpVein * 6));
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(r);
      img.data[idx + 1] = Math.round(g);
      img.data[idx + 2] = Math.round(b);
      img.data[idx + 3] = 255;

      const hv = Math.round(180 + fbm * 42 - sharpVein * 38);
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  // Subtle carved ashlar block joints
  ctx.strokeStyle = 'rgba(72,62,50,0.38)';
  ctx.lineWidth = 2;
  hCtx.strokeStyle = '#383838';
  hCtx.lineWidth = 2.5;
  for (let i = 0; i < 2; i++) {
    const yy = i * 128;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(size, yy);
    ctx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, yy);
    hCtx.lineTo(size, yy);
    hCtx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 128);
  ctx.moveTo(0, 128);
  ctx.lineTo(0, 256);
  ctx.stroke();
  hCtx.beginPath();
  hCtx.moveTo(128, 0);
  hCtx.lineTo(128, 128);
  hCtx.moveTo(0, 128);
  hCtx.lineTo(0, 256);
  hCtx.stroke();

  bakeCreviceAo(diff, hCanvas, 0.25);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 1.9, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.44, 0.72, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Curved red Ottoman terracotta roof tiles (kiremit) PBR set with strong barrel-ridge relief.
 */
export function createRoofTilePbr(repeatX = 3, repeatY = 2, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(555);

  ctx.fillStyle = '#4a2117';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#141414';
  hCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 10;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tileW;
      const y = r * tileH;
      const base = Math.floor(96 + rand() * 38);
      const red = Math.min(168, base + 14);
      const green = Math.floor(base * 0.48 + rand() * 10);
      const blue = Math.floor(base * 0.34 + rand() * 6);

      // Curved barrel tile shading
      const grad = ctx.createLinearGradient(x, y, x + tileW, y);
      grad.addColorStop(0, `rgb(${Math.floor(red * 0.6)},${Math.floor(green * 0.58)},${Math.floor(blue * 0.55)})`);
      grad.addColorStop(0.45, `rgb(${Math.min(180, red + 16)},${Math.min(115, green + 12)},${Math.min(90, blue + 8)})`);
      grad.addColorStop(1, `rgb(${Math.floor(red * 0.5)},${Math.floor(green * 0.48)},${Math.floor(blue * 0.48)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tileW, tileH - 2);

      // Overlapping bottom drop shadow
      ctx.fillStyle = 'rgba(18,8,5,0.48)';
      ctx.fillRect(x, y + tileH - 4, tileW, 4);

      // Subtle weathering / lichen spot
      if (rand() > 0.72) {
        ctx.fillStyle = 'rgba(54,48,28,0.28)';
        ctx.fillRect(x + 2, y + 4 + rand() * 12, tileW - 4, 5 + rand() * 6);
      }

      // Barrel profile on heightmap
      const hGrad = hCtx.createLinearGradient(x, y, x + tileW, y);
      hGrad.addColorStop(0, '#2a2a2a');
      hGrad.addColorStop(0.48, '#efefef');
      hGrad.addColorStop(1, '#262626');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(x, y, tileW, tileH - 3);
      hCtx.fillStyle = '#121212';
      hCtx.fillRect(x, y + tileH - 3, tileW, 3);
    }
  }

  bakeCreviceAo(diff, hCanvas, 0.42);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 4.4, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.76, 0.94, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Weathered Ottoman cedar/oak timber planks PBR set with fine wood grain, knots & nail heads.
 */
export function createWoodPbr(repeatX = 2, repeatY = 2, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(777);

  ctx.fillStyle = '#4e3522';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const toneShift = (rand() - 0.5) * 20;
    const r = Math.min(115, Math.max(52, 82 + toneShift));
    const g = Math.min(82, Math.max(34, 56 + toneShift * 0.7));
    const b = Math.min(58, Math.max(22, 36 + toneShift * 0.4));
    ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    ctx.fillRect(0, py + 1.5, size, plankH - 3);

    // Subtle wood grain fibers
    for (let s = 0; s < 26; s++) {
      const gy = py + 2 + rand() * (plankH - 4);
      const wave = (rand() - 0.5) * 2.6;
      const dark = rand() > 0.42;
      ctx.strokeStyle = dark ? 'rgba(26,15,8,0.28)' : 'rgba(138,104,68,0.18)';
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
      ctx.stroke();

      hCtx.strokeStyle = dark ? 'rgba(56,56,56,0.34)' : 'rgba(195,195,195,0.26)';
      hCtx.lineWidth = 1.0;
      hCtx.stroke();
    }

    // Occasional wood knot
    if (rand() > 0.45) {
      const kx = 24 + rand() * (size - 48);
      const ky = py + plankH * (0.3 + rand() * 0.4);
      ctx.fillStyle = 'rgba(28,16,8,0.48)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 7 + rand() * 4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      hCtx.fillStyle = '#3c3c3c';
      hCtx.beginPath();
      hCtx.ellipse(kx, ky, 6, 2.8, 0, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Plank bevel seam
    ctx.fillStyle = 'rgba(16,9,4,0.68)';
    ctx.fillRect(0, py, size, 2.5);
    hCtx.fillStyle = '#141414';
    hCtx.fillRect(0, py, size, 3);
    hCtx.fillStyle = '#c8c8c8';
    hCtx.fillRect(0, py + 3, size, 1.5);

    // Cross joint + iron nail heads
    const jx = Math.floor(((p * 89 + 40) % (size - 40)) + 20);
    ctx.fillStyle = 'rgba(16,9,4,0.58)';
    ctx.fillRect(jx, py, 2, plankH);
    hCtx.fillStyle = '#1a1a1a';
    hCtx.fillRect(jx, py, 2.5, plankH);

    for (const nx of [jx - 6, jx + 8]) {
      for (const ny of [py + 8, py + plankH - 8]) {
        ctx.fillStyle = '#1e1b18';
        ctx.beginPath();
        ctx.arc(nx, ny, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  bakeCreviceAo(diff, hCanvas, 0.36);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 3.1, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.78, 0.94, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Aged Ottoman lime plaster PBR set with troweled micro-relief and damp weathering.
 */
export function createPlasterPbr(
  hueShift = 0,
  repeatX = 2,
  repeatY = 1,
  anisotropy = 8,
): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(321 + hueShift * 7);

  const rBase = Math.min(200, Math.max(100, 160 + hueShift));
  const gBase = Math.min(186, Math.max(92, 144 + Math.floor(hueShift * 0.5)));
  const bBase = Math.min(164, Math.max(82, 118 - Math.floor(hueShift * 0.3)));
  ctx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 24;
    const light = rand() > 0.5;
    drawWrapped(size, x, y, rad, (wx, wy) => {
      const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, rad);
      g.addColorStop(0, light ? 'rgba(220,206,184,0.1)' : 'rgba(62,48,34,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, rad, 0, Math.PI * 2);
      ctx.fill();

      hCtx.fillStyle = light ? 'rgba(175,175,175,0.16)' : 'rgba(72,72,72,0.16)';
      hCtx.beginPath();
      hCtx.arc(wx, wy, rad * 0.7, 0, Math.PI * 2);
      hCtx.fill();
    });
  }

  // Subtle horizontal damp stain at bottom of wall
  const damp = ctx.createLinearGradient(0, size * 0.72, 0, size);
  damp.addColorStop(0, 'rgba(54,44,32,0)');
  damp.addColorStop(1, 'rgba(48,38,28,0.28)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 1.8, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.85, 0.96, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Patinated Istanbul lead dome sheeting (kurşun kubbe) with subtle radial seams.
 */
export function createLeadDomePbr(repeatX = 4, repeatY = 2, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(9901);

  ctx.fillStyle = '#4e595d';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#7c7c7c';
  hCtx.fillRect(0, 0, size, size);

  const strips = 8;
  const sw = size / strips;
  for (let i = 0; i < strips; i++) {
    const x = i * sw;
    const tone = Math.floor(72 + rand() * 18);
    ctx.fillStyle = `rgb(${tone},${tone + 9},${tone + 13})`;
    ctx.fillRect(x + 2, 0, sw - 4, size);

    // Raised vertical lead batten seam
    ctx.fillStyle = 'rgba(130,148,154,0.35)';
    ctx.fillRect(x, 0, 2.5, size);
    ctx.fillStyle = 'rgba(22,28,32,0.42)';
    ctx.fillRect(x + 2.5, 0, 2, size);

    hCtx.fillStyle = '#ededed';
    hCtx.fillRect(x, 0, 3, size);
    hCtx.fillStyle = '#404040';
    hCtx.fillRect(x + 3, 0, 1.5, size);
  }

  // Subtle horizontal sheet overlaps & oxidized patina
  for (let r = 0; r < 6; r++) {
    const y = r * (size / 6);
    ctx.fillStyle = 'rgba(26,34,36,0.28)';
    ctx.fillRect(0, y, size, 2);
    hCtx.fillStyle = '#464646';
    hCtx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 12 + rand() * 24;
    drawWrapped(size, x, y, rad, (wx, wy) => {
      const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, rad);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(104,128,124,0.16)' : 'rgba(32,38,42,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 3.0, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.44, 0.72, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Tileable procedural normal map for animated coastal Marmara/Bosphorus water ripples.
 */
export function createWaterNormalTexture(
  repeatX = 10,
  repeatY = 10,
  anisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const img = hCtx.createImageData(size, size);

  const n1 = createPeriodicNoise(6, 8811);
  const n2 = createPeriodicNoise(14, 8821);
  const n3 = createPeriodicNoise(26, 8831);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Anisotropic wave ridges slightly elongated horizontally
      const w =
        Math.sin((u * 4 + v * 1 + n1(u, v) * 0.5) * Math.PI * 2) * 0.25 +
        Math.cos((v * 6 - u * 2 + n2(u, v) * 0.6) * Math.PI * 2) * 0.18 +
        (n1(u, v) * 0.5 + n2(u, v) * 0.3 + n3(u, v) * 0.2 - 0.5) * 0.9;
      const val = Math.max(0, Math.min(255, Math.round((w * 0.5 + 0.5) * 255)));
      const idx = (y * size + x) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);
  return generateNormalMapFromHeight(hCanvas, 2.2, repeatX, repeatY, anisotropy);
}

/**
 * Warm multi-pane Ottoman wooden mullion window texture with glowing dusk hearth gradient.
 */
export function createWindowGlowTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const glow = ctx.createRadialGradient(w * 0.5, h * 0.62, 10, w * 0.5, h * 0.5, h * 0.62);
  glow.addColorStop(0, '#ffe3a3');
  glow.addColorStop(0.45, '#f2a444');
  glow.addColorStop(0.85, '#8f4719');
  glow.addColorStop(1, '#3b1d0c');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle curtain/interior shadow variation
  ctx.fillStyle = 'rgba(58,28,12,0.34)';
  ctx.fillRect(0, 0, w, h * 0.24);
  ctx.fillRect(0, 0, w * 0.14, h);
  ctx.fillRect(w * 0.86, 0, w * 0.14, h);

  // Wooden lattice & mullions (kafes/cumba frame)
  ctx.fillStyle = '#24170e';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillRect(0, 0, 10, h);
  ctx.fillRect(w - 10, 0, 10, h);
  // Central vertical & two horizontal bars
  ctx.fillRect(w * 0.5 - 4, 0, 8, h);
  ctx.fillRect(0, h * 0.36, w, 7);
  ctx.fillRect(0, h * 0.68, w, 7);

  // Subtle diamond lattice on upper transom
  ctx.strokeStyle = 'rgba(36,23,14,0.8)';
  ctx.lineWidth = 3;
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 28, 0);
    ctx.lineTo(i * 28 + 48, h * 0.36);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * 28 + 48, 0);
    ctx.lineTo(i * 28, h * 0.36);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout Anatolian dry grass tuft texture with warm golden tips and dark olive bases.
 */
export function createGrassBladeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(31415);

  ctx.clearRect(0, 0, size, size);

  const bladeCount = 17;
  for (let i = 0; i < bladeCount; i++) {
    const bx = 14 + (i / (bladeCount - 1)) * (size - 28) + (rand() - 0.5) * 8;
    const height = 62 + rand() * 56;
    const lean = (bx - size * 0.5) * 0.42 + (rand() - 0.5) * 26;
    const w = 5 + rand() * 5;
    const isDry = rand() > 0.55;

    const grad = ctx.createLinearGradient(bx, size, bx + lean, size - height);
    grad.addColorStop(0, '#2a3019');
    grad.addColorStop(0.55, isDry ? '#5e5c31' : '#434f26');
    grad.addColorStop(1, isDry ? '#9e8b4d' : '#737d3d');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, size);
    ctx.quadraticCurveTo(bx + lean * 0.45 - w * 0.25, size - height * 0.55, bx + lean, size - height);
    ctx.quadraticCurveTo(bx + lean * 0.45 + w * 0.25, size - height * 0.55, bx + w * 0.5, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Legacy helper wrappers kept for compatibility with Yerebatan, expansion zones & Metin stone.
 */
export function createCobblestoneTexture(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
  return createCobblestonePbr(repeatX, repeatY).map;
}

export function createStoneWallTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  return createByzantineWallPbr(repeatX, repeatY).map;
}

export function createGrassTexture(repeatX = 18, repeatY = 18): THREE.CanvasTexture {
  return createDryGrassPbr(repeatX, repeatY).map;
}

export function createMetinTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(666);

  ctx.fillStyle = '#140d18';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 200; i++) {
    const shade = Math.floor(18 + rand() * 38);
    ctx.fillStyle = `rgb(${shade + 10},${shade},${shade + 18})`;
    ctx.fillRect(rand() * size, rand() * size, 6 + rand() * 24, 6 + rand() * 22);
  }

  ctx.lineCap = 'round';
  for (let c = 0; c < 20; c++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle = c % 2 === 0 ? 'rgba(255,44,96,0.95)' : 'rgba(182,72,255,0.95)';
    ctx.lineWidth = 3.2 + rand() * 3.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 44;
      y += (rand() - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,226,184,0.88)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  return finalizeTexture(canvas, 1, 1, true);
}

export function createCrackedGroundTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(909);

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  const baseGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 122);
  baseGrad.addColorStop(0, 'rgba(72,12,52,0.96)');
  baseGrad.addColorStop(0.55, 'rgba(26,12,28,0.75)');
  baseGrad.addColorStop(1, 'rgba(26,12,28,0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    let r = 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    let a = angle;
    for (let s = 0; s < 5; s++) {
      r += 16 + rand() * 8;
      a += (rand() - 0.5) * 0.26;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,60,92,0.96)' : 'rgba(186,70,255,0.92)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,224,176,0.88)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlasterTexture(hueShift = 0): THREE.CanvasTexture {
  return createPlasterPbr(hueShift, 2, 1).map;
}

export function createRoofTileTexture(): THREE.CanvasTexture {
  return createRoofTilePbr(3, 2).map;
}

export function createWoodTexture(): THREE.CanvasTexture {
  return createWoodPbr(2, 2).map;
}

export function createWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(888);

  ctx.fillStyle = '#153848';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 280; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 14 + rand() * 26;
    const ry = 2.6 + rand() * 4.2;
    const bright = rand() > 0.48;
    drawWrapped(size, x, y, rx, (wx, wy) => {
      ctx.fillStyle = bright ? 'rgba(98,158,182,0.2)' : 'rgba(10,26,38,0.36)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return finalizeTexture(canvas, 12, 4, true);
}

/* ============================================================================
 * 2000s Historic Istanbul (Suriçi) Procedural Textures
 * Zero external assets/URLs — 100% Canvas2D.
 * ============================================================================ */

/**
 * Aged Istanbul avenue asphalt PBR set for Divanyolu Caddesi & T1 tramway corridor.
 */
export function createAsphaltPbr(repeatX = 1, repeatY = 1, anisotropy = 8): PbrTextureSet {
  const size = 256;
  const diff = document.createElement('canvas');
  diff.width = size;
  diff.height = size;
  const ctx = diff.getContext('2d')!;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  const rand = createSeededRandom(1999);

  ctx.fillStyle = '#38383b';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Subtle worn aggregate grain
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(44 + rand() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
    const hv = Math.floor(90 + rand() * 110);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // Subtle patched tar blotches
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 34;
    drawWrapped(size, x, y, r, (wx, wy) => {
      const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(32,32,36,0.34)' : 'rgba(78,74,70,0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const map = finalizeTexture(diff, repeatX, repeatY, true, anisotropy);
  const normalMap = generateNormalMapFromHeight(hCanvas, 1.9, repeatX, repeatY, anisotropy);
  const roughnessMap = generateRoughnessMap(hCanvas, 0.72, 0.94, repeatX, repeatY, anisotropy);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Enameled 2000s Turkish street signpost texture (classic blue-white, yellow historic, or green).
 */
export function createStreetSignTexture(
  text: string,
  variant: 'blue' | 'yellow' | 'green' = 'blue',
  subtitle?: string,
): THREE.CanvasTexture {
  const w = 256;
  const h = subtitle ? 96 : 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = variant === 'yellow' ? '#d8a626' : variant === 'green' ? '#1f5a3f' : '#144c8f';
  const fg = variant === 'yellow' ? '#1c1812' : '#f2f4f6';
  const border = variant === 'yellow' ? '#2c2214' : '#e6ebf0';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle enamel sheen gradient
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Crisp outer border
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const upper = text.toLocaleUpperCase('tr-TR');
  ctx.font = upper.length > 16 ? 'bold 20px sans-serif' : 'bold 24px sans-serif';
  ctx.fillText(upper, w / 2, subtitle ? h * 0.4 : h * 0.52, w - 24);

  if (subtitle) {
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = variant === 'yellow' ? '#3b2c12' : '#d8e4f2';
    ctx.fillText(subtitle.toLocaleUpperCase('tr-TR'), w / 2, h * 0.74, w - 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Classic 2000s Istanbul yellow taxi (sarı taksi) side body texture with black-white checker band.
 */
export function createTaxiSideTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5b31a';
  ctx.fillRect(0, 0, w, h);

  // Door seam lines
  ctx.strokeStyle = 'rgba(54,40,8,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(86, 10);
  ctx.lineTo(86, h - 10);
  ctx.moveTo(170, 10);
  ctx.lineTo(170, h - 10);
  ctx.stroke();

  // Classic black-and-white checker stripe
  const sq = 12;
  for (let i = 0; i < Math.ceil(w / sq); i++) {
    ctx.fillStyle = i % 2 === 0 ? '#181818' : '#f0ece1';
    ctx.fillRect(i * sq, 52, sq, sq);
    ctx.fillStyle = i % 2 === 1 ? '#181818' : '#f0ece1';
    ctx.fillRect(i * sq, 64, sq, sq);
  }

  // Tiny "34 T" badge
  ctx.fillStyle = '#181818';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('34 T 1998', w * 0.5, 102);

  // Door handles
  ctx.fillStyle = '#202020';
  ctx.fillRect(102, 34, 18, 6);
  ctx.fillRect(184, 34, 18, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Glowing yellow roof `TAKSİ` sign texture.
 */
export function createTaxiSignTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 48;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffe173';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1c1810';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#18140d';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAKSİ', w / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Nostalgic 2000s T1 Tramvay (ABB / Bombardier red-and-cream Divanyolu) side livery texture.
 */
export function createTramLiveryTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Cream upper body + classic Istanbul tram crimson lower skirt
  ctx.fillStyle = '#ded4be';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8f1f24';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  // Crisp gold/dark pinstripe
  ctx.fillStyle = '#241d1a';
  ctx.fillRect(0, h * 0.60, w, 5);
  ctx.fillStyle = '#c89b3c';
  ctx.fillRect(0, h * 0.65, w, 4);

  // Roof fascia stripe
  ctx.fillStyle = '#73181c';
  ctx.fillRect(0, 0, w, 16);

  // Warm illuminated passenger windows & double doors
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 80;
    const isDoor = i === 1 || i === 4;
    if (isDoor) {
      ctx.fillStyle = '#7a191e';
      ctx.fillRect(x, 26, 56, h - 34);
      ctx.strokeStyle = '#241d1a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, 26, 56, h - 34);
      ctx.beginPath();
      ctx.moveTo(x + 28, 26);
      ctx.lineTo(x + 28, h - 8);
      ctx.stroke();
      // Door glass
      const wg = ctx.createLinearGradient(x, 36, x, 108);
      wg.addColorStop(0, '#ffe2a6');
      wg.addColorStop(1, '#c97e2a');
      ctx.fillStyle = wg;
      ctx.fillRect(x + 6, 36, 18, 68);
      ctx.fillRect(x + 32, 36, 18, 68);
    } else {
      const wg = ctx.createLinearGradient(x, 30, x, 106);
      wg.addColorStop(0, '#ffd88f');
      wg.addColorStop(0.55, '#f2b154');
      wg.addColorStop(1, '#7a4718');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.roundRect(x, 32, 62, 72, 6);
      ctx.fill();
      ctx.strokeStyle = '#241f1c';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Side destination badge
  ctx.fillStyle = '#181e26';
  ctx.fillRect(190, 134, 132, 26);
  ctx.fillStyle = '#ffcb47';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T1 ZEYTİNBURNU - KABATAŞ', 256, 147, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Nostalgic 2000s T1 Tram front/rear cab texture with destination sign & headlights.
 */
export function createTramFrontTexture(): THREE.CanvasTexture {
  const w = 192;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ded4be';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8f1f24';
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = '#73181c';
  ctx.fillRect(0, 0, w, 20);

  // Destination LED/rollsign box
  ctx.fillStyle = '#14171a';
  ctx.fillRect(22, 28, w - 44, 34);
  ctx.fillStyle = '#ffce4c';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T1 • DİVANYOLU', w / 2, 45);

  // Windshield
  const g = ctx.createLinearGradient(0, 72, 0, 152);
  g.addColorStop(0, '#1f2e3a');
  g.addColorStop(0.6, '#394f5c');
  g.addColorStop(1, '#1a242c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(18, 72, w - 36, 78, 8);
  ctx.fill();
  ctx.strokeStyle = '#1b1715';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Headlights
  ctx.fillStyle = '#fff0bf';
  ctx.beginPath();
  ctx.arc(38, 196, 13, 0, Math.PI * 2);
  ctx.arc(w - 38, 196, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241b16';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Front grille & bumper
  ctx.fillStyle = '#221d1a';
  ctx.fillRect(62, 188, w - 124, 18);
  ctx.fillRect(10, 224, w - 20, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Çemberlitaş Sütunu (Column of Constantine) dark scorched porphyry stone banded with iron hoops.
 */
export function createPorphyryColumnTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(330);

  // Scorched imperial purple-burgundy porphyry
  ctx.fillStyle = '#3b2226';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const shade = Math.floor(rand() * 28);
    ctx.fillStyle = rand() > 0.45
      ? `rgba(${72 + shade},${40 + shade * 0.6},${44 + shade * 0.7},0.35)`
      : `rgba(${28 + shade * 0.4},${18 + shade * 0.3},${20 + shade * 0.3},0.42)`;
    ctx.fillRect(rand() * size, rand() * size, 8 + rand() * 26, 6 + rand() * 18);
  }

  // Drum seams & heavy riveted iron hoops (çemberler)
  for (let r = 0; r < 6; r++) {
    const y = r * (size / 6) + 18;
    ctx.fillStyle = '#181414';
    ctx.fillRect(0, y, size, 11);
    ctx.fillStyle = '#4a4340';
    ctx.fillRect(0, y + 2, size, 2.5);
    for (let x = 10; x < size; x += 24) {
      ctx.fillStyle = '#5c5450';
      ctx.beginPath();
      ctx.arc(x, y + 5.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, 1, 2, true);
}

/**
 * Nostalgic 2000s Kapalıçarşı / Mahmutpaşa striped scalloped shop awning with Turkish text.
 */
export function createShopAwningTexture(label: string, colorHex = '#8c2329'): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const stripes = 8;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorHex : '#e6dcc5';
    ctx.fillRect(i * sw, 0, sw, h);
  }

  // Dark valance strip carrying shop name
  ctx.fillStyle = 'rgba(20,14,12,0.78)';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.fillStyle = '#f5dc93';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toLocaleUpperCase('tr-TR'), w / 2, h - 19, w - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Classic 2000s blue-and-yellow PTT / Türk Telekom phone booth header texture.
 */
export function createPttBoothTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f0be1c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#154b8c';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillStyle = '#143866';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PTT', w / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Classic circular/panel İETT tram & bus stop signage texture.
 */
export function createIettSignTexture(stopName = 'DİVANYOLU'): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#124a8f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f0f4f8';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#f0f4f8';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('İETT', w / 2, 42);
  ctx.fillStyle = '#ffd046';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('T1 DURAK', w / 2, 74);
  ctx.fillStyle = '#dce8f6';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(stopName.toLocaleUpperCase('tr-TR'), w / 2, 100, w - 20);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Classic white-and-black Şehir Hatları Bosphorus vapur hull & window cabin texture.
 */
export function createVapurSideTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ebe6da';
  ctx.fillRect(0, 0, w, h);
  // Black lower hull band & subtle waterline
  ctx.fillStyle = '#1b1d20';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  ctx.fillStyle = '#8d2a24';
  ctx.fillRect(0, h * 0.90, w, h * 0.10);

  // Two decks of warm glowing ferry windows
  for (let deck = 0; deck < 2; deck++) {
    const wy = deck === 0 ? 18 : 54;
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffdfa0' : '#4a6070';
      ctx.fillRect(14 + i * 23, wy, 15, 20);
      ctx.strokeStyle = '#2d3238';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14 + i * 23, wy, 15, 20);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

