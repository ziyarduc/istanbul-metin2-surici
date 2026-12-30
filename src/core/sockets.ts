import type { ArmorItem, ItemSocket, SpiritStoneItem, StoneType, WeaponItem } from '../types/game';
import { genItemId } from './upgrade';

export interface StoneMeta {
  type: StoneType;
  name: string;
  targetSlot: 'weapon' | 'armor';
  icon: string;
  statLabel: string;
  values: [number, number, number, number, number]; // +0..+4
  isPct: boolean;
}

export const STONE_CATALOG: Record<StoneType, StoneMeta> = {
  deathblow: {
    type: 'deathblow',
    name: 'Öldürücü Darbe Taşı',
    targetSlot: 'weapon',
    icon: '💎',
    statLabel: 'Kritik',
    values: [0.03, 0.05, 0.07, 0.09, 0.12],
    isPct: true,
  },
  penetration: {
    type: 'penetration',
    name: 'Kavrama Taşı',
    targetSlot: 'weapon',
    icon: '🔷',
    statLabel: 'Delici',
    values: [0.03, 0.05, 0.07, 0.09, 0.12],
    isPct: true,
  },
  monster: {
    type: 'monster',
    name: 'Canavardan Koruyan Taş',
    targetSlot: 'weapon',
    icon: '🔥',
    statLabel: 'Canavar Hasarı',
    values: [0.05, 0.08, 0.11, 0.14, 0.18],
    isPct: true,
  },
  defense: {
    type: 'defense',
    name: 'Savunma Taşı',
    targetSlot: 'armor',
    icon: '🛡️',
    statLabel: 'DEF',
    values: [10, 16, 23, 31, 40],
    isPct: false,
  },
  haste: {
    type: 'haste',
    name: 'Hız Taşı',
    targetSlot: 'armor',
    icon: '💨',
    statLabel: 'Hareket Hızı',
    values: [0.05, 0.08, 0.12, 0.16, 0.2],
    isPct: true,
  },
  vitality: {
    type: 'vitality',
    name: 'Yaşam Taşı',
    targetSlot: 'armor',
    icon: '❤️',
    statLabel: 'Max HP',
    values: [150, 280, 440, 610, 800],
    isPct: false,
  },
};

export const STONE_INSERT_SUCCESS_RATE = 0.55;

export function createEmptySockets(): ItemSocket[] {
  return [{ status: 'empty' }, { status: 'empty' }, { status: 'empty' }];
}

export function ensureSockets(item: { sockets?: ItemSocket[] }): ItemSocket[] {
  if (!item.sockets || item.sockets.length !== 3) {
    return createEmptySockets();
  }
  return item.sockets.map((s) => ({ ...s }));
}

export function createSpiritStone(stoneType: StoneType, tier: number): SpiritStoneItem {
  const safeTier = Math.max(0, Math.min(4, Math.floor(tier)));
  const meta = STONE_CATALOG[stoneType];
  const value = meta.values[safeTier];
  const valText = meta.isPct ? `+%${Math.round(value * 100)}` : `+${value}`;
  return {
    id: genItemId(`stone_${stoneType}`),
    kind: 'stone',
    stoneType,
    tier: safeTier,
    targetSlot: meta.targetSlot,
    name: `+${safeTier} ${meta.name}`,
    value,
    description: `${meta.targetSlot === 'weapon' ? 'Silah' : 'Zırh'} taşı: ${valText} ${meta.statLabel}`,
    icon: meta.icon,
  };
}

export function formatSocketLabel(socket: ItemSocket): string {
  if (socket.status === 'empty') return 'Boş Yuva';
  if (socket.status === 'broken') return 'Kırık Taş Parçası';
  if (socket.stoneType) {
    const meta = STONE_CATALOG[socket.stoneType];
    const val = socket.value ?? meta.values[socket.tier ?? 0];
    const valText = meta.isPct ? `+%${Math.round(val * 100)}` : `+${val}`;
    return `+${socket.tier ?? 0} ${meta.name} (${valText} ${meta.statLabel})`;
  }
  return 'Taş';
}

export interface SocketInsertResult {
  success: boolean;
  sockets: ItemSocket[];
  message: string;
}

/**
 * Attempts to insert a Spirit Stone into the first empty socket (55% success).
 * Failure turns that socket into 'broken' (Kırık Taş Parçası).
 */
export function attemptInsertStone(
  currentSockets: ItemSocket[] | undefined,
  stone: SpiritStoneItem,
  rng: () => number = Math.random,
): SocketInsertResult {
  const sockets = ensureSockets({ sockets: currentSockets });
  const emptyIdx = sockets.findIndex((s) => s.status === 'empty');
  if (emptyIdx === -1) {
    return {
      success: false,
      sockets,
      message: 'Boş zihin taşı yuvası yok! Kırık taş varsa Taş Sanatı Kitabı kullan.',
    };
  }

  if (rng() < STONE_INSERT_SUCCESS_RATE) {
    sockets[emptyIdx] = {
      status: 'stone',
      stoneType: stone.stoneType,
      tier: stone.tier,
      value: stone.value,
    };
    return {
      success: true,
      sockets,
      message: `${stone.name} başarıyla eklendi!`,
    };
  }

  sockets[emptyIdx] = { status: 'broken' };
  return {
    success: false,
    sockets,
    message: `Eyvah! ${stone.name} kırıldı ve yuvada Kırık Taş Parçası kaldı.`,
  };
}

/**
 * Taş Sanatı Kitabı: clears all broken sockets back to 'empty' while preserving valid stones.
 */
export function cleanBrokenSockets(currentSockets: ItemSocket[] | undefined): {
  cleanedCount: number;
  sockets: ItemSocket[];
} {
  let cleanedCount = 0;
  const sockets = ensureSockets({ sockets: currentSockets }).map((s) => {
    if (s.status === 'broken') {
      cleanedCount++;
      return { status: 'empty' as const };
    }
    return s;
  });
  return { cleanedCount, sockets };
}

export interface SocketBonuses {
  critChance: number;
  pierceChance: number;
  monsterDmgBonus: number;
  def: number;
  moveSpeedBonus: number;
  maxHp: number;
}

export function getSocketBonuses(weapon?: WeaponItem, armor?: ArmorItem): SocketBonuses {
  const bonuses: SocketBonuses = {
    critChance: 0,
    pierceChance: 0,
    monsterDmgBonus: 0,
    def: 0,
    moveSpeedBonus: 0,
    maxHp: 0,
  };

  const applyList = (sockets?: ItemSocket[]) => {
    if (!sockets) return;
    for (const s of sockets) {
      if (s.status !== 'stone' || !s.stoneType) continue;
      const meta = STONE_CATALOG[s.stoneType];
      const val = s.value ?? meta.values[s.tier ?? 0];
      switch (s.stoneType) {
        case 'deathblow':
          bonuses.critChance += val;
          break;
        case 'penetration':
          bonuses.pierceChance += val;
          break;
        case 'monster':
          bonuses.monsterDmgBonus += val;
          break;
        case 'defense':
          bonuses.def += val;
          break;
        case 'haste':
          bonuses.moveSpeedBonus += val;
          break;
        case 'vitality':
          bonuses.maxHp += val;
          break;
      }
    }
  };

  applyList(weapon?.sockets);
  applyList(armor?.sockets);
  return bonuses;
}
