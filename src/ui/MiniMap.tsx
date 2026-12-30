import { useEffect, useRef } from 'react';
import {
  CISTERN_HALF,
  SAFE_ZONE_HALF,
  SHORELINE_Z,
  WORLD_HALF,
  type MinimapEntity,
  type ZoneId,
} from '../types/game';
import {
  ISTANBUL_2000S_MAP_DATA,
  getDistrictAt,
  type OsmBuildingSpec,
} from '../world/osmLoader';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerRotationY: number;
  entities: MinimapEntity[];
  inSafeZone: boolean;
  zone: ZoneId;
  zoneTitle?: string;
  zoneHalfSize?: number;
  floor?: number;
}

const MAP_SIZE = 166;

const BUILDING_COLORS: Record<
  OsmBuildingSpec['style'],
  { fill: string; stroke: string; lineWidth?: number }
> = {
  bedesten: { fill: '#c89b49', stroke: '#f0ce7e', lineWidth: 0.9 },
  bazaar: { fill: '#ad823e', stroke: '#dfc07a', lineWidth: 0.7 },
  han: { fill: '#967446', stroke: '#c7a46c', lineWidth: 0.65 },
  gate: { fill: '#d6a54b', stroke: '#ffe194', lineWidth: 0.8 },
  mosque: { fill: '#4e636e', stroke: '#e6c366', lineWidth: 1 },
  domed: { fill: '#6c5a57', stroke: '#a99184', lineWidth: 0.6 },
  firetower: { fill: '#d4af37', stroke: '#fff0b3', lineWidth: 0.9 },
  column: { fill: '#e0b84e', stroke: '#fff3cc', lineWidth: 0.9 },
  wall: { fill: '#756657', stroke: '#9c8b78', lineWidth: 1 },
  tower: { fill: '#8e7c68', stroke: '#bfa98d', lineWidth: 0.9 },
  house: { fill: '#88563c', stroke: '#5a3624', lineWidth: 0.45 },
};

const LANDMARK_LABELS: Record<string, { short: string; dx?: number; dy?: number }> = {
  lm_kapalicarsi: { short: 'K.Çarşı', dx: 0, dy: -12 },
  lm_nuruosmaniye: { short: 'Nuruosm.', dx: 0, dy: 9 },
  lm_beyazit: { short: 'Beyazıt', dx: 0, dy: 9 },
  lm_cemberlitas: { short: 'Ç.Taş', dx: 3, dy: 8 },
  lm_divanyolu: { short: 'Divanyolu', dx: -16, dy: 8 },
};

