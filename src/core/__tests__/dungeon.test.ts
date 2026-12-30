import { describe, expect, it } from 'vitest';
import { createMedusaBossState, updateMedusaBossAI } from '../../entities/bossAI';
import type { MobState } from '../../types/game';
import { DungeonManager } from '../dungeonManager';
import { attemptUpgrade, createMoonlightYatagan } from '../upgrade';

describe('Phase 2: Yerebatan Sarnıcı 9-Floor DungeonManager', () => {
  it('progresses cleanly through Floor 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9', () => {
    const dm = new DungeonManager();
    dm.enter();
    expect(dm.floor).toBe(1);

    // Floor 1: Eşik Fay Metini
    dm.onMetinDestroyed('threshold', 0, 0);
    expect(dm.floor).toBe(2);

    // Floor 2: 18 Boğulmuş Asker
    for (let i = 0; i < 18; i++) dm.onMobKilled('drowned_soldier', true, 0, 0);
    expect(dm.floor).toBe(3);

    // Floor 3: 12 mobs + Sarnıç Subayı
    for (let i = 0; i < 12; i++) dm.onMobKilled('drowned_soldier', true, 0, 0);
    expect(dm.floor).toBe(3);
    dm.onMobKilled('cistern_officer', true, 0, 0);
    expect(dm.floor).toBe(4);
    expect(dm.timeRemaining).toBe(360);

    // Floor 4: Echo Metin -> 6 Mirage Metins -> fake spawns 3 mobs, true opens Floor 5
    const mirageEvs = dm.onMetinDestroyed('echo', 0, 0, () => 0.5);
    expect(mirageEvs[0].type).toBe('spawn_mirage_metins');
    expect(dm.hintText).toContain('turkuaz');
    const fakeEvs = dm.onMetinDestroyed('mirage_fake', 1, 1);
    expect(fakeEvs[0].type).toBe('spawn_fake_mirage_mobs');
    expect(dm.floor).toBe(4);
    dm.onMetinDestroyed('mirage_true', 2, 2);
    expect(dm.floor).toBe(5);
    expect(dm.timeRemaining).toBe(720);

    // Floor 5: 5 Antik Su Mührü using Bakır Kilit Taşı
    for (let s = 0; s < 5; s++) {
      dm.floor5WaveAlive = 1;
      dm.onMobKilled('drowned_soldier', true, 0, 0);
      expect(dm.copperKeystones).toBe(1);
      dm.tryOpenSeal();
    }
    expect(dm.floor).toBe(6);

    // Floor 6: 8 mobs + Karanlık Kaptan -> spawns Sarnıç Usta Demircisi
    for (let i = 0; i < 8; i++) dm.onMobKilled('drowned_soldier', true, 0, 0);
    const smithEvs = dm.onMobKilled('dark_captain', true, 0, 0);
    expect(smithEvs.some((e) => e.type === 'spawn_cistern_smith')).toBe(true);
    expect(dm.cisternSmithSpawned).toBe(true);
    dm.descendFromFloor6();
    expect(dm.floor).toBe(7);

    // Floor 7: Pity guarantee on 4th chest
    expect(dm.openOldChest(() => 0.99).foundMap).toBe(false);
    expect(dm.openOldChest(() => 0.99).foundMap).toBe(false);
    expect(dm.openOldChest(() => 0.99).foundMap).toBe(false);
    const fourth = dm.openOldChest(() => 0.99); // hard pity!
    expect(fourth.foundMap).toBe(true);
    expect(dm.floor).toBe(8);

    // Floor 8: Pity guarantee on 22nd Taşlaşmış Muhafız kill
    for (let i = 0; i < 21; i++) {
      dm.floor8WaveAlive = 4;
      dm.onMobKilled('petrified_guard', true, 0, 0, () => 0.99);
    }
    expect(dm.hasMedusaKey).toBe(false);
    dm.floor8WaveAlive = 4;
    dm.onMobKilled('petrified_guard', true, 0, 0, () => 0.99); // 22nd -> pity!
    expect(dm.hasMedusaKey).toBe(true);
    dm.tryInsertMedusaKey();
    expect(dm.floor).toBe(9);

    // Floor 9: Defeat Ters Medusa -> Medusa Sandığı -> Victory
    const chestEvs = dm.onMobKilled('inverted_medusa', true, 0, 0);
    expect(chestEvs.some((e) => e.type === 'drop_medusa_chest')).toBe(true);
    const reward = dm.openMedusaChest('golge_kurye');
    expect(dm.victory).toBe(true);
    expect(reward.yang).toBe(50000);
    expect(reward.blessingCount).toBe(2);
    expect(reward.efsunCount).toBe(3);
  });

  it('applies Floor 6 Sarnıç Usta Demircisi 0 Yang and +10% bonus rate rule', () => {
    const wpn = createMoonlightYatagan(6); // target +7 (base 40%, +10% = 50%)
    const res = attemptUpgrade(wpn, false, () => 0.45, { bonusRate: 0.1, freeCost: true });
    expect(res.cost).toBe(0);
    expect(res.rate).toBeCloseTo(0.5, 4);
    expect(res.success).toBe(true);
    expect(res.newPlusLevel).toBe(7);
  });

  it('triggers Medusa Taş Bakış telegraph and Sarnıç Girdabı at 65% and 30% HP', () => {
    const mob: MobState = {
      id: 'medusa_1',
      packId: 'boss',
      type: 'inverted_medusa',
      name: 'Ters Medusa',
      level: 22,
      hp: 6000,
      maxHp: 10000, // 60% -> triggers 65% vortex
      atk: 64,
      def: 30,
      speed: 2.9,
      radius: 2,
      x: 0,
      z: 0,
      homeX: 0,
      homeZ: 0,
      rotationY: 0,
      aggro: true,
      attackCooldown: 1.6,
      attackTimer: 1,
      stunTimer: 0,
      hitFlashTimer: 0,
      knockbackVx: 0,
      knockbackVz: 0,
      patrolTimer: 1,
      patrolAngle: 0,
      animPhase: 0,
      isFromMetinWave: true,
      isBoss: true,
      activeEffects: [],
    };
    const boss = createMedusaBossState(mob.id);
    boss.gazeCooldown = 0.05;

    const warn = updateMedusaBossAI(boss, mob, { x: 0, z: 6 }, 0.1);
    expect(warn.triggerVortex).toBe(true);
    expect(warn.startGazeWarning).toBe(true);
    expect(warn.telegraph.active).toBe(true);

    // Finish 1.6s charge while player stands inside 60° 12m cone
    const hit = updateMedusaBossAI(boss, mob, { x: 0, z: 6 }, 1.65);
    expect(hit.fireGazeImpact).toBe(true);
    expect(hit.gazeHitPlayer).toBe(true);

    // Drop to 25% -> triggers 30% vortex
    mob.hp = 2500;
    const v2 = updateMedusaBossAI(boss, mob, { x: 0, z: 20 }, 0.1);
    expect(v2.triggerVortex).toBe(true);
  });
});
