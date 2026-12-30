import type {
  ArmorItem,
  ConsumableItem,
  ConsumableType,
  ShopItemListing,
  WeaponBonus,
  WeaponGlowTier,
  WeaponItem,
} from '../types/game';
import { createEmptySockets } from './sockets';

export const UPGRADE_RATES: Record<number, number> = {
  1: 0.9,
  2: 0.85,
  3: 0.8,
  4: 0.65,
  5: 0.55,
  6: 0.5,
  7: 0.4,
  8: 0.3,
  9: 0.2,
};

export const UPGRADE_COSTS: Record<number, number> = {
  1: 200,
  2: 400,
  3: 750,
  4: 1500,
  5: 3000,
  6: 5500,
  7: 9500,
  8: 15000,
  9: 25000,
};

export function getRequiredPearlForTarget(targetPlus: number): ConsumableType | null {
  if (targetPlus === 7) return 'white_pearl';
  if (targetPlus === 8) return 'blue_pearl';
  if (targetPlus === 9) return 'red_pearl';
  return null;
}

export interface UpgradeOptions {
  /** Extra success rate (e.g., +0.10 Floor 6 Smith, +0.15 Pearl boost) */
  bonusRate?: number;
  /** If true, Yang cost is 0 */
  freeCost?: boolean;
  /** Optional Pearl boost (+15% for +7/+8/+9) */
  pearlBoost?: boolean;
}

export interface UpgradeResult {
  success: boolean;
  broken: boolean;
  previousPlusLevel: number;
  newPlusLevel: number;
  rate: number;
  cost: number;
  usedBlessingScroll: boolean;
  usedPearl?: boolean;
  message: string;
}

let nextItemSeq = 1;
export function genItemId(prefix: string): string {
  return `${prefix}_${nextItemSeq++}_${Math.floor(Math.random() * 10000)}`;
}

export function getWeaponDamage(baseAtk: number, plusLevel: number): number {
  const safePlus = Math.max(0, Math.min(9, Math.floor(plusLevel)));
  return Math.round(baseAtk * Math.pow(1.16, safePlus) + safePlus * 4);
}

export function getWeaponMag(baseMag: number, plusLevel: number): number {
  const safePlus = Math.max(0, Math.min(9, Math.floor(plusLevel)));
  return Math.round(baseMag * Math.pow(1.15, safePlus) + safePlus * 3);
}

export function getWeaponGlowTier(plusLevel: number): WeaponGlowTier {
  if (plusLevel >= 9) return 'gold-crimson';
  if (plusLevel >= 8) return 'blue';
  if (plusLevel >= 7) return 'silver';
  return 'none';
}

export function getUpgradeRate(currentPlusLevel: number, bonusRate = 0): number {
  const target = currentPlusLevel + 1;
  const base = UPGRADE_RATES[target] ?? 0;
  if (base <= 0) return 0;
  return Math.min(1, Number((base + bonusRate).toFixed(4)));
}

export function getUpgradeCost(currentPlusLevel: number, freeCost = false): number {
  if (freeCost) return 0;
  const target = currentPlusLevel + 1;
  return UPGRADE_COSTS[target] ?? 0;
}

