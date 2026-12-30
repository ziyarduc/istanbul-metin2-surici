import { describe, expect, it } from 'vitest';
import { calculateDamage, calculateSkillDamage, getPlayerTotalStats } from '../combat';
import { calculateFairPrice, evaluateAiBuyerDecision } from '../marketSystem';
import {
  acceptQuest,
  claimQuestReward,
  createInitialQuestState,
  recordQuestEvent,
  syncAvailableQuests,
} from '../questManager';
import {
  deserializeSaveData,
  SAVE_VERSION,
  serializeSaveData,
} from '../saveManager';
import {
  createSpecialLv30Weapon,
  rollLv30InnateStats,
} from '../specialWeapons';
import { createEmptySockets, createSpiritStone } from '../sockets';
import { createStarterArmor } from '../upgrade';
import type { PlayerState } from '../../types/game';

function makeFixturePlayer(): PlayerState {
  const wpn = createSpecialLv30Weapon('bosphorus_moon', 6, () => 0.5);
  wpn.innateAvgDmg = 40;
  wpn.innateSkillDmg = -12;
  return {
    classId: 'kabadayi',
    level: 30,
    xp: 0,
    xpToNext: 10000,
    hp: 3000,
    maxHp: 3000,
    sp: 500,
    maxSp: 500,
    baseAtk: 180,
    baseMag: 90,
    baseDef: 90,
    baseCritChance: 0.15,
    baseAttackSpeed: 1.0,
    yang: 25000,
    equippedWeapon: wpn,
    equippedArmor: createStarterArmor(),
    inventory: [null, null, null],
    bosphorusWindRemaining: 0,
    activeEffects: [],
    stealthCritReady: false,
    copperKeystones: 0,
    hasMedusaKey: false,
    position: { x: 0, z: 0 },
    rotationY: 0,
    isDead: false,
    respawnTimer: 0,
  };
}

describe('Phase 5 — Lv.30 Special Weapons & Inverse Gaussian Roll', () => {
  it('bounds innateAvgDmg (-30..60) and innateSkillDmg (-25..30) with negative correlation', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const avgs: number[] = [];
    const skills: number[] = [];
    for (let i = 0; i < 400; i++) {
      const r = rollLv30InnateStats(rng);
      expect(r.innateAvgDmg).toBeGreaterThanOrEqual(-30);
      expect(r.innateAvgDmg).toBeLessThanOrEqual(60);
      expect(r.innateSkillDmg).toBeGreaterThanOrEqual(-25);
      expect(r.innateSkillDmg).toBeLessThanOrEqual(30);
      avgs.push(r.innateAvgDmg);
      skills.push(r.innateSkillDmg);
    }

    const meanA = avgs.reduce((a, b) => a + b, 0) / avgs.length;
    const meanS = skills.reduce((a, b) => a + b, 0) / skills.length;
    const cov = avgs.reduce((acc, a, i) => acc + (a - meanA) * (skills[i] - meanS), 0);
    expect(cov).toBeLessThan(0); // Inversely correlated
  });

  it('applies Lv.30 innate stats directly into combat damage formulas', () => {
    const p = makeFixturePlayer();
    p.equippedWeapon.bonuses = { avgDamage: 0, critChance: 0, maxHp: 0, attackSpeed: 0, skillDamage: 0 };
    const stats = getPlayerTotalStats(p);
    expect(stats.avgDmgBonus).toBeCloseTo(0.4, 4);
    expect(stats.skillDmgBonus).toBeCloseTo(-0.12, 4);

    const basicHigh = calculateDamage({ atk: stats.atk, def: 20, avgDmgBonus: stats.avgDmgBonus, comboMult: 1, isCrit: false });
    const basicZero = calculateDamage({ atk: stats.atk, def: 20, avgDmgBonus: 0, comboMult: 1, isCrit: false });
    expect(basicHigh).toBeGreaterThan(basicZero);

    const skillNeg = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 2, skillBonus: stats.skillDmgBonus, targetDef: 20, isCrit: false });
    const skillZero = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 2, skillBonus: 0, targetDef: 20, isCrit: false });
    expect(skillNeg).toBeLessThan(skillZero);
  });
});

