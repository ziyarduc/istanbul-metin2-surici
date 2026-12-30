import { describe, expect, it } from 'vitest';
import {
  attemptDeliverSample,
  BIOLOGIST_STAGES,
  getBiologistPermanentBonuses,
} from '../biologist';
import { openOyster } from '../fishing';
import {
  deserializeSaveData,
  SAVE_VERSION,
  serializeSaveData,
} from '../saveManager';
import {
  attemptReadSkillBook,
  attemptReadSoulStone,
  formatSkillLevel,
  getAlignmentInfo,
  getSkillMultiplier,
} from '../skillProgression';
import {
  attemptInsertStone,
  cleanBrokenSockets,
  createEmptySockets,
  createSpiritStone,
  getSocketBonuses,
} from '../sockets';
import {
  attemptUpgrade,
  createMoonlightYatagan,
  createStarterArmor,
  getRequiredPearlForTarget,
} from '../upgrade';
import type { PlayerState } from '../../types/game';

describe('Phase 4 — Skill Progression & Alignment', () => {
  it('scales skill multipliers across 1->17->M1->M10->G1->G10->P', () => {
    expect(formatSkillLevel(1)).toBe('Lv.1');
    expect(getSkillMultiplier(1)).toBe(1.0);

    expect(formatSkillLevel(17)).toBe('Lv.17');
    expect(getSkillMultiplier(17)).toBeCloseTo(1.4, 4);

    expect(formatSkillLevel(18)).toBe('M1');
    expect(getSkillMultiplier(18)).toBe(1.45);

    expect(formatSkillLevel(27)).toBe('M10');
    expect(getSkillMultiplier(27)).toBeCloseTo(1.855, 4);

    expect(formatSkillLevel(28)).toBe('G1');
    expect(getSkillMultiplier(28)).toBe(1.95);

    expect(formatSkillLevel(37)).toBe('G10');
    expect(getSkillMultiplier(37)).toBeCloseTo(2.445, 4);

    expect(formatSkillLevel(38)).toBe('P');
    expect(getSkillMultiplier(38)).toBe(2.65);
  });

  it('reads Skill Books (45% default, 100% with Hermit Advice)', () => {
    const ok = attemptReadSkillBook(18, false, () => 0.44);
    expect(ok.success).toBe(true);
    expect(ok.newLevel).toBe(19);
    expect(ok.consumed).toBe(true);

    const fail = attemptReadSkillBook(18, false, () => 0.45);
    expect(fail.success).toBe(false);
    expect(fail.newLevel).toBe(18);
    expect(fail.consumed).toBe(true);
    expect(fail.message).toContain('yeterince odaklanamadı');

    const guaranteed = attemptReadSkillBook(22, true, () => 0.99);
    expect(guaranteed.success).toBe(true);
    expect(guaranteed.newLevel).toBe(23);
  });

  it('reads Soul Stones (40% success, -1000 alignment)', () => {
    const ok = attemptReadSoulStone(37, 2000, () => 0.39);
    expect(ok.success).toBe(true);
    expect(ok.newLevel).toBe(38);
    expect(ok.alignmentDelta).toBe(-1000);

    const fail = attemptReadSoulStone(30, 2000, () => 0.41);
    expect(fail.success).toBe(false);
    expect(fail.newLevel).toBe(30);
    expect(fail.alignmentDelta).toBe(-1000);
  });

  it('resolves all 9 Metin2 alignment ranks accurately', () => {
    expect(getAlignmentInfo(15000)).toMatchObject({ rank: 'Kahraman', itemDropBonus: 0.1 });
    expect(getAlignmentInfo(8000).rank).toBe('Soylu');
    expect(getAlignmentInfo(4000).rank).toBe('İyi');
    expect(getAlignmentInfo(1000).rank).toBe('Arkadaşça');
    expect(getAlignmentInfo(0).rank).toBe('Tarafsız');
    expect(getAlignmentInfo(-1).rank).toBe('Agresif');
    expect(getAlignmentInfo(-4000).rank).toBe('Hileli');
    expect(getAlignmentInfo(-8000).rank).toBe('Kötü Niyetli');
    expect(getAlignmentInfo(-12000).rank).toBe('Zalim');
  });
});

describe('Phase 4 — Spirit Stone Sockets', () => {
  it('inserts stones (55%), breaks sockets on fail, and cleans broken slots', () => {
    const stone = createSpiritStone('deathblow', 4); // +12% crit
    const okRes = attemptInsertStone(createEmptySockets(), stone, () => 0.54);
    expect(okRes.success).toBe(true);
    expect(okRes.sockets[0]).toMatchObject({ status: 'stone', stoneType: 'deathblow', tier: 4 });

    const failRes = attemptInsertStone(okRes.sockets, createSpiritStone('monster', 2), () => 0.56);
    expect(failRes.success).toBe(false);
    expect(failRes.sockets[1].status).toBe('broken');

    const cleaned = cleanBrokenSockets(failRes.sockets);
    expect(cleaned.cleanedCount).toBe(1);
    expect(cleaned.sockets[0].status).toBe('stone');
    expect(cleaned.sockets[1].status).toBe('empty');
    expect(cleaned.sockets[2].status).toBe('empty');

    const weapon = createMoonlightYatagan(0);
    weapon.sockets = cleaned.sockets;
    const armor = createStarterArmor();
    armor.sockets = attemptInsertStone(createEmptySockets(), createSpiritStone('defense', 4), () => 0.1).sockets;

    const bon = getSocketBonuses(weapon, armor);
    expect(bon.critChance).toBeCloseTo(0.12, 4);
    expect(bon.def).toBe(40);
  });
});

