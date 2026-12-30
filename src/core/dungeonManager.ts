import type { ClassId, DungeonSnapshot, DungeonVictoryReward } from '../types/game';
import { createMedusaRewardWeapon } from './classes';

export const DUNGEON_FLOOR_NAMES: Record<number, string> = {
  1: 'Sığ Su Kemeri',
  2: 'Yosunlu Sütunlar',
  3: 'Ağlayan Sütun',
  4: 'Yankı Odası',
  5: 'Beş Bizans Mührü',
  6: 'Kemerli Demir Ocağı',
  7: 'Çatlak Dehliz',
  8: 'Gorgon Geçidi',
  9: 'Ters Medusa Mahzeni',
};

export interface DungeonEvent {
  type:
    | 'floor_started'
    | 'spawn_mirage_metins'
    | 'spawn_fake_mirage_mobs'
    | 'spawn_seal_wave'
    | 'spawn_cistern_smith'
    | 'drop_chest'
    | 'drop_keystone'
    | 'drop_medusa_key'
    | 'drop_medusa_chest'
    | 'spawn_gorgon_wave'
    | 'failed'
    | 'victory';
  floor: number;
  message?: string;
  trueMirageIndex?: number;
  x?: number;
  z?: number;
}

/**
 * Pure 9-floor Yerebatan Sarnıcı state machine (unit-testable without Three.js).
 */
export class DungeonManager {
  public active = false;
  public floor = 1;
  public readonly maxFloors = 9;
  public timeRemaining: number | null = null;
  public transitionTimer = 0;
  public transitionBanner: string | null = null;
  public hintText: string | null = null;

  // Floor 1
  public floor1MetinBroken = false;
  // Floor 2
  public floor2Kills = 0;
  public readonly floor2Target = 18;
  // Floor 3
  public floor3MobKills = 0;
  public readonly floor3MobTarget = 12;
  public floor3OfficerDead = false;
  // Floor 4
  public floor4EchoBroken = false;
  public floor4TrueMirageIndex = 0;
  public floor4MiragesSpawned = false;
  // Floor 5
  public floor5WaveTimer = 30;
  public sealsOpened = 0;
  public readonly totalSeals = 5;
  public copperKeystones = 0;
  public floor5WaveAlive = 0;
  // Floor 6
  public floor6MobsKilled = 0;
  public readonly floor6MobTarget = 8;
  public floor6CaptainDead = false;
  public cisternSmithSpawned = false;
  public cisternSmithUsed = false;
  // Floor 7
  public chestsOpened = 0;
  public hasTrueMap = false;
  // Floor 8
  public medusaKills = 0;
  public hasMedusaKey = false;
  public floor8WaveAlive = 0;
  // Floor 9
  public medusaBossDefeated = false;
  public victory = false;
  public victoryReward: DungeonVictoryReward | null = null;
  public failed = false;

  public enter(): DungeonEvent[] {
    this.active = true;
    this.failed = false;
    this.victory = false;
    this.victoryReward = null;
    this.floor = 1;
    this.copperKeystones = 0;
    this.hasMedusaKey = false;
    return this.startFloor(1, false);
  }

  public exit(): void {
    this.active = false;
    this.transitionTimer = 0;
    this.transitionBanner = null;
    this.timeRemaining = null;
    this.failed = false;
    this.victory = false;
  }

