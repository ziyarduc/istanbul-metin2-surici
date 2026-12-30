import type { AlignmentInfo } from '../types/game';

/**
 * Classic Metin2 Skill Evolution Scale:
 * - Normal (1..17): 1.00 + (lvl - 1) * 0.025
 * - Master (18..27, M1..M10): 1.45 + (m - 1) * 0.045
 * - Grand Master (28..37, G1..G10): 1.95 + (g - 1) * 0.055
 * - Perfect (38, P): 2.65
 */
export const MAX_SKILL_LEVEL = 38;

export type SkillRankTier = 'normal' | 'master' | 'grand' | 'perfect';

export function getSkillRankTier(level: number): SkillRankTier {
  if (level >= 38) return 'perfect';
  if (level >= 28) return 'grand';
  if (level >= 18) return 'master';
  return 'normal';
}

export function formatSkillLevel(level: number): string {
  const lv = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(level)));
  if (lv >= 38) return 'P';
  if (lv >= 28) return `G${lv - 27}`;
  if (lv >= 18) return `M${lv - 17}`;
  return `Lv.${lv}`;
}

export function getSkillMultiplier(level: number): number {
  const lv = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(level)));
  if (lv >= 38) return 2.65;
  if (lv >= 28) {
    const g = lv - 27;
    return Number((1.95 + (g - 1) * 0.055).toFixed(4));
  }
  if (lv >= 18) {
    const m = lv - 17;
    return Number((1.45 + (m - 1) * 0.045).toFixed(4));
  }
  return Number((1.0 + (lv - 1) * 0.025).toFixed(4));
}

export function spendSkillPoint(currentLevel: number): {
  canSpend: boolean;
  newLevel: number;
  reachedMaster: boolean;
} {
  const lv = Math.max(1, Math.floor(currentLevel));
  if (lv >= 18) {
    return { canSpend: false, newLevel: lv, reachedMaster: false };
  }
  const next = lv + 1;
  return {
    canSpend: true,
    newLevel: next,
    reachedMaster: next === 18,
  };
}

export interface BookReadResult {
  success: boolean;
  newLevel: number;
  consumed: boolean;
  message: string;
}

/**
 * Beceri Kitabı (BK): advances M1..M10 (18..27) toward G1 (28).
 * Success rate: 45% (100% if Münzevi Tavsiyesi is active).
 */
export function attemptReadSkillBook(
  currentLevel: number,
  hermitAdviceActive: boolean,
  rng: () => number = Math.random,
): BookReadResult {
  const lv = Math.max(1, Math.floor(currentLevel));
  if (lv < 18) {
    return {
      success: false,
      newLevel: lv,
      consumed: false,
      message: 'Beceri Kitabı yalnızca Master (M1+) seviyesinde okunabilir.',
    };
  }
  if (lv >= 28) {
    return {
      success: false,
      newLevel: lv,
      consumed: false,
      message: 'Bu beceri zaten Grand Master veya Perfect seviyesinde! Ruh Taşı kullan.',
    };
  }

  const rate = hermitAdviceActive ? 1.0 : 0.45;
  if (rng() < rate) {
    const newLevel = lv + 1;
    return {
      success: true,
      newLevel,
      consumed: true,
      message: `Eğitim başarılı! Beceri ${formatSkillLevel(newLevel)} seviyesine yükseldi.`,
    };
  }

  return {
    success: false,
    newLevel: lv,
    consumed: true,
    message: 'Eğitim başarısız oldu, zihnin yeterince odaklanamadı.',
  };
}

export interface SoulStoneResult {
  success: boolean;
  newLevel: number;
  consumed: boolean;
  alignmentDelta: number;
  message: string;
}

/**
 * Ruh Taşı: advances G1..G10 (28..37) toward P (38).
 * Success rate: 40%, costs -1000 Alignment per reading attempt.
 */
export function attemptReadSoulStone(
  currentLevel: number,
  _alignment: number,
  rng: () => number = Math.random,
): SoulStoneResult {
  const lv = Math.max(1, Math.floor(currentLevel));
  if (lv < 28) {
    return {
      success: false,
      newLevel: lv,
      consumed: false,
      alignmentDelta: 0,
      message: 'Ruh Taşı yalnızca Grand Master (G1+) seviyesinde okunabilir.',
    };
  }
  if (lv >= 38) {
    return {
      success: false,
      newLevel: 38,
      consumed: false,
      alignmentDelta: 0,
      message: 'Bu beceri zaten Perfect (P) seviyesinde!',
    };
  }

  if (rng() < 0.4) {
    const newLevel = lv + 1;
    return {
      success: true,
      newLevel,
      consumed: true,
      alignmentDelta: -1000,
      message:
        newLevel >= 38
          ? 'Mükemmel! Becerin PERFECT (P) seviyesine ulaştı! (-1000 Derece)'
          : `Ruh Taşı başarıyla okundu! Beceri ${formatSkillLevel(newLevel)} oldu. (-1000 Derece)`,
    };
  }

  return {
    success: false,
    newLevel: lv,
    consumed: true,
    alignmentDelta: -1000,
    message: 'Ruh Taşı parçalandı, eğitim başarısız oldu! (-1000 Derece)',
  };
}

/**
 * Classic Metin2 Alignment (Derece) ranks (-20000..+20000).
 * Kahraman (+12000) grants +10% item drop chance.
 */
export function getAlignmentInfo(alignment: number): AlignmentInfo {
  const a = Math.max(-20000, Math.min(20000, Math.round(alignment)));
  if (a >= 12000) return { rank: 'Kahraman', color: '#4fc3f7', itemDropBonus: 0.1 };
  if (a >= 8000) return { rank: 'Soylu', color: '#64b5f6', itemDropBonus: 0 };
  if (a >= 4000) return { rank: 'İyi', color: '#81c784', itemDropBonus: 0 };
  if (a >= 1000) return { rank: 'Arkadaşça', color: '#a5d6a7', itemDropBonus: 0 };
  if (a >= 0) return { rank: 'Tarafsız', color: '#e0d6c2', itemDropBonus: 0 };
  if (a >= -3999) return { rank: 'Agresif', color: '#ffb74d', itemDropBonus: 0 };
  if (a >= -7999) return { rank: 'Hileli', color: '#ff8a65', itemDropBonus: 0 };
  if (a >= -11999) return { rank: 'Kötü Niyetli', color: '#e57373', itemDropBonus: 0 };
  return { rank: 'Zalim', color: '#b71c1c', itemDropBonus: 0 };
}