describe('Phase 4 — Biologist (Archaeologist), Fishing Pearls & Blacksmith Boost', () => {
  it('grants cumulative permanent bonuses and handles 70% / 100% elixir delivery', () => {
    expect(BIOLOGIST_STAGES.length).toBe(4);
    const full = getBiologistPermanentBonuses(4);
    expect(full).toEqual({
      moveSpeedBonus: 0.1,
      attackSpeedBonus: 0.08,
      defBonus: 60,
      atkBonus: 50,
      magBonus: 50,
    });

    const fail = attemptDeliverSample(0, 0, false, () => 0.72);
    expect(fail.accepted).toBe(false);
    expect(fail.newDelivered).toBe(0);

    const guaranteed = attemptDeliverSample(0, 4, true, () => 0.99);
    expect(guaranteed.accepted).toBe(true);
    expect(guaranteed.stageCompleted).toBe(true);
    expect(guaranteed.newStage).toBe(1);
  });

  it('opens oysters with 50/25/15/10% pearl odds', () => {
    expect(openOyster(() => 0.1).outcome).toBe('empty');
    expect(openOyster(() => 0.55).outcome).toBe('white_pearl');
    expect(openOyster(() => 0.8).outcome).toBe('blue_pearl');
    expect(openOyster(() => 0.95).outcome).toBe('red_pearl');
  });

  it('applies +15% pearl boost on +7/+8/+9 upgrades', () => {
    expect(getRequiredPearlForTarget(7)).toBe('white_pearl');
    expect(getRequiredPearlForTarget(8)).toBe('blue_pearl');
    expect(getRequiredPearlForTarget(9)).toBe('red_pearl');
    expect(getRequiredPearlForTarget(6)).toBeNull();

    const w = createMoonlightYatagan(8); // target +9: base 20%
    const failNoPearl = attemptUpgrade(w, true, () => 0.3, { pearlBoost: false });
    expect(failNoPearl.success).toBe(false);

    const okWithPearl = attemptUpgrade(w, true, () => 0.3, { pearlBoost: true }); // 20% + 15% = 35%
    expect(okWithPearl.success).toBe(true);
    expect(okWithPearl.newPlusLevel).toBe(9);
  });
});

describe('Phase 4 — Save Manager v4 Roundtrip', () => {
  it('serializes and deserializes all Phase 4 progression fields', () => {
    const weapon = createMoonlightYatagan(7);
    weapon.sockets = attemptInsertStone(createEmptySockets(), createSpiritStone('monster', 3), () => 0.1).sockets;

    const player: PlayerState = {
      classId: 'kabadayi',
      level: 12,
      xp: 340,
      xpToNext: 1000,
      hp: 1500,
      maxHp: 1800,
      sp: 300,
      maxSp: 400,
      baseAtk: 85,
      baseMag: 40,
      baseDef: 55,
      baseCritChance: 0.12,
      baseAttackSpeed: 1.0,
      yang: 42500,
      equippedWeapon: weapon,
      equippedArmor: createStarterArmor(),
      inventory: [null, null, null],
      bosphorusWindRemaining: 0,
      activeEffects: [],
      stealthCritReady: false,
      copperKeystones: 0,
      hasMedusaKey: false,
      skillPoints: 3,
      skillLevels: { bosphorus_wind: 18, bazaar_whirl: 28 },
      alignment: 12500,
      horse: { unlocked: true, level: 5, stamina: 100, mounted: true },
      biologistStage: 2,
      biologistDelivered: 4,
      hermitAdviceActive: true,
      archaeologistElixirActive: false,
      moveSpeedBuffRemaining: 120,
      aspdFishBuffRemaining: 90,
      position: { x: 10, z: 20 },
      rotationY: 0,
      isDead: false,
      respawnTimer: 0,
    };

    const raw = serializeSaveData(player, 42, 7, 'medium');
    const restored = deserializeSaveData(raw);
    expect(restored).not.toBeNull();
    expect(restored!.version).toBe(SAVE_VERSION);
    expect(restored!.kills).toBe(42);
    expect(restored!.metinsDestroyed).toBe(7);
    expect(restored!.graphicsQuality).toBe('medium');
    expect(restored!.player.skillLevels).toEqual({ bosphorus_wind: 18, bazaar_whirl: 28 });
    expect(restored!.player.alignment).toBe(12500);
    expect(restored!.player.horse).toEqual({ unlocked: true, level: 5, stamina: 100, mounted: true });
    expect(restored!.player.biologistStage).toBe(2);
    expect(restored!.player.biologistDelivered).toBe(4);
    expect(restored!.player.hermitAdviceActive).toBe(true);
    expect(restored!.player.equippedWeapon.sockets?.[0]).toMatchObject({
      status: 'stone',
      stoneType: 'monster',
      tier: 3,
    });
  });
});
