import { isInConeAoE } from '../core/combat';
import type { BossState, BossTelegraph, MobState, Vec2 } from '../types/game';

export const MEDUSA_GAZE_COOLDOWN = 11.0;
export const MEDUSA_GAZE_CHARGE_TIME = 1.6;
export const MEDUSA_GAZE_RANGE = 12.0;
export const MEDUSA_GAZE_HALF_ANGLE = Math.PI / 6; // 60 deg total cone
export const MEDUSA_GAZE_STUN_SEC = 2.5;
export const MEDUSA_VORTEX_THRESHOLDS = [0.65, 0.3] as const;

export interface BossUpdateResult {
  telegraph: BossTelegraph;
  startGazeWarning: boolean;
  fireGazeImpact: boolean;
  gazeHitPlayer: boolean;
  triggerVortex: boolean;
  vortexThreshold?: number;
}

export function createMedusaBossState(mobId: string): BossState {
  return {
    mobId,
    gazeCooldown: 5.0, // Initial delay before first Stone Gaze
    gazeCharging: false,
    gazeChargeTimer: 0,
    gazeLockedAngle: 0,
    triggeredVortexThresholds: [],
  };
}

/**
 * Pure Ters Medusa Boss AI state updater.
 * - Taş Bakış (11s CD): locks facing toward player, charges 1.6s in a 60° 12m cone telegraph.
 *   If player remains in cone on release -> heavy damage + 2.5s stun.
 * - Sarnıç Girdabı (%65 and %30 HP): expanding twin energy rings + summons 4 Taşlaşmış Muhafız.
 */
export function updateMedusaBossAI(
  boss: BossState,
  bossMob: MobState,
  playerPos: Vec2,
  dt: number,
): BossUpdateResult {
  const result: BossUpdateResult = {
    telegraph: {
      active: false,
      x: bossMob.x,
      z: bossMob.z,
      angle: boss.gazeLockedAngle,
      range: MEDUSA_GAZE_RANGE,
      halfAngleRad: MEDUSA_GAZE_HALF_ANGLE,
      progress: 0,
    },
    startGazeWarning: false,
    fireGazeImpact: false,
    gazeHitPlayer: false,
    triggerVortex: false,
  };

  // Check HP thresholds for Sarnıç Girdabı (%65 and %30)
  const hpRatio = Math.max(0, bossMob.hp / Math.max(1, bossMob.maxHp));
  for (const t of MEDUSA_VORTEX_THRESHOLDS) {
    if (hpRatio <= t && !boss.triggeredVortexThresholds.includes(t)) {
      boss.triggeredVortexThresholds.push(t);
      result.triggerVortex = true;
      result.vortexThreshold = t;
      break;
    }
  }

  if (bossMob.stunTimer > 0 && !boss.gazeCharging) {
    return result;
  }

  if (boss.gazeCharging) {
    boss.gazeChargeTimer += dt;
    const progress = Math.min(1, boss.gazeChargeTimer / MEDUSA_GAZE_CHARGE_TIME);
    result.telegraph = {
      active: true,
      x: bossMob.x,
      z: bossMob.z,
      angle: boss.gazeLockedAngle,
      range: MEDUSA_GAZE_RANGE,
      halfAngleRad: MEDUSA_GAZE_HALF_ANGLE,
      progress,
    };

    if (boss.gazeChargeTimer >= MEDUSA_GAZE_CHARGE_TIME) {
      boss.gazeCharging = false;
      boss.gazeChargeTimer = 0;
      boss.gazeCooldown = MEDUSA_GAZE_COOLDOWN;
      result.fireGazeImpact = true;
      result.telegraph.active = false;
      const fwd = {
        x: Math.sin(boss.gazeLockedAngle),
        z: Math.cos(boss.gazeLockedAngle),
      };
      result.gazeHitPlayer = isInConeAoE(
        { x: bossMob.x, z: bossMob.z },
        fwd,
        playerPos,
        MEDUSA_GAZE_RANGE,
        MEDUSA_GAZE_HALF_ANGLE,
        0.5,
      );
    }
  } else {
    boss.gazeCooldown -= dt;
    if (boss.gazeCooldown <= 0) {
      boss.gazeCharging = true;
      boss.gazeChargeTimer = 0;
      boss.gazeLockedAngle = Math.atan2(playerPos.x - bossMob.x, playerPos.z - bossMob.z);
      bossMob.rotationY = boss.gazeLockedAngle;
      result.startGazeWarning = true;
      result.telegraph = {
        active: true,
        x: bossMob.x,
        z: bossMob.z,
        angle: boss.gazeLockedAngle,
        range: MEDUSA_GAZE_RANGE,
        halfAngleRad: MEDUSA_GAZE_HALF_ANGLE,
        progress: 0,
      };
    }
  }

  return result;
}

