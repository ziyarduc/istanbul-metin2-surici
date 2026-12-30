import type { ClassId, WeaponItem, WeaponStyle } from '../types/game';
import { createEmptySockets } from './sockets';
import { genItemId, rollWeaponBonuses } from './upgrade';

export type SpecialLv30TemplateId =
  | 'bosphorus_moon'
  | 'red_iron_yatagan'
  | 'black_leaf_daggers'
  | 'ancient_copper_bell';

export interface SpecialWeaponTemplate {
  templateId: SpecialLv30TemplateId;
  name: string;
  baseAtk: number;
  baseMag: number;
  baseAttackSpeedOffset?: number;
  classId: ClassId;
  weaponStyle: WeaponStyle;
  icon: string;
}

export const SPECIAL_LV30_WEAPONS: Record<SpecialLv30TemplateId, SpecialWeaponTemplate> = {
  bosphorus_moon: {
    templateId: 'bosphorus_moon',
    name: 'Boğaz Dolunayı',
    baseAtk: 68,
    baseMag: 62,
    classId: 'kabadayi',
    weaponStyle: 'yatagan',
    icon: '🌙',
  },
  red_iron_yatagan: {
    templateId: 'red_iron_yatagan',
    name: 'Kırmızı Demir Yatağan',
    baseAtk: 82,
    baseMag: 22,
    baseAttackSpeedOffset: -0.08,
    classId: 'kabadayi',
    weaponStyle: 'yatagan',
    icon: '🗡️',
  },
  black_leaf_daggers: {
    templateId: 'black_leaf_daggers',
    name: 'Siyah Yaprak Hançeri',
    baseAtk: 60,
    baseMag: 34,
    classId: 'golge_kurye',
    weaponStyle: 'daggers',
    icon: '🍃',
  },
  ancient_copper_bell: {
    templateId: 'ancient_copper_bell',
    name: 'Antik Bakır Çan',
    baseAtk: 48,
    baseMag: 78,
    classId: 'muneccim',
    weaponStyle: 'bell_staff',
    icon: '🔔',
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Standard normal sample via Box-Muller transform.
 */
export function sampleGaussian(rng: () => number = Math.random): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Classic Metin2 Lv.30 weapon inversely correlated Gaussian roll:
 * - avgDmg = clamp(round(10 + z * 14), -30, 60)
 * - noise  = 2 + sampleGaussian() * 4
 * - skillDmg = clamp(round(-0.45 * avgDmg + noise), -25, 30)
 */
export function rollLv30InnateStats(rng: () => number = Math.random): {
  innateAvgDmg: number;
  innateSkillDmg: number;
} {
  const z = sampleGaussian(rng);
  const innateAvgDmg = clamp(Math.round(10 + z * 14), -30, 60);
  const noise = 2 + sampleGaussian(rng) * 4;
  const innateSkillDmg = clamp(Math.round(-0.45 * innateAvgDmg + noise), -25, 30);
  return { innateAvgDmg, innateSkillDmg };
}

export function createSpecialLv30Weapon(
  templateId: SpecialLv30TemplateId,
  plusLevel = 0,
  rng: () => number = Math.random,
): WeaponItem {
  const tpl = SPECIAL_LV30_WEAPONS[templateId];
  const { innateAvgDmg, innateSkillDmg } = rollLv30InnateStats(rng);
  return {
    id: genItemId(templateId),
    kind: 'weapon',
    templateId: tpl.templateId,
    name: tpl.name,
    baseAtk: tpl.baseAtk,
    baseMag: tpl.baseMag,
    baseAttackSpeedOffset: tpl.baseAttackSpeedOffset,
    plusLevel: clamp(Math.floor(plusLevel), 0, 9),
    bonuses: rollWeaponBonuses(rng),
    sockets: createEmptySockets(),
    icon: tpl.icon,
    classId: tpl.classId,
    weaponStyle: tpl.weaponStyle,
    isSpecialLv30: true,
    innateAvgDmg,
    innateSkillDmg,
  };
}

export function rollRandomLv30Weapon(
  classId?: ClassId,
  plusLevel = 0,
  rng: () => number = Math.random,
): WeaponItem {
  const pool: SpecialLv30TemplateId[] =
    classId === 'golge_kurye'
      ? ['black_leaf_daggers', 'bosphorus_moon']
      : classId === 'muneccim'
        ? ['ancient_copper_bell', 'bosphorus_moon']
        : classId === 'sarnic_buyulusu'
          ? ['bosphorus_moon', 'red_iron_yatagan']
          : ['bosphorus_moon', 'red_iron_yatagan', 'black_leaf_daggers', 'ancient_copper_bell'];
  const pick = pool[Math.floor(rng() * pool.length) % pool.length];
  return createSpecialLv30Weapon(pick, plusLevel, rng);
}
