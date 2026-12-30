import { describe, expect, it } from 'vitest';
import { CLASS_DEFINITIONS, CLASS_ORDER, createClassStarterWeapon } from '../classes';
import {
  applyDamageReduction,
  calculateSkillDamage,
  computeLifesteal,
  computeReflectDamage,
  isBackstabAngle,
} from '../combat';
import {
  applyStatusEffect,
  getMobSpeedMultiplier,
  getPlayerEffectModifiers,
  tickStatusEffects,
} from '../statusEffects';

describe('Phase 2: 4 classes & unified skill formula', () => {
  it('defines all 4 playable classes with 4 skills each and matching starter weapons', () => {
    expect(CLASS_ORDER).toEqual(['kabadayi', 'golge_kurye', 'sarnic_buyulusu', 'muneccim']);
    for (const cid of CLASS_ORDER) {
      const def = CLASS_DEFINITIONS[cid];
      expect(def.skills).toHaveLength(4);
      const wpn = createClassStarterWeapon(cid, 0);
      expect(wpn.classId).toBe(cid);
      expect(wpn.weaponStyle).toBe(def.weaponStyle);
    }
  });

  it('computes unified skill damage formula with armorPen and skillBonus', () => {
    // primaryPower=100, skillMult=2.3, skillBonus=0.1, targetDef=40, armorPen=0.5, crit=false
    // (100 * 2.3 * 1.1 - 40 * 0.5 * 0.45) = 253 - 9 = 244
    const dmg = calculateSkillDamage({
      primaryPower: 100,
      skillMult: 2.3,
      skillBonus: 0.1,
      targetDef: 40,
      armorPen: 0.5,
      isCrit: false,
    });
    expect(dmg).toBe(244);

    // Lower bound >= 1
    expect(
      calculateSkillDamage({
        primaryPower: 1,
        skillMult: 1,
        skillBonus: 0,
        targetDef: 999,
        armorPen: 0,
        isCrit: false,
      }),
    ).toBe(1);
  });

  it('detects ±75° backstab angle behind target for Gölge Kurye Suikast', () => {
    const target = { x: 0, z: 0 };
    // Target faces +Z (rotY=0), so back is -Z
    expect(isBackstabAngle({ x: 0, z: -1.5 }, target, 0, 75)).toBe(true);
    expect(isBackstabAngle({ x: 0, z: 1.5 }, target, 0, 75)).toBe(false);
    expect(isBackstabAngle({ x: 1.0, z: -1.2 }, target, 0, 75)).toBe(true);
  });

  it('computes lifesteal, damage reflect, and Nazar Kalkanı damage reduction', () => {
    expect(computeLifesteal(200, 0.12)).toBe(24);
    expect(computeReflectDamage(100, 0.15)).toBe(15);
    expect(applyDamageReduction(100, 0.28)).toBe(72);
  });
});

describe('Phase 2: status effects engine', () => {
  it('ticks poison DoT ignoring defense (4% normal mob vs 1.5% boss/Metin)', () => {
    const normalEffects = applyStatusEffect([], {
      type: 'poison',
      name: 'Zehir',
      icon: '☠️',
      kind: 'debuff',
      remaining: 10,
      duration: 10,
      tickInterval: 2.0,
      isBossOrMetin: false,
    });
    const rNormal = tickStatusEffects(normalEffects, 2.01, 1000);
    expect(rNormal.ticks).toHaveLength(1);
    expect(rNormal.ticks[0].damage).toBe(40);
    expect(rNormal.ticks[0].ignoresDef).toBe(true);

    const bossEffects = applyStatusEffect([], {
      type: 'poison',
      name: 'Zehir',
      icon: '☠️',
      kind: 'debuff',
      remaining: 10,
      duration: 10,
      tickInterval: 2.0,
      isBossOrMetin: true,
    });
    const rBoss = tickStatusEffects(bossEffects, 2.01, 1000);
    expect(rBoss.ticks[0].damage).toBe(15);
  });

  it('ticks burn DoT at 0.35 * MAG per second', () => {
    const burnEff = applyStatusEffect([], {
      type: 'burn',
      name: 'Yanma',
      icon: '🔥',
      kind: 'debuff',
      remaining: 6,
      duration: 6,
      tickInterval: 1.0,
      value: 100,
    });
    const res = tickStatusEffects(burnEff, 1.01, 500);
    expect(res.ticks).toHaveLength(1);
    expect(res.ticks[0].damage).toBe(35);
  });

  it('aggregates Sarnıç Alevi, Sur Kalkanı, Nazar Kalkanı, Bereket, and slow/stun modifiers', () => {
    let eff = applyStatusEffect([], {
      type: 'cistern_flame',
      name: 'Sarnıç Alevi',
      icon: '🔥',
      kind: 'buff',
      remaining: 35,
      duration: 35,
    });
    eff = applyStatusEffect(eff, {
      type: 'wall_shield',
      name: 'Sur Kalkanı',
      icon: '🛡️',
      kind: 'buff',
      remaining: 35,
      duration: 35,
    });
    eff = applyStatusEffect(eff, {
      type: 'nazar_shield',
      name: 'Nazar Kalkanı',
      icon: '🧿',
      kind: 'buff',
      remaining: 45,
      duration: 45,
    });
    eff = applyStatusEffect(eff, {
      type: 'blessing_buff',
      name: 'Bereket',
      icon: '✨',
      kind: 'buff',
      remaining: 45,
      duration: 45,
    });

    const mods = getPlayerEffectModifiers(eff, 100);
    expect(mods.atkFlatBonus).toBe(40);
    expect(mods.lifestealPct).toBeCloseTo(0.12);
    expect(mods.defPctBonus).toBeCloseTo(0.35);
    expect(mods.reflectPct).toBeCloseTo(0.15);
    expect(mods.damageReductionPct).toBeCloseTo(0.28);
    expect(mods.critBonus).toBeCloseTo(0.22);
    expect(mods.aspdBonus).toBeCloseTo(0.12);

    const slowed = applyStatusEffect([], {
      type: 'slow',
      name: 'Yavaş',
      icon: '❄️',
      kind: 'debuff',
      remaining: 4,
      duration: 4,
      value: 0.25,
    });
    expect(getMobSpeedMultiplier(slowed)).toBeCloseTo(0.75);
    const stunned = applyStatusEffect(slowed, {
      type: 'stun',
      name: 'Sersem',
      icon: '⚡',
      kind: 'debuff',
      remaining: 1.5,
      duration: 1.5,
    });
    expect(getMobSpeedMultiplier(stunned)).toBe(0);
  });
});
