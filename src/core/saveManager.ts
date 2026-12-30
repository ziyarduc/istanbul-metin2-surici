import type { GraphicsQuality, PlayerState, ZoneId } from '../types/game';
import { createInitialQuestState } from './questManager';
import { ensureSockets } from './sockets';

export const SAVE_STORAGE_KEY = 'istanbul_metin2_surici_save_v5';
export const LEGACY_SAVE_KEY_V4 = 'istanbul_metin2_surici_save_v4';
export const SAVE_VERSION = 5;

export interface SavePayloadV5 {
  version: typeof SAVE_VERSION;
  savedAt: string;
  currentZone: ZoneId;
  player: PlayerState;
  kills: number;
  metinsDestroyed: number;
  graphicsQuality: GraphicsQuality;
}

const VALID_OVERWORLD_ZONES: ZoneId[] = [
  'surici',
  'bakirkoy_yedikule',
  'rumeli_vadisi',
  'belgrad_ormani',
];

function sanitizeZone(z: unknown): ZoneId {
  if (typeof z === 'string' && VALID_OVERWORLD_ZONES.includes(z as ZoneId)) {
    return z as ZoneId;
  }
  return 'surici';
}

export function serializeSaveData(
  player: PlayerState,
  kills: number,
  metinsDestroyed: number,
  graphicsQuality: GraphicsQuality,
  currentZone: ZoneId = 'surici',
): string {
  const payload: SavePayloadV5 = {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    currentZone: sanitizeZone(currentZone),
    player: {
      ...player,
      equippedWeapon: {
        ...player.equippedWeapon,
        sockets: ensureSockets(player.equippedWeapon),
      },
      equippedArmor: {
        ...player.equippedArmor,
        sockets: ensureSockets(player.equippedArmor),
      },
      inventory: player.inventory.map((it) => {
        if (!it) return null;
        if (it.kind === 'weapon' || it.kind === 'armor') {
          return { ...it, sockets: ensureSockets(it) };
        }
        return { ...it };
      }),
      activeEffects: [],
      isDead: false,
      respawnTimer: 0,
      hereRespawnTimer: 0,
    },
    kills,
    metinsDestroyed,
    graphicsQuality,
  };
  return JSON.stringify(payload);
}

/**
 * Deserializes v5 saves directly AND migrates legacy v4 saves cleanly without losing progress.
 */
export function deserializeSaveData(raw: string): SavePayloadV5 | null {
  try {
    const parsed = JSON.parse(raw) as Partial<Omit<SavePayloadV5, 'version'>> & { version?: number };
    if (!parsed || (parsed.version !== 4 && parsed.version !== SAVE_VERSION) || !parsed.player) {
      return null;
    }
    const p = parsed.player;
    if (!p.classId || !p.equippedWeapon || !p.equippedArmor || !Array.isArray(p.inventory)) {
      return null;
    }

    const migrateWeapon = (w: PlayerState['equippedWeapon']) => ({
      ...w,
      sockets: ensureSockets(w),
      isSpecialLv30: Boolean(w.isSpecialLv30),
      innateAvgDmg: typeof w.innateAvgDmg === 'number' ? w.innateAvgDmg : undefined,
      innateSkillDmg: typeof w.innateSkillDmg === 'number' ? w.innateSkillDmg : undefined,
    });

    return {
      version: SAVE_VERSION,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      currentZone: sanitizeZone(parsed.currentZone),
      player: {
        ...p,
        equippedWeapon: migrateWeapon(p.equippedWeapon),
        equippedArmor: {
          ...p.equippedArmor,
          sockets: ensureSockets(p.equippedArmor),
        },
        inventory: p.inventory.map((it) => {
          if (!it) return null;
          if (it.kind === 'weapon') return migrateWeapon(it);
          if (it.kind === 'armor') return { ...it, sockets: ensureSockets(it) };
          return { ...it };
        }),
        skillPoints: typeof p.skillPoints === 'number' ? p.skillPoints : 0,
        skillLevels: p.skillLevels ?? {},
        alignment: typeof p.alignment === 'number' ? p.alignment : 0,
        horse: p.horse ?? { unlocked: false, level: 1, stamina: 100, mounted: false },
        biologistStage: typeof p.biologistStage === 'number' ? p.biologistStage : 0,
        biologistDelivered: typeof p.biologistDelivered === 'number' ? p.biologistDelivered : 0,
        hermitAdviceActive: Boolean(p.hermitAdviceActive),
        archaeologistElixirActive: Boolean(p.archaeologistElixirActive),
        moveSpeedBuffRemaining: typeof p.moveSpeedBuffRemaining === 'number' ? p.moveSpeedBuffRemaining : 0,
        aspdFishBuffRemaining: typeof p.aspdFishBuffRemaining === 'number' ? p.aspdFishBuffRemaining : 0,
        expRingRemaining: typeof p.expRingRemaining === 'number' ? p.expRingRemaining : 0,
        activeTitle: typeof p.activeTitle === 'string' ? p.activeTitle : undefined,
        quests:
          p.quests && Array.isArray(p.quests.entries)
            ? p.quests
            : createInitialQuestState(),
        hereRespawnTimer: 0,
        activeEffects: [],
        isDead: false,
        respawnTimer: 0,
      },
      kills: typeof parsed.kills === 'number' ? parsed.kills : 0,
      metinsDestroyed: typeof parsed.metinsDestroyed === 'number' ? parsed.metinsDestroyed : 0,
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'medium' ||
        parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : 'high',
    };
  } catch {
    return null;
  }
}

export function saveGame(
  player: PlayerState,
  kills: number,
  metinsDestroyed: number,
  graphicsQuality: GraphicsQuality,
  currentZone: ZoneId = 'surici',
): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = serializeSaveData(player, kills, metinsDestroyed, graphicsQuality, currentZone);
    localStorage.setItem(SAVE_STORAGE_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function loadGame(): SavePayloadV5 | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const rawV5 = localStorage.getItem(SAVE_STORAGE_KEY);
    if (rawV5) return deserializeSaveData(rawV5);
    const rawV4 = localStorage.getItem(LEGACY_SAVE_KEY_V4);
    if (rawV4) return deserializeSaveData(rawV4);
    return null;
  } catch {
    return null;
  }
}

export function hasSavedGame(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return (
      localStorage.getItem(SAVE_STORAGE_KEY) !== null ||
      localStorage.getItem(LEGACY_SAVE_KEY_V4) !== null
    );
  } catch {
    return false;
  }
}

export function clearSave(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SAVE_STORAGE_KEY);
    localStorage.removeItem(LEGACY_SAVE_KEY_V4);
  } catch {
    // ignore storage errors
  }
}