describe('Phase 5 — Grand Bazaar Fair Pricing & AI Buyers', () => {
  it('scales fair price by +level, Lv.30 innate stats, and socketed stones', () => {
    const base = createSpecialLv30Weapon('bosphorus_moon', 0, () => 0.5);
    base.innateAvgDmg = 5;
    base.innateSkillDmg = 0;
    base.sockets = createEmptySockets();

    const plus6 = createSpecialLv30Weapon('bosphorus_moon', 6, () => 0.5);
    plus6.innateAvgDmg = 35;
    plus6.innateSkillDmg = 0;
    plus6.sockets = [{ status: 'stone', stoneType: 'deathblow', tier: 4, value: 0.12 }, { status: 'empty' }, { status: 'empty' }];

    expect(calculateFairPrice(plus6)).toBeGreaterThan(calculateFairPrice(base) * 3);
  });

  it('buys fair/cheap listings and haggles overpriced listings (>1.45x)', () => {
    const buyDec = evaluateAiBuyerDecision(1000, 1000, () => 0.1);
    expect(buyDec.action).toBe('buy');

    const haggleDec = evaluateAiBuyerDecision(1600, 1000, () => 0.1);
    expect(haggleDec.action).toBe('too_expensive');
    expect(haggleDec.bubble).toBeTruthy();

    const stone = createSpiritStone('monster', 3);
    expect(calculateFairPrice(stone)).toBeGreaterThan(4000);
  });
});

describe('Phase 5 — Parchment Quest System & Save v4 -> v5 Migration', () => {
  it('progresses main quests, unlocks hunting quests, and claims rewards', () => {
    let qs = createInitialQuestState();
    expect(qs.entries.length).toBe(6);

    qs = acceptQuest(qs, 'main_1');
    for (let i = 0; i < 6; i++) qs = recordQuestEvent(qs, { type: 'kill_mob', mobType: 'wolf' }).state;
    const r = recordQuestEvent(qs, { type: 'kill_metin', variant: 'normal' });
    qs = r.state;
    expect(r.newlyReadyTitles).toContain('Suriçi’nin Çağrısı');

    const claimed = claimQuestReward(qs, 'main_1');
    expect(claimed.claimed?.reward.yang).toBe(2000);
    expect(claimed.state.entries.find((q) => q.id === 'main_1')?.status).toBe('completed');

    const synced = syncAvailableQuests(claimed.state, 10, true);
    expect(synced.unlockedHuntBrackets).toContain(5);
    expect(synced.unlockedHuntBrackets).toContain(10);
  });

  it('migrates legacy v4 saves to v5 safely without losing v4 progress', () => {
    const p = makeFixturePlayer();
    p.alignment = 12000;
    p.biologistStage = 3;
    p.horse = { unlocked: true, level: 5, stamina: 100, mounted: false };

    const legacyV4Json = JSON.stringify({
      version: 4,
      savedAt: '2026-12-28T00:00:00.000Z',
      player: p,
      kills: 88,
      metinsDestroyed: 12,
      graphicsQuality: 'medium',
    });

    const migrated = deserializeSaveData(legacyV4Json);
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(SAVE_VERSION);
    expect(migrated!.currentZone).toBe('surici');
    expect(migrated!.kills).toBe(88);
    expect(migrated!.player.alignment).toBe(12000);
    expect(migrated!.player.biologistStage).toBe(3);
    expect(migrated!.player.horse?.unlocked).toBe(true);
    expect(migrated!.player.quests?.entries.length).toBe(6);

    const v5Raw = serializeSaveData(migrated!.player, 99, 14, 'high', 'rumeli_vadisi');
    const restored = deserializeSaveData(v5Raw);
    expect(restored?.currentZone).toBe('rumeli_vadisi');
    expect(restored?.player.equippedWeapon.isSpecialLv30).toBe(true);
  });
});