  public startFloor(floor: number, withFade = true): DungeonEvent[] {
    this.floor = Math.max(1, Math.min(this.maxFloors, floor));
    this.hintText = null;
    this.timeRemaining = null;
    if (withFade) {
      this.transitionTimer = 2.0;
      this.transitionBanner = `Kat ${this.floor} / 9 — ${DUNGEON_FLOOR_NAMES[this.floor]}`;
    } else {
      this.transitionTimer = 0;
      this.transitionBanner = null;
    }

    switch (this.floor) {
      case 1:
        this.floor1MetinBroken = false;
        break;
      case 2:
        this.floor2Kills = 0;
        break;
      case 3:
        this.floor3MobKills = 0;
        this.floor3OfficerDead = false;
        break;
      case 4:
        this.timeRemaining = 360; // 6 minutes
        this.floor4EchoBroken = false;
        this.floor4MiragesSpawned = false;
        this.floor4TrueMirageIndex = 0;
        break;
      case 5:
        this.timeRemaining = 720; // 12 minutes
        this.sealsOpened = 0;
        this.copperKeystones = 0;
        this.floor5WaveTimer = 30;
        this.floor5WaveAlive = 0;
        break;
      case 6:
        this.floor6MobsKilled = 0;
        this.floor6CaptainDead = false;
        this.cisternSmithSpawned = false;
        this.cisternSmithUsed = false;
        break;
      case 7:
        this.chestsOpened = 0;
        this.hasTrueMap = false;
        break;
      case 8:
        this.medusaKills = 0;
        this.hasMedusaKey = false;
        this.floor8WaveAlive = 0;
        break;
      case 9:
        this.medusaBossDefeated = false;
        break;
      default:
        break;
    }

    return [
      {
        type: 'floor_started',
        floor: this.floor,
        message: `Kat ${this.floor}: ${DUNGEON_FLOOR_NAMES[this.floor]}`,
      },
    ];
  }

  public advanceFloor(): DungeonEvent[] {
    if (!this.active || this.floor >= this.maxFloors) return [];
    return this.startFloor(this.floor + 1, true);
  }

  /** Dev-only F9 helper */
  public skipToNextFloor(): DungeonEvent[] {
    if (!this.active) return [];
    if (this.floor < this.maxFloors) {
      return this.startFloor(this.floor + 1, true);
    }
    return [];
  }

  public tick(dt: number): DungeonEvent[] {
    if (!this.active) return [];
    const events: DungeonEvent[] = [];

    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
      if (this.transitionTimer === 0) {
        this.transitionBanner = null;
      }
    }

    if (this.failed || this.victory) return events;