export function attemptUpgrade(
  weapon: WeaponItem,
  useBlessingScroll: boolean,
  rng: () => number = Math.random,
  options?: UpgradeOptions,
): UpgradeResult {
  const previousPlusLevel = weapon.plusLevel;
  if (previousPlusLevel >= 9) {
    return {
      success: false,
      broken: false,
      previousPlusLevel,
      newPlusLevel: previousPlusLevel,
      rate: 0,
      cost: 0,
      usedBlessingScroll: false,
      message: `${weapon.name} zaten maksimum seviyede (+9)!`,
    };
  }

  const targetPlus = previousPlusLevel + 1;
  const pearlBonus = options?.pearlBoost && targetPlus >= 7 ? 0.15 : 0;
  const rate = getUpgradeRate(previousPlusLevel, (options?.bonusRate ?? 0) + pearlBonus);
  const cost = getUpgradeCost(previousPlusLevel, options?.freeCost ?? false);
  const roll = rng();

  if (roll < rate) {
    return {
      success: true,
      broken: false,
      previousPlusLevel,
      newPlusLevel: targetPlus,
      rate,
      cost,
      usedBlessingScroll: useBlessingScroll,
      usedPearl: Boolean(pearlBonus > 0),
      message: `Başarılı! ${weapon.name} artık +${targetPlus}!`,
    };
  }

  if (useBlessingScroll) {
    const newPlusLevel = Math.max(0, previousPlusLevel - 1);
    return {
      success: false,
      broken: false,
      previousPlusLevel,
      newPlusLevel,
      rate,
      cost,
      usedBlessingScroll: true,
      usedPearl: Boolean(pearlBonus > 0),
      message: `Kutsama Kağıdı eşyayı korudu! ${weapon.name} +${newPlusLevel} seviyesine düştü.`,
    };
  }

  if (targetPlus >= 4) {
    return {
      success: false,
      broken: true,
      previousPlusLevel,
      newPlusLevel: 0,
      rate,
      cost,
      usedBlessingScroll: false,
      usedPearl: Boolean(pearlBonus > 0),
      message: `Eyvah! ${weapon.name} (+${previousPlusLevel}) demirci örsünde kırıldı!`,
    };
  }

  return {
    success: false,
    broken: false,
    previousPlusLevel,
    newPlusLevel: previousPlusLevel,
    rate,
    cost,
    usedBlessingScroll: false,
    usedPearl: Boolean(pearlBonus > 0),
    message: `Geliştirme başarısız oldu, ancak eşya sağlam kaldı (+${previousPlusLevel}).`,
  };
}

