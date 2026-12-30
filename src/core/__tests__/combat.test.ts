import { describe, expect, it } from 'vitest';
import {
  applyXpGain,
  BASIC_ATTACK_HALF_ANGLE,
  BASIC_ATTACK_RANGE,
  calculateDamage,
  COMBO_MULTIPLIERS,
  computeKnockbackDisplacement,
  isInConeAoE,
  rollCrit,
} from '../combat';

describe('combat core', () => {
  it('enforces a minimum damage of 1 even against huge defense', () => {
    const dmg = calculateDamage({
      atk: 10,
      def: 500,
      avgDmgBonus: 0,
      comboMult: 1.0,
      isCrit: false,
    });
    expect(dmg).toBe(1);
  });

  it('computes exact Metin2 formula with avgDmgBonus, combo multiplier, and crit', () => {
    // (100 * 1.2 - 20 * 0.65) * 1.45 * 2.0 = (120 - 13) * 1.45 * 2.0 = 107 * 2.9 = 310.3 -> 310
    const dmg = calculateDamage({
      atk: 100,
      def: 20,
      avgDmgBonus: 0.2,
      comboMult: COMBO_MULTIPLIERS[3],
      isCrit: true,
    });
    expect(dmg).toBe(310);
  });

  it('matches exact 4-hit combo multipliers', () => {
    expect([...COMBO_MULTIPLIERS]).toEqual([1.0, 1.0, 1.15, 1.45]);
  });

  it('rolls crit deterministically with custom rng', () => {
    expect(rollCrit(0.1, () => 0.05)).toBe(true);
    expect(rollCrit(0.1, () => 0.25)).toBe(false);
  });

  it('detects targets inside 120° cone within 3.2m range', () => {
    const origin = { x: 0, z: 0 };
    const fwd = { x: 0, z: 1 };
    expect(isInConeAoE(origin, fwd, { x: 0, z: 3.0 }, BASIC_ATTACK_RANGE, BASIC_ATTACK_HALF_ANGLE)).toBe(true);
    expect(isInConeAoE(origin, fwd, { x: 0, z: -2.0 }, BASIC_ATTACK_RANGE, BASIC_ATTACK_HALF_ANGLE)).toBe(false);
    expect(isInConeAoE(origin, fwd, { x: 0, z: 4.5 }, BASIC_ATTACK_RANGE, BASIC_ATTACK_HALF_ANGLE)).toBe(false);
    // 50 deg off axis -> inside 60 deg half-angle
    expect(isInConeAoE(origin, fwd, { x: 1.5, z: 1.5 }, BASIC_ATTACK_RANGE, BASIC_ATTACK_HALF_ANGLE)).toBe(true);
  });

  it('computes knockback displacement vector of requested magnitude', () => {
    const v = computeKnockbackDisplacement({ x: 0, z: 0 }, { x: 3, z: 4 }, 2.5);
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(2.5, 5);
    expect(v.x).toBeCloseTo(1.5, 5);
    expect(v.z).toBeCloseTo(2.0, 5);
  });

  it('grants exact level-up stats per level (+100 HP, +25 SP, +6 ATK, +3 DEF)', () => {
    const res = applyXpGain(1, 0, 500);
    expect(res.levelsGained).toBeGreaterThanOrEqual(2);
    expect(res.bonusMaxHp).toBe(res.levelsGained * 100);
    expect(res.bonusMaxSp).toBe(res.levelsGained * 25);
    expect(res.bonusAtk).toBe(res.levelsGained * 6);
    expect(res.bonusDef).toBe(res.levelsGained * 3);
  });
});