    // Floors 4 & 5 countdown timer
    if (this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.failed = true;
        events.push({
          type: 'failed',
          floor: this.floor,
          message: `Süre doldu! Kat ${this.floor} başarısız oldu.`,
        });
        return events;
      }
    }

    // Floor 5 wave timer every 30s
    if (this.floor === 5 && this.sealsOpened < this.totalSeals) {
      this.floor5WaveTimer -= dt;
      if (this.floor5WaveTimer <= 0) {
        this.floor5WaveTimer = 30;
        events.push({
          type: 'spawn_seal_wave',
          floor: 5,
          message: 'Yeni muhafız dalgası su yüzeyinden yükseldi!',
        });
      }
    }

    return events;
  }

  public onMetinDestroyed(
    variant: 'normal' | 'threshold' | 'echo' | 'mirage_true' | 'mirage_fake' | 'depth',
    x: number,
    z: number,
    rng: () => number = Math.random,
  ): DungeonEvent[] {
    if (!this.active || this.failed || this.victory) return [];
    const events: DungeonEvent[] = [];

    if (this.floor === 1 && variant === 'threshold') {
      this.floor1MetinBroken = true;
      events.push(...this.advanceFloor());
    } else if (this.floor === 4 && variant === 'echo' && !this.floor4MiragesSpawned) {
      this.floor4EchoBroken = true;
      this.floor4MiragesSpawned = true;
      this.floor4TrueMirageIndex = Math.floor(rng() * 6);
      this.hintText = 'İpucu: Gerçek Serap Metini dibinde hafif turkuaz parıltı taşır!';
      events.push({
        type: 'spawn_mirage_metins',
        floor: 4,
        trueMirageIndex: this.floor4TrueMirageIndex,
        message: '6 Serap Metini belirdi! Turkuaz parıltılı gerçeği bul ve kır!',
      });
    } else if (this.floor === 4 && variant === 'mirage_fake') {
      events.push({
        type: 'spawn_fake_mirage_mobs',
        floor: 4,
        x,
        z,
        message: 'Sahte Serap Metini! 3 muhafız daha belirdi!',
      });
    } else if (this.floor === 4 && variant === 'mirage_true') {
      this.hintText = null;
      events.push(...this.advanceFloor());
    } else if (this.floor === 7 && variant === 'depth') {
      events.push({
        type: 'drop_chest',
        floor: 7,
        x,
        z,
        message: 'Eski Sarnıç Sandığı düştü!',
      });
    }

    return events;
  }

  public onMobKilled(
    mobType: string,
    isFromFloorWave: boolean,
    x: number,
    z: number,
    rng: () => number = Math.random,
  ): DungeonEvent[] {
    if (!this.active || this.failed || this.victory) return [];
    const events: DungeonEvent[] = [];

    if (this.floor === 2) {
      this.floor2Kills += 1;
      if (this.floor2Kills >= this.floor2Target) {
        events.push(...this.advanceFloor());
      }
    } else if (this.floor === 3) {
      if (mobType === 'cistern_officer') {
        this.floor3OfficerDead = true;
      } else {
        this.floor3MobKills += 1;
      }
      if (this.floor3OfficerDead && this.floor3MobKills >= this.floor3MobTarget) {
        events.push(...this.advanceFloor());
      }
    } else if (this.floor === 5 && isFromFloorWave) {
      this.floor5WaveAlive = Math.max(0, this.floor5WaveAlive - 1);
      if (this.floor5WaveAlive === 0) {
        this.copperKeystones += 1;
        events.push({
          type: 'drop_keystone',
          floor: 5,
          x,
          z,
          message: 'Bakır Kilit Taşı düştü! Antik Su Mührüne yaklaş ve E bas.',
        });
        if (this.sealsOpened < this.totalSeals) {
          this.floor5WaveTimer = Math.min(this.floor5WaveTimer, 4);
        }
      }
    } else if (this.floor === 6) {
      if (mobType === 'dark_captain') {
        this.floor6CaptainDead = true;
      } else {
        this.floor6MobsKilled += 1;
      }
      if (
        this.floor6CaptainDead &&
        this.floor6MobsKilled >= this.floor6MobTarget &&
        !this.cisternSmithSpawned
      ) {
        this.cisternSmithSpawned = true;
        events.push({
          type: 'spawn_cistern_smith',
          floor: 6,
          message: 'Sarnıç Usta Demircisi belirdi! 1 ücretsiz (+%10 şans) yükseltme hakkın var.',
        });
      }
    } else if (this.floor === 8) {
      this.medusaKills += 1;
      this.floor8WaveAlive = Math.max(0, this.floor8WaveAlive - 1);
      // Hard pity at 22nd kill
      if (!this.hasMedusaKey && (this.medusaKills >= 22 || rng() < 0.09)) {
        this.hasMedusaKey = true;
        events.push({
          type: 'drop_medusa_key',
          floor: 8,
          x,
          z,
          message: 'Medusa Anahtarı düştü! Kuzeydeki Gorgon Sütununa E ile tak.',
        });
      } else if (this.floor8WaveAlive <= 2 && !this.hasMedusaKey) {
        events.push({
          type: 'spawn_gorgon_wave',
          floor: 8,
          message: 'Yeni Taşlaşmış Muhafız dalgası yaklaşıyor!',
        });
      }
    } else if (this.floor === 9 && mobType === 'inverted_medusa') {
      this.medusaBossDefeated = true;
      events.push({
        type: 'drop_medusa_chest',
        floor: 9,
        x,
        z,
        message: 'Ters Medusa yenildi! Medusa Sandığı açılmayı bekliyor!',
      });
    }

    return events;
  }

  public tryOpenSeal(): DungeonEvent[] {
    if (!this.active || this.floor !== 5 || this.sealsOpened >= this.totalSeals) return [];
    if (this.copperKeystones <= 0) return [];
    this.copperKeystones -= 1;
    this.sealsOpened += 1;
    if (this.sealsOpened >= this.totalSeals) {
      return this.advanceFloor();
    }
    return [];
  }

  public markCisternSmithUsed(): void {
    this.cisternSmithUsed = true;
  }

  public descendFromFloor6(): DungeonEvent[] {
    if (!this.active || this.floor !== 6 || !this.cisternSmithSpawned) return [];
    return this.advanceFloor();
  }

  /**
   * Floor 7 chest opening: 35% chance for Gerçek Ters Su Haritası, hard pity on 4th chest.
   */
  public openOldChest(rng: () => number = Math.random): { foundMap: boolean; events: DungeonEvent[] } {
    if (!this.active || this.floor !== 7 || this.hasTrueMap) {
      return { foundMap: false, events: [] };
    }
    this.chestsOpened += 1;
    const isPity = this.chestsOpened >= 4;
    const foundMap = isPity || rng() < 0.35;
    if (foundMap) {
      this.hasTrueMap = true;
      return { foundMap: true, events: this.advanceFloor() };
    }
    return { foundMap: false, events: [] };
  }

  public tryInsertMedusaKey(): DungeonEvent[] {
    if (!this.active || this.floor !== 8 || !this.hasMedusaKey) return [];
    return this.advanceFloor();
  }

  public openMedusaChest(classId: ClassId): DungeonVictoryReward {
    const wpn = createMedusaRewardWeapon(classId);
    const reward: DungeonVictoryReward = {
      weaponName: wpn.name,
      weaponPlus: wpn.plusLevel,
      blessingCount: 2,
      efsunCount: 3,
      yang: 50000,
    };
    this.victory = true;
    this.victoryReward = reward;
    return reward;
  }

  public getObjectiveText(): string {
    switch (this.floor) {
      case 1:
        return 'Eşik Fay Metini kır (0/1)';
      case 2:
        return `Boğulmuş Asker temizle: ${this.floor2Kills}/${this.floor2Target}`;
      case 3:
        return `Mob: ${this.floor3MobKills}/${this.floor3MobTarget} · Sarnıç Subayı: ${this.floor3OfficerDead ? 'Yenildi' : 'Canlı'}`;
      case 4:
        return this.floor4MiragesSpawned
          ? 'Gerçek Serap Metinini (turkuaz parıltılı) kır!'
          : 'Yankı Metinini kır (0/1)';
      case 5:
        return `Mühürler: ${this.sealsOpened}/${this.totalSeals} · Kilit Taşı: ${this.copperKeystones}`;
      case 6:
        return this.cisternSmithSpawned
          ? `Usta Demirci hazır (${this.cisternSmithUsed ? 'Kullanıldı' : 'Ücretsiz +%10'}) → Kat 7'ye in`
          : `Mob: ${this.floor6MobsKilled}/${this.floor6MobTarget} · Karanlık Kaptan: ${this.floor6CaptainDead ? 'Yenildi' : 'Canlı'}`;
      case 7:
        return `Eski Sarnıç Sandığı: ${this.chestsOpened}/4 (Pity garantili)`;
      case 8:
        return this.hasMedusaKey
          ? 'Medusa Anahtarı alındı! Kuzey Gorgon Sütununa (E) tak!'
          : `Taşlaşmış Muhafız: ${this.medusaKills}/22 (Anahtar garantisi)`;
      case 9:
        return this.medusaBossDefeated
          ? 'Medusa Sandığını aç (Z / tıkla)!'
          : 'Final Boss: Ters Medusa’yı yen!';
      default:
        return '';
    }
  }

  public toSnapshot(): DungeonSnapshot {
    return {
      active: this.active,
      floor: this.floor,
      maxFloors: this.maxFloors,
      floorName: DUNGEON_FLOOR_NAMES[this.floor] ?? '',
      objectiveText: this.getObjectiveText(),
      hintText: this.hintText,
      timeRemaining: this.timeRemaining,
      transitionTimer: this.transitionTimer,
      transitionBanner: this.transitionBanner,
      sealsOpened: this.sealsOpened,
      totalSeals: this.totalSeals,
      copperKeystones: this.copperKeystones,
      chestsOpened: this.chestsOpened,
      hasTrueMap: this.hasTrueMap,
      medusaKills: this.medusaKills,
      hasMedusaKey: this.hasMedusaKey,
      cisternSmithSpawned: this.cisternSmithSpawned,
      cisternSmithUsed: this.cisternSmithUsed,
      failed: this.failed,
      victory: this.victory,
      victoryReward: this.victoryReward,
    };
  }
}