export interface MedusaPose {
  coilSpinSpeed: number;
  torsoTiltX: number;
  torsoTiltZ: number;
  torsoBobY: number;
  headTiltX: number;
  headTiltZ: number;
  headScale: number;
  crownSpread: number;
  eyeIntensity: number;
  phase: 'idle' | 'gaze_charge' | 'vortex_slam';
}

/**
 * Pure procedural pose calculator for Ters Medusa's serpent-sway,
 * Stone Gaze windup telegraph, and Sarnıç Girdabı vortex slam.
 */
export function computeMedusaPose(
  boss: BossState | null,
  elapsed: number,
  vortexTimer = 0,
): MedusaPose {
  if (vortexTimer > 0) {
    const t = Math.min(1, vortexTimer / 0.8);
    const slam = Math.sin(t * Math.PI);
    return {
      coilSpinSpeed: 4.5,
      torsoTiltX: slam * 0.28,
      torsoTiltZ: Math.sin(elapsed * 18) * 0.08 * t,
      torsoBobY: slam * 0.55,
      headTiltX: -slam * 0.32,
      headTiltZ: Math.PI + Math.sin(elapsed * 14) * 0.14,
      headScale: 1.0 + slam * 0.14,
      crownSpread: 0.45 + slam * 0.45,
      eyeIntensity: 2.2 + slam * 2.0,
      phase: 'vortex_slam',
    };
  }

  if (boss?.gazeCharging) {
    const p = Math.min(1, boss.gazeChargeTimer / MEDUSA_GAZE_CHARGE_TIME);
    const tremble = Math.sin(elapsed * (16 + p * 26)) * (0.02 + p * 0.04);
    return {
      coilSpinSpeed: 1.8 + p * 3.2,
      torsoTiltX: 0.14 * p + tremble,
      torsoTiltZ: tremble * 1.4,
      torsoBobY: p * 0.38,
      headTiltX: -0.22 * p,
      headTiltZ: Math.PI + tremble * 1.8,
      headScale: 1.0 + p * 0.18,
      crownSpread: 0.2 + p * 0.65,
      eyeIntensity: 1.6 + p * 3.8,
      phase: 'gaze_charge',
    };
  }

  return {
    coilSpinSpeed: 0.9,
    torsoTiltX: Math.sin(elapsed * 1.8) * 0.055,
    torsoTiltZ: Math.cos(elapsed * 1.35) * 0.075,
    torsoBobY: Math.sin(elapsed * 2.2) * 0.12,
    headTiltX: Math.sin(elapsed * 1.6 + 0.6) * 0.06,
    headTiltZ: Math.PI + Math.sin(elapsed * 1.2) * 0.08,
    headScale: 1.0 + Math.sin(elapsed * 2.6) * 0.03,
    crownSpread: Math.sin(elapsed * 2.5) * 0.1,
    eyeIntensity: 1.2 + Math.sin(elapsed * 4.2) * 0.4,
    phase: 'idle',
  };
}

