import type {
  AiStallState,
  ConsumableType,
  InventoryItem,
  MarketListing,
  SkillBookItem,
  StoneType,
} from '../types/game';
import { createSpiritStone } from './sockets';
import { createSpecialLv30Weapon } from './specialWeapons';
import { createConsumable, createSteelVest, genItemId, SHOP_CATALOG } from './upgrade';

export const AI_BUYER_NAMES = [
  'AliKemal34',
  'KabadayiEmre',
  'SuriçiAvcisi',
  'BogazKartali',
  'YedikuleReisi',
  'BalatliEfe',
  'MüneccimDeniz',
  'GölgeUsta99',
];

export const HAGGLE_LINES = [
  'Bu fiyat ne reis, pazarlık payı yok mu?',
  'Biraz insaf et usta, piyasa bu kadar değil!',
  'Kapalıçarşı’da bile bundan ucuzu var abi...',
  'Fiyatı çekersen hemen alırım!',
];

const CONSUMABLE_FAIR_VALUES: Partial<Record<ConsumableType, number>> = {
  tea: 45,
  coffee: 55,
  simit: 130,
  blessing_scroll: 1850,
  efsun: 1450,
  soul_stone: 12500,
  hermit_advice: 1650,
  stone_art_book: 950,
  archaeologist_elixir: 1150,
  market_bundle: 500,
  fishing_rod: 600,
  fish_bait: 25,
  grilled_istavrit: 480,
  grilled_lufer: 620,
  oyster: 1900,
  white_pearl: 7500,
  blue_pearl: 10500,
  red_pearl: 15000,
  exp_ring: 9000,
  hisar_boss_chest: 18000,
  guard_seal: 450,
  byzantine_tablet: 650,
  cistern_relic: 900,
  bosphorus_crystal: 1400,
};

/**
 * Computes a realistic Grand Bazaar fair market price based on +level, Lv.30 avg/skill damage,
 * inserted Spirit Stones, stone tier, BK rarity, or consumable market rates.
 */
export function calculateFairPrice(item: InventoryItem): number {
  if (item.kind === 'weapon') {
    let base = item.isSpecialLv30 ? 4500 : 900;
    base *= Math.pow(1.48, item.plusLevel);

    // Lv.30 innate avgDmg / skillDmg market multiplier
    if (item.isSpecialLv30) {
      const avg = item.innateAvgDmg ?? 0;
      const sk = item.innateSkillDmg ?? 0;
      if (avg > 0) base += avg * 950;
      else base += avg * 90;
      if (sk > 0) base += sk * 780;
    }

    // Efsun bonuses
    base += (item.bonuses.avgDamage ?? 0) * 6500;
    base += (item.bonuses.critChance ?? 0) * 14000;
    base += (item.bonuses.maxHp ?? 0) * 1.4;
    base += (item.bonuses.skillDamage ?? 0) * 5200;

    // Socketed spirit stones
    if (item.sockets) {
      for (const s of item.sockets) {
        if (s.status === 'stone') {
          base += 1200 + (s.tier ?? 0) * 1600;
        }
      }
    }
    return Math.max(200, Math.round(base / 50) * 50);
  }

  if (item.kind === 'armor') {
    let base = 1000 + item.baseDef * 60 + item.bonusHp * 1.8;
    if (item.sockets) {
      for (const s of item.sockets) {
        if (s.status === 'stone') base += 1100 + (s.tier ?? 0) * 1500;
      }
    }
    return Math.max(200, Math.round(base / 50) * 50);
  }

  if (item.kind === 'stone') {
    const val = 1200 + item.tier * 2100 + (item.stoneType === 'deathblow' || item.stoneType === 'monster' ? 800 : 0);
    return Math.round(val / 50) * 50;
  }

  if (item.kind === 'skill_book') {
    return 2400;
  }

  const unit =
    CONSUMABLE_FAIR_VALUES[item.consumableType] ??
    Math.round(
      (SHOP_CATALOG.find((c) => c.consumableType === item.consumableType)?.price ?? 250) /
        Math.max(1, SHOP_CATALOG.find((c) => c.consumableType === item.consumableType)?.quantity ?? 1),
    );
  return Math.max(50, Math.round((unit * item.count) / 10) * 10);
}

export interface BuyerDecision {
  action: 'buy' | 'too_expensive' | 'browse';
  buyerName: string;
  bubble?: string;
}

/**
 * Evaluates an AI shopper approaching the player's Grand Bazaar stall.
 * - Price <= 1.15 * fairPrice -> high probability purchase
 * - Price >  1.45 * fairPrice -> refuses & posts haggle bubble
 */
export function evaluateAiBuyerDecision(
  listingPrice: number,
  fairPrice: number,
  rng: () => number = Math.random,
): BuyerDecision {
  const buyerName = AI_BUYER_NAMES[Math.floor(rng() * AI_BUYER_NAMES.length) % AI_BUYER_NAMES.length];
  const safeFair = Math.max(50, fairPrice);
  const ratio = listingPrice / safeFair;

  if (ratio > 1.45) {
    const bubble = HAGGLE_LINES[Math.floor(rng() * HAGGLE_LINES.length) % HAGGLE_LINES.length];
    return { action: 'too_expensive', buyerName, bubble };
  }

  if (ratio <= 1.15) {
    const buyProb = ratio <= 0.9 ? 0.95 : 0.82;
    if (rng() < buyProb) {
      return { action: 'buy', buyerName };
    }
    return { action: 'browse', buyerName };
  }

  // Between 1.15x and 1.45x
  if (rng() < 0.22) {
    return { action: 'buy', buyerName };
  }
  return { action: 'browse', buyerName };
}

