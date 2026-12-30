import { describe, expect, it } from 'vitest';
import {
  attemptUpgrade,
  createMoonlightYatagan,
  getWeaponDamage,
  getWeaponGlowTier,
  rollWeaponBonuses,
  UPGRADE_RATES,
} from '../upgrade';

describe('upgrade and efsun system', () => {
  it('defines exact +1..+9 success rates', () => {
    expect(UPGRADE_RATES[1]).toBe(0.9);
    expect(UPGRADE_RATES[2]).toBe(0.85);
    expect(UPGRADE_RATES[3]).toBe(0.8);
    expect(UPGRADE_RATES[4]).toBe(0.65);
    expect(UPGRADE_RATES[5]).toBe(0.55);
    expect(UPGRADE_RATES[6]).toBe(0.5);
    expect(UPGRADE_RATES[7]).toBe(0.4);
    expect(UPGRADE_RATES[8]).toBe(0.3);
    expect(UPGRADE_RATES[9]).toBe(0.2);
  });

  it('assigns exact glow thresholds for +7, +8, and +9', () => {
    expect(getWeaponGlowTier(0)).toBe('none');
    expect(getWeaponGlowTier(6)).toBe('none');
    expect(getWeaponGlowTier(7)).toBe('silver');
    expect(getWeaponGlowTier(8)).toBe('blue');
    expect(getWeaponGlowTier(9)).toBe('gold-crimson');
  });

  it('scales weapon damage significantly from +0 to +9', () => {
    const d0 = getWeaponDamage(42, 0);
    const d5 = getWeaponDamage(42, 5);
    const d9 = getWeaponDamage(42, 9);
    expect(d0).toBe(42);
    expect(d5).toBeGreaterThan(d0 * 2);
    expect(d9).toBeGreaterThan(d5 * 1.5);
  });

  it('breaks +4 and above on failure without Kutsama Kağıdı', () => {
    const weapon = createMoonlightYatagan(3); // attempting +4
    const res = attemptUpgrade(weapon, false, () => 0.99);
    expect(res.success).toBe(false);
    expect(res.broken).toBe(true);
  });

  it('never breaks +1..+3 on failure without scroll', () => {
    const weapon = createMoonlightYatagan(2); // attempting +3
    const res = attemptUpgrade(weapon, false, () => 0.99);
    expect(res.success).toBe(false);
    expect(res.broken).toBe(false);
    expect(res.newPlusLevel).toBe(2);
  });

  it('protects item and drops by 1 level on failure with Kutsama Kağıdı', () => {
    const weapon = createMoonlightYatagan(7); // attempting +8
    const res = attemptUpgrade(weapon, true, () => 0.99);
    expect(res.success).toBe(false);
    expect(res.broken).toBe(false);
    expect(res.newPlusLevel).toBe(6);
    expect(res.usedBlessingScroll).toBe(true);
  });

  it('upgrades cleanly when roll is below rate', () => {
    const weapon = createMoonlightYatagan(8); // attempting +9 (20% rate)
    const res = attemptUpgrade(weapon, false, () => 0.1);
    expect(res.success).toBe(true);
    expect(res.broken).toBe(false);
    expect(res.newPlusLevel).toBe(9);
  });

  it('rolls all 4 Efsun bonuses within exact bounds', () => {
    for (let i = 0; i < 40; i++) {
      const b = rollWeaponBonuses();
      expect(b.avgDamage).toBeGreaterThanOrEqual(0.05);
      expect(b.avgDamage).toBeLessThanOrEqual(0.35);
      expect(b.critChance).toBeGreaterThanOrEqual(0.03);
      expect(b.critChance).toBeLessThanOrEqual(0.1);
      expect(b.maxHp).toBeGreaterThanOrEqual(300);
      expect(b.maxHp).toBeLessThanOrEqual(1500);
      expect(b.attackSpeed).toBeGreaterThanOrEqual(0.04);
      expect(b.attackSpeed).toBeLessThanOrEqual(0.12);
    }
  });
});
