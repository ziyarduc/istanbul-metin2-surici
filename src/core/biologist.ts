import type { ConsumableType } from '../types/game';

export interface BiologistStageDef {
  stage: number;
  title: string;
  itemType: ConsumableType;
  itemName: string;
  sourceLabel: string;
  requiredCount: number;
  rewardLabel: string;
}

export const BIOLOGIST_STAGES: BiologistStageDef[] = [
  {
    stage: 0,
    title: 'Sur Muhafızlarının Sırrı',
    itemType: 'guard_seal',
    itemName: 'Sur Muhafızı Mührü',
    sourceLabel: 'Sur Muhafızı Hayaleti',
    requiredCount: 5,
    rewardLabel: 'Kalıcı +%10 Hareket Hızı',
  },
  {
    stage: 1,
    title: 'Bizans Yazıtları',
    itemType: 'byzantine_tablet',
    itemName: 'Bizans Yazıtı',
    sourceLabel: 'Karanlık Yeniçeri',
    requiredCount: 8,
    rewardLabel: 'Kalıcı +%8 Saldırı Hızı',
  },
  {
    stage: 2,
    title: 'Yerebatan Kalıntıları',
    itemType: 'cistern_relic',
    itemName: 'Sarnıç Kalıntısı',
    sourceLabel: 'Yerebatan Sarnıcı Mobları',
    requiredCount: 10,
    rewardLabel: 'Kalıcı +60 Savunma',
  },
  {
    stage: 3,
    title: 'Boğaz’ın Kadim Kristali',
    itemType: 'bosphorus_crystal',
    itemName: 'Boğaz Kristali',
    sourceLabel: 'Fay Metinleri',
    requiredCount: 10,
    rewardLabel: 'Kalıcı +50 ATK & +50 MAG',
  },
];

export interface BiologistPermanentBonuses {
  moveSpeedBonus: number;
  attackSpeedBonus: number;
  defBonus: number;
  atkBonus: number;
  magBonus: number;
}

export function getBiologistPermanentBonuses(completedStages: number): BiologistPermanentBonuses {
  const s = Math.max(0, Math.min(4, Math.floor(completedStages)));
  return {
    moveSpeedBonus: s >= 1 ? 0.1 : 0,
    attackSpeedBonus: s >= 2 ? 0.08 : 0,
    defBonus: s >= 3 ? 60 : 0,
    atkBonus: s >= 4 ? 50 : 0,
    magBonus: s >= 4 ? 50 : 0,
  };
}

export interface BiologistDeliverResult {
  accepted: boolean;
  stageCompleted: boolean;
  newStage: number;
  newDelivered: number;
  message: string;
}

/**
 * Delivers one sample to Suriçi Arkeoloğu (70% success rate, 100% with Arkeolog İksiri).
 */
export function attemptDeliverSample(
  stage: number,
  delivered: number,
  elixirActive: boolean,
  rng: () => number = Math.random,
): BiologistDeliverResult {
  if (stage >= BIOLOGIST_STAGES.length) {
    return {
      accepted: false,
      stageCompleted: false,
      newStage: stage,
      newDelivered: 0,
      message: 'Tüm arkeolojik araştırmalar tamamlandı!',
    };
  }

  const def = BIOLOGIST_STAGES[stage];
  const rate = elixirActive ? 1.0 : 0.7;
  if (rng() < rate) {
    const nextDelivered = delivered + 1;
    if (nextDelivered >= def.requiredCount) {
      return {
        accepted: true,
        stageCompleted: true,
        newStage: stage + 1,
        newDelivered: 0,
        message: `Görev tamamlandı! Kalıcı ödül kazanıldı: ${def.rewardLabel}`,
      };
    }
    return {
      accepted: true,
      stageCompleted: false,
      newStage: stage,
      newDelivered: nextDelivered,
      message: `Mükemmel örnek! (${nextDelivered}/${def.requiredCount} ${def.itemName})`,
    };
  }

  return {
    accepted: false,
    stageCompleted: false,
    newStage: stage,
    newDelivered: delivered,
    message: 'Bu örnek çok yıpranmış, yenisini getir!',
  };
}