function renderSuriciBase(canvas: HTMLCanvasElement, half: number, dpr: number): void {
  canvas.width = Math.round(MAP_SIZE * dpr);
  canvas.height = Math.round(MAP_SIZE * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toPx = (wx: number, wz: number) => ({
    x: ((wx + half) / (half * 2)) * MAP_SIZE,
    y: ((wz + half) / (half * 2)) * MAP_SIZE,
  });
  const worldToPxScale = MAP_SIZE / (half * 2);

  // Historic Suriçi urban parchment-olive ground
  ctx.fillStyle = '#293022';
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

  // Subtle parchment map vignette grid
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.lineWidth = 0.6;
  for (let i = 1; i < 4; i++) {
    const pos = (MAP_SIZE / 4) * i;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, MAP_SIZE);
    ctx.moveTo(0, pos);
    ctx.lineTo(MAP_SIZE, pos);
    ctx.stroke();
  }

  // Marmara Sea & shoreline
  const shoreY = toPx(0, SHORELINE_Z).y;
  const seaGrad = ctx.createLinearGradient(0, shoreY, 0, MAP_SIZE);
  seaGrad.addColorStop(0, '#18506e');
  seaGrad.addColorStop(1, '#0d2c40');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, shoreY, MAP_SIZE, MAP_SIZE - shoreY);

  ctx.strokeStyle = 'rgba(180, 224, 240, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, shoreY);
  ctx.lineTo(MAP_SIZE, shoreY);
  ctx.stroke();

  // Suriçi İskele pier
  const pierTop = toPx(-3.2, SHORELINE_Z);
  ctx.fillStyle = '#9c7143';
  ctx.fillRect(pierTop.x, pierTop.y, Math.max(4, 6.4 * worldToPxScale), 11);

  // Road network (dirt -> cobble -> avenue)
  const drawRoad = (
    points: Array<{ x: number; z: number }>,
    width: number,
    strokeStyle: string,
  ) => {
    if (points.length < 2) return;
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = Math.max(1.2, width * worldToPxScale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const first = toPx(points[0].x, points[0].z);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < points.length; i++) {
      const pt = toPx(points[i].x, points[i].z);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  };

  for (const road of ISTANBUL_2000S_MAP_DATA.roads) {
    if (road.kind === 'dirt') drawRoad(road.points, road.width, '#726045');
  }
  for (const road of ISTANBUL_2000S_MAP_DATA.roads) {
    if (road.kind === 'cobble') drawRoad(road.points, road.width, '#b3a17f');
  }
  for (const road of ISTANBUL_2000S_MAP_DATA.roads) {
    if (road.kind === 'avenue') {
      drawRoad(road.points, road.width + 1.4, '#4d3e2b');
      drawRoad(road.points, road.width, '#d8c59d');
    }
  }

  // Safe zone plaza
  const szMin = toPx(-SAFE_ZONE_HALF, -SAFE_ZONE_HALF);
  const szMax = toPx(SAFE_ZONE_HALF, SAFE_ZONE_HALF);
  ctx.fillStyle = 'rgba(154, 134, 102, 0.56)';
  ctx.fillRect(szMin.x, szMin.y, szMax.x - szMin.x, szMax.y - szMin.y);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(szMin.x, szMin.y, szMax.x - szMin.x, szMax.y - szMin.y);

  // T1 Tramvay / Divanyolu dashed crimson-gold line
  const tramPts = ISTANBUL_2000S_MAP_DATA.tramPath ?? [];
  if (tramPts.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#9e2620';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const start = toPx(tramPts[0].x, tramPts[0].z);
    ctx.moveTo(start.x, start.y);
    for (let i = 1; i < tramPts.length; i++) {
      const pt = toPx(tramPts[i].x, tramPts[i].z);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffd970';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.restore();
  }

  // Real building footprint polygons (shaded by style)
  for (const b of ISTANBUL_2000S_MAP_DATA.buildings) {
    const style = BUILDING_COLORS[b.style] ?? BUILDING_COLORS.house;
    ctx.fillStyle = style.fill;
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.lineWidth ?? 0.6;

    if (b.polygon && b.polygon.length >= 3) {
      ctx.beginPath();
      const p0 = toPx(b.polygon[0].x, b.polygon[0].z);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < b.polygon.length; i++) {
        const pi = toPx(b.polygon[i].x, b.polygon[i].z);
        ctx.lineTo(pi.x, pi.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const c = toPx(b.x, b.z);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-b.rotationY);
      const bw = Math.max(1.5, b.width * worldToPxScale);
      const bd = Math.max(1.5, b.depth * worldToPxScale);
      ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
      ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);
      ctx.restore();
    }

    if (b.style === 'mosque') {
      const mc = toPx(b.x, b.z);
      ctx.fillStyle = '#f2ce66';
      ctx.beginPath();
      ctx.arc(mc.x, mc.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Central Şadırvan fountain
  const center = toPx(0, 0);
  ctx.fillStyle = '#40c1df';
  ctx.strokeStyle = '#ffe59c';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(center.x, center.y, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Miniature landmark markers & abbreviations
  const landmarks = ISTANBUL_2000S_MAP_DATA.landmarks ?? [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 7px "Segoe UI", system-ui, sans-serif';

  for (const lm of landmarks) {
    const p = toPx(lm.x, lm.z);
    if (lm.kind === 'tram_stop') {
      ctx.fillStyle = '#c0392b';
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 0.7;
      ctx.fillRect(p.x - 2.3, p.y - 2.3, 4.6, 4.6);
      ctx.strokeRect(p.x - 2.3, p.y - 2.3, 4.6, 4.6);
    } else if (lm.kind === 'column') {
      ctx.fillStyle = '#ffd86b';
      ctx.strokeStyle = '#24170c';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (lm.kind === 'tower') {
      ctx.fillStyle = '#ffd86b';
      ctx.strokeStyle = '#24170c';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 3);
      ctx.lineTo(p.x + 2.4, p.y);
      ctx.lineTo(p.x, p.y + 3);
      ctx.lineTo(p.x - 2.4, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const labelSpec = LANDMARK_LABELS[lm.id];
    if (labelSpec) {
      const lx = Math.max(18, Math.min(MAP_SIZE - 18, p.x + (labelSpec.dx ?? 0)));
      const ly = Math.max(6, Math.min(MAP_SIZE - 6, p.y + (labelSpec.dy ?? 0)));
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(12, 8, 5, 0.9)';
      ctx.strokeText(labelSpec.short, lx, ly);
      ctx.fillStyle = lm.id === 'lm_divanyolu' ? '#ffd873' : '#f7e6bf';
      ctx.fillText(labelSpec.short, lx, ly);
    }
  }
}

export function MiniMap({
  playerX,
  playerZ,
  playerRotationY,
  entities,
  inSafeZone,
  zone,
  zoneTitle,
  zoneHalfSize,
  floor,
}: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const suriciCacheRef = useRef<{ canvas: HTMLCanvasElement; half: number; dpr: number } | null>(
    null,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(MAP_SIZE * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const half = zoneHalfSize ?? (zone === 'yerebatan' ? CISTERN_HALF : WORLD_HALF);
    const toPx = (wx: number, wz: number) => ({
      x: ((wx + half) / (half * 2)) * MAP_SIZE,
      y: ((wz + half) / (half * 2)) * MAP_SIZE,
    });

    if (zone === 'yerebatan') {
      ctx.fillStyle = floor === 9 ? '#0d1412' : '#0f2730';
      ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
      ctx.strokeStyle = '#26c6da';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, 2, MAP_SIZE - 4, MAP_SIZE - 4);
      ctx.fillStyle = 'rgba(130, 145, 150, 0.55)';
      for (const cx of [-18, -6, 6, 18]) {
        for (const cz of [-18, -6, 6, 18]) {
          if (Math.abs(cx) === 6 && Math.abs(cz) === 6) continue;
          const p = toPx(cx, cz);
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
      }
    } else if (zone === 'bakirkoy_yedikule') {
      ctx.fillStyle = '#404a30';
      ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
      const shoreY = toPx(0, 92).y;
      ctx.fillStyle = '#19495c';
      ctx.fillRect(0, shoreY, MAP_SIZE, MAP_SIZE - shoreY);
      const wallX = toPx(-88, 0).x;
      ctx.fillStyle = '#7c6550';
      ctx.fillRect(wallX - 2, 0, 5, shoreY);
      const szMin = toPx(-24, -24);
      const szMax = toPx(24, 24);
      ctx.fillStyle = 'rgba(138, 120, 96, 0.78)';
      ctx.fillRect(szMin.x, szMin.y, szMax.x - szMin.x, szMax.y - szMin.y);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(szMin.x, szMin.y, szMax.x - szMin.x, szMax.y - szMin.y);
    } else if (zone === 'rumeli_vadisi') {
      ctx.fillStyle = '#0d4c5c';
      ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
      const drawIsland = (cx: number, cz: number, r: number, color: string) => {
        const p = toPx(cx, cz);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (r / (half * 2)) * MAP_SIZE, 0, Math.PI * 2);
        ctx.fill();
      };
      // Bridges
      ctx.strokeStyle = '#9c927d';
      ctx.lineWidth = 6;
      const drawBr = (x1: number, z1: number, x2: number, z2: number) => {
        const a = toPx(x1, z1);
        const b = toPx(x2, z2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      };
      drawBr(0, 31, 0, 52);
      drawBr(0, -31, 0, -52);
      drawBr(-31, 2, -49, 2);
      drawBr(31, 2, 49, 2);
      drawIsland(0, 0, 34, '#566b46');
      drawIsland(0, 76, 28, '#8c816f');
      drawIsland(-74, 4, 28, '#4f6642');
      drawIsland(74, 4, 28, '#4f6642');
      drawIsland(0, -76, 28, '#4f6642');
    } else if (zone === 'belgrad_ormani') {
      ctx.fillStyle = '#472219';
      ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
      const aqY = toPx(0, -96).y;
      ctx.fillStyle = '#7c6556';
      ctx.fillRect(toPx(-78, -96).x, aqY - 2, (156 / (half * 2)) * MAP_SIZE, 5);
      const safeP = toPx(0, 82);
      ctx.fillStyle = 'rgba(138, 120, 96, 0.72)';
      ctx.beginPath();
      ctx.arc(safeP.x, safeP.y, (16 / (half * 2)) * MAP_SIZE, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffb74d';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      const cached = suriciCacheRef.current;
      if (!cached || cached.half !== half || cached.dpr !== dpr) {
        const off = document.createElement('canvas');
        renderSuriciBase(off, half, dpr);
        suriciCacheRef.current = { canvas: off, half, dpr };
      }
      ctx.drawImage(suriciCacheRef.current!.canvas, 0, 0, MAP_SIZE, MAP_SIZE);
    }

    for (const ent of entities) {
      const p = toPx(ent.x, ent.z);
      if (ent.kind === 'npc') {
        ctx.fillStyle = '#52e59a';
        ctx.strokeStyle = '#0d261a';
        ctx.lineWidth = 0.7;
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
        ctx.strokeRect(p.x - 2.5, p.y - 2.5, 5, 5);
      } else if (ent.kind === 'seal') {
        ctx.fillStyle = '#ffd24c';
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      } else if (ent.kind === 'gorgon') {
        ctx.fillStyle = '#39ff14';
        ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
      } else if (ent.kind === 'boss') {
        ctx.fillStyle = '#39ff14';
        ctx.strokeStyle = '#ff2b2b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'mob') {
        ctx.fillStyle = ent.aggro ? '#ff3b3b' : '#e07a52';
        ctx.beginPath();
        ctx.arc(p.x, p.y, ent.aggro ? 2.6 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'metin') {
        ctx.fillStyle = '#e040ff';
        ctx.strokeStyle = '#ffd84d';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    const pl = toPx(playerX, playerZ);
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(-playerRotationY + Math.PI);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#1a120b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, playerRotationY, entities, zone, zoneHalfSize, floor]);

  const headerLabel =
    zone === 'yerebatan'
      ? `Sarnıç Kat ${floor ?? 1}`
      : zone === 'surici'
        ? getDistrictAt(playerX, playerZ)
        : zoneTitle
          ? `${zoneTitle.split(' ')[0]}${inSafeZone ? ' (Güv.)' : ''}`
          : inSafeZone
            ? 'Suriçi (Güvenli)'
            : 'Yedikule / Sahil';

  return (
    <div className="m2-panel minimap-box">
      <div className="minimap-header">
        <span className="minimap-district" title={headerLabel}>
          {headerLabel}
        </span>
        <span className="minimap-coords">
          {Math.round(playerX)}, {Math.round(playerZ)}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: MAP_SIZE, height: MAP_SIZE }}
        className="minimap-canvas"
      />
      <div className="minimap-legend">
        <span><i className="dot dot-npc" />NPC</span>
        <span><i className="dot dot-mob" />Mob</span>
        <span><i className="dot dot-metin" />{zone === 'yerebatan' ? 'Boss/M' : 'Metin'}</span>
      </div>
    </div>
  );
}