function randIntInclusive(min: number, max: number, rng: () => number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function rollWeaponBonuses(rng: () => number = Math.random): WeaponBonus {
  const avgPct = randIntInclusive(5, 35, rng);
  const critPct = randIntInclusive(3, 10, rng);
  const hpSteps = randIntInclusive(6, 30, rng);
  const atkSpdPct = randIntInclusive(4, 12, rng);
  const skillPct = randIntInclusive(4, 22, rng);

  return {
    avgDamage: Number((avgPct / 100).toFixed(2)),
    critChance: Number((critPct / 100).toFixed(2)),
    maxHp: hpSteps * 50,
    attackSpeed: Number((atkSpdPct / 100).toFixed(2)),
    skillDamage: Number((skillPct / 100).toFixed(2)),
  };
}

export function formatWeaponName(weapon: WeaponItem): string {
  return `+${weapon.plusLevel} ${weapon.name}`;
}

export function createMoonlightYatagan(plusLevel = 0, bonuses?: WeaponBonus): WeaponItem {
  return {
    id: genItemId('wpn_moonlight'),
    kind: 'weapon',
    templateId: 'moonlight_yatagan',
    name: 'Dolunay Yatağanı',
    baseAtk: 42,
    baseMag: 14,
    plusLevel,
    bonuses: bonuses ?? {
      avgDamage: 0.12,
      critChance: 0.05,
      maxHp: 450,
      attackSpeed: 0.06,
      skillDamage: 0.08,
    },
    sockets: createEmptySockets(),
    icon: '⚔️',
    classId: 'kabadayi',
    weaponStyle: 'yatagan',
  };
}

export function createShadowDaggers(plusLevel = 0, bonuses?: WeaponBonus): WeaponItem {
  return {
    id: genItemId('wpn_shadow_daggers'),
    kind: 'weapon',
    templateId: 'shadow_daggers',
    name: 'Gölge Hançeri',
    baseAtk: 38,
    baseMag: 16,
    plusLevel,
    bonuses: bonuses ?? {
      avgDamage: 0.14,
      critChance: 0.07,
      maxHp: 350,
      attackSpeed: 0.09,
      skillDamage: 0.1,
    },
    sockets: createEmptySockets(),
    icon: '🗡️',
    classId: 'golge_kurye',
    weaponStyle: 'daggers',
  };
}

export function createCisternBlade(plusLevel = 0, bonuses?: WeaponBonus): WeaponItem {
  return {
    id: genItemId('wpn_cistern_blade'),
    kind: 'weapon',
    templateId: 'cistern_blade',
    name: 'Sarnıç Kılıcı',
    baseAtk: 40,
    baseMag: 38,
    plusLevel,
    bonuses: bonuses ?? {
      avgDamage: 0.1,
      critChance: 0.05,
      maxHp: 400,
      attackSpeed: 0.06,
      skillDamage: 0.12,
    },
    sockets: createEmptySockets(),
    icon: '🔮',
    classId: 'sarnic_buyulusu',
    weaponStyle: 'aura_sword',
  };
}

export function createCopperBell(plusLevel = 0, bonuses?: WeaponBonus): WeaponItem {
  return {
    id: genItemId('wpn_copper_bell'),
    kind: 'weapon',
    templateId: 'copper_bell',
    name: 'Bakır Çan',
    baseAtk: 28,
    baseMag: 46,
    plusLevel,
    bonuses: bonuses ?? {
      avgDamage: 0.08,
      critChance: 0.06,
      maxHp: 400,
      attackSpeed: 0.07,
      skillDamage: 0.14,
    },
    sockets: createEmptySockets(),
    icon: '🔔',
    classId: 'muneccim',
    weaponStyle: 'bell_staff',
  };
}

export function createBazaarScimitar(plusLevel = 0): WeaponItem {
  return {
    id: genItemId('wpn_scimitar'),
    kind: 'weapon',
    templateId: 'bazaar_scimitar',
    name: 'Suriçi Şemşiri',
    baseAtk: 50,
    baseMag: 18,
    plusLevel,
    bonuses: rollWeaponBonuses(),
    sockets: createEmptySockets(),
    icon: '🗡️',
    weaponStyle: 'yatagan',
  };
}

export function createRustyKnife(): WeaponItem {
  return {
    id: genItemId('wpn_rusty'),
    kind: 'weapon',
    templateId: 'rusty_knife',
    name: 'Paslı Bıçak',
    baseAtk: 18,
    baseMag: 8,
    plusLevel: 0,
    bonuses: {
      avgDamage: 0.05,
      critChance: 0.03,
      maxHp: 300,
      attackSpeed: 0.04,
      skillDamage: 0.04,
    },
    sockets: createEmptySockets(),
    icon: '🔪',
    weaponStyle: 'yatagan',
  };
}

export function createStarterArmor(): ArmorItem {
  return {
    id: genItemId('arm_kabadayi'),
    kind: 'armor',
    templateId: 'kabadayi_coat',
    name: 'Kabadayı Yeleği',
    baseDef: 18,
    bonusHp: 200,
    sockets: createEmptySockets(),
    icon: '🧥',
  };
}

export function createSteelVest(): ArmorItem {
  return {
    id: genItemId('arm_steel'),
    kind: 'armor',
    templateId: 'steel_vest',
    name: 'Galata Çelik Zırhı',
    baseDef: 32,
    bonusHp: 500,
    sockets: createEmptySockets(),
    icon: '🛡️',
  };
}

export const SHOP_CATALOG: ShopItemListing[] = [
  {
    consumableType: 'tea',
    name: 'Demli Çay',
    description: 'HP değerini %30 yeniler (Q).',
    price: 120,
    icon: '🍵',
    quantity: 3,
    category: 'general',
  },
  {
    consumableType: 'coffee',
    name: 'Türk Kahvesi',
    description: 'SP değerini %35 yeniler (F).',
    price: 150,
    icon: '☕',
    quantity: 3,
    category: 'general',
  },
  {
    consumableType: 'simit',
    name: 'Martı Simidi',
    description: 'Cesaret Pelerini: 28m içindeki mobları çeker (R).',
    price: 250,
    icon: '🥯',
    quantity: 2,
    category: 'general',
  },
  {
    consumableType: 'blessing_scroll',
    name: 'Kutsama Kağıdı',
    description: 'Demircide kırılmayı önler, başarısızlıkta -1 düşürür.',
    price: 1800,
    icon: '📜',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'efsun',
    name: 'Efsun Nesnesi',
    description: 'Silahın 5 bonusunu (Efsun_Bec dahil) yeniden zarlar.',
    price: 1400,
    icon: '✨',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'stone_art_book',
    name: 'Taş Sanatı Kitabı',
    description: 'Eşyadaki tüm Kırık Taş Parçalarını temizler.',
    price: 900,
    icon: '📘',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'hermit_advice',
    name: 'Münzevi Tavsiyesi',
    description: 'Sonraki Beceri Kitabı (BK) okuma şansını %100 yapar.',
    price: 1600,
    icon: '🧘',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'archaeologist_elixir',
    name: 'Arkeolog İksiri',
    description: 'Suriçi Arkeoloğu teslim şansını %100 yapar.',
    price: 1100,
    icon: '🧪',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'market_bundle',
    name: 'Kapalıçarşı Bohçası',
    description: 'Suriçi Meydanında kendi pazar tezgâhını kurmanı sağlar.',
    price: 500,
    icon: '🧺',
    quantity: 1,
    category: 'general',
  },
  {
    consumableType: 'fishing_rod',
    name: 'Boğaz Oltası',
    description: 'Sahil iskelesinde balık tutmak için kullanılır (F5).',
    price: 600,
    icon: '🎣',
    quantity: 1,
    category: 'fisherman',
  },
  {
    consumableType: 'fish_bait',
    name: 'Solucan / Hamur',
    description: 'Balıkçılık yemi (her atışta 1 adet tüketilir).',
    price: 100,
    icon: '🪱',
    quantity: 5,
    category: 'fisherman',
  },
];

const EXTRA_CONSUMABLE_META: Record<string, { name: string; description: string; icon: string }> = {
  soul_stone: { name: 'Ruh Taşı', description: 'G1-G10 beceriyi P seviyesine geliştirir (%40, -1000 Derece).', icon: '🔮' },
  grilled_istavrit: { name: 'Izgara İstavrit', description: '5 dk boyunca +%15 Hareket Hızı sağlar.', icon: '🐟' },
  grilled_lufer: { name: 'Izgara Lüfer', description: '5 dk boyunca +%15 Saldırı Hızı sağlar.', icon: '🐠' },
  oyster: { name: 'İstiridye', description: 'Açıldığında Beyaz/Mavi/Kırmızı İnci çıkabilir.', icon: '🦪' },
  white_pearl: { name: 'Beyaz İnci', description: 'Demircide +7 basarken +%15 şans verir.', icon: '⚪' },
  blue_pearl: { name: 'Mavi İnci', description: 'Demircide +8 basarken +%15 şans verir.', icon: '🔵' },
  red_pearl: { name: 'Kırmızı İnci', description: 'Demircide +9 basarken +%15 şans verir.', icon: '🔴' },
  guard_seal: { name: 'Sur Muhafızı Mührü', description: 'Suriçi Arkeoloğu 1. görev örneği.', icon: '🏵️' },
  byzantine_tablet: { name: 'Bizans Yazıtı', description: 'Suriçi Arkeoloğu 2. görev örneği.', icon: '📜' },
  cistern_relic: { name: 'Sarnıç Kalıntısı', description: 'Suriçi Arkeoloğu 3. görev örneği.', icon: '🏺' },
  bosphorus_crystal: { name: 'Boğaz Kristali', description: 'Suriçi Arkeoloğu 4. görev örneği.', icon: '💠' },
  exp_ring: { name: 'Tecrübe Yüzüğü', description: '10 dakika boyunca +%50 ekstra XP kazandırır.', icon: '💍' },
  hisar_boss_chest: { name: 'Hisar Reisi Sandığı', description: 'Açıldığında Ruh Taşı, 30 Lv silah, inci ve Yang verir.', icon: '🧰' },
};

export function createConsumable(type: ConsumableType, count: number): ConsumableItem {
  const shop = SHOP_CATALOG.find((c) => c.consumableType === type);
  const meta = shop ?? EXTRA_CONSUMABLE_META[type] ?? { name: type, description: '', icon: '📦' };
  return {
    id: genItemId(`cons_${type}`),
    kind: 'consumable',
    consumableType: type,
    name: meta.name,
    description: meta.description,
    count,
    icon: meta.icon,
  };
}