function makeBk(name: string, skillId: SkillBookItem['skillId'], classId: SkillBookItem['classId']): SkillBookItem {
  return {
    id: genItemId('ai_bk'),
    kind: 'skill_book',
    skillId,
    classId,
    name: `${name} BK`,
    icon: '📕',
  };
}

function wrapListing(item: InventoryItem, slotIndex: number, markup = 1.0): MarketListing {
  const price = Math.max(100, Math.round((calculateFairPrice(item) * markup) / 50) * 50);
  return {
    id: genItemId('mkt'),
    item,
    price,
    slotIndex,
    sold: false,
  };
}

export const AI_STALL_RESTOCK_MS = 5 * 60 * 1000;

/**
 * Generates the 5 permanent live AI stalls in Suriçi safe plaza.
 */
export function createAiStalls(nowMs = Date.now(), rng: () => number = Math.random): AiStallState[] {
  const stonePool: StoneType[] = ['deathblow', 'penetration', 'monster', 'defense', 'haste', 'vitality'];
  const bkListings: MarketListing[] = [
    wrapListing(makeBk('Boğaz Rüzgârı', 'bosphorus_wind', 'kabadayi'), 0, 1.0),
    wrapListing(makeBk('Çarşı Dönüşü', 'bazaar_whirl', 'kabadayi'), 1, 1.0),
    wrapListing(makeBk('Suikast', 'assassinate', 'golge_kurye'), 2, 0.95),
    wrapListing(makeBk('Sarnıç Alevi', 'cistern_flame', 'sarnic_buyulusu'), 3, 1.0),
    wrapListing(makeBk('Nazar Kalkanı', 'nazar_shield', 'muneccim'), 4, 0.95),
    wrapListing(createSpiritStone(stonePool[Math.floor(rng() * stonePool.length) % stonePool.length], 2), 5, 1.0),
    wrapListing(createSpiritStone(stonePool[Math.floor(rng() * stonePool.length) % stonePool.length], 3), 6, 1.05),
    wrapListing(createConsumable('stone_art_book', 2), 7, 0.95),
  ];

  const dolunayListings: MarketListing[] = [
    wrapListing(createSpecialLv30Weapon('bosphorus_moon', 0, rng), 0, 0.98),
    wrapListing(createSpecialLv30Weapon('red_iron_yatagan', 2, rng), 1, 1.02),
    wrapListing(createSpecialLv30Weapon('black_leaf_daggers', 0, rng), 2, 0.96),
    wrapListing(createSpecialLv30Weapon('ancient_copper_bell', 1, rng), 3, 1.0),
    wrapListing(createSpecialLv30Weapon('bosphorus_moon', 4, rng), 4, 1.05),
  ];

  const pearlListings: MarketListing[] = [
    wrapListing(createConsumable('white_pearl', 1), 0, 1.0),
    wrapListing(createConsumable('blue_pearl', 1), 1, 1.0),
    wrapListing(createConsumable('red_pearl', 1), 2, 1.02),
    wrapListing(createConsumable('efsun', 3), 3, 0.95),
    wrapListing(createConsumable('blessing_scroll', 2), 4, 0.95),
    wrapListing(createConsumable('hermit_advice', 1), 5, 1.0),
    wrapListing(createConsumable('soul_stone', 1), 6, 1.05),
  ];

  const armorListings: MarketListing[] = [
    wrapListing(createSteelVest(), 0, 1.0),
    wrapListing(createConsumable('blessing_scroll', 3), 1, 0.94),
    wrapListing(createConsumable('efsun', 2), 2, 0.96),
    wrapListing(createConsumable('exp_ring', 1), 3, 1.0),
    wrapListing(createSpiritStone('defense', 3), 4, 1.0),
    wrapListing(createSpiritStone('vitality', 3), 5, 1.0),
  ];

  const fishListings: MarketListing[] = [
    wrapListing(createConsumable('oyster', 3), 0, 0.95),
    wrapListing(createConsumable('grilled_istavrit', 3), 1, 0.95),
    wrapListing(createConsumable('grilled_lufer', 3), 2, 0.95),
    wrapListing(createConsumable('fish_bait', 20), 3, 0.9),
    wrapListing(createConsumable('archaeologist_elixir', 1), 4, 1.0),
  ];

  return [
    { id: 'ai_stall_1', title: '++BK & TAŞ PAZARI++', x: -12, z: 0, listings: bkListings, lastRestockAt: nowMs },
    { id: 'ai_stall_2', title: 'DOLUNAYCI DAYI', x: 12, z: 0, listings: dolunayListings, lastRestockAt: nowMs },
    { id: 'ai_stall_3', title: 'İNCİ & EFSUN', x: -7, z: 14, listings: pearlListings, lastRestockAt: nowMs },
    { id: 'ai_stall_4', title: 'SURİÇİ DEMİR TİCARET', x: 7, z: 14, listings: armorListings, lastRestockAt: nowMs },
    { id: 'ai_stall_5', title: 'BALIKÇI HALİ', x: -17, z: -2, listings: fishListings, lastRestockAt: nowMs },
  ];
}
