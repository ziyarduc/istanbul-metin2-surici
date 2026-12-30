import type { ClassDefinition, ClassId, SkillDefinition, WeaponItem } from '../types/game';
import {
  createCisternBlade,
  createCopperBell,
  createMoonlightYatagan,
  createShadowDaggers,
  rollWeaponBonuses,
} from './upgrade';

export const CLASS_ORDER: ClassId[] = [
  'kabadayi',
  'golge_kurye',
  'sarnic_buyulusu',
  'muneccim',
];

export const CLASS_DEFINITIONS: Record<ClassId, ClassDefinition> = {
  kabadayi: {
    id: 'kabadayi',
    name: 'Kabadayı',
    archetype: 'Savaşçı',
    role: 'Yakın Dövüş & Dayanıklı Ön Cephe',
    weaponLabel: 'Dolunay Yatağanı',
    weaponStyle: 'yatagan',
    icon: '⚔️',
    accentColor: '#f5b041',
    coatColor: 0x1e2b3c,
    sashColor: 0xa62626,
    baseAtk: 24,
    baseMag: 10,
    baseDef: 12,
    baseCritChance: 0.1,
    baseAttackSpeed: 1.0,
    maxHp: 650,
    maxSp: 220,
    attackRange: 3.2,
    attackHalfAngle: Math.PI / 3, // 120 deg
    isRanged: false,
    aoeOnThird: false,
    skills: [
      {
        id: 'bosphorus_wind',
        classId: 'kabadayi',
        key: '1',
        name: 'Boğaz Rüzgârı',
        icon: '🌬️',
        spCost: 30,
        cooldown: 34,
        description: '30 sn boyunca saldırı gücünü +%35 artırır.',
      },
      {
        id: 'bazaar_whirl',
        classId: 'kabadayi',
        key: '2',
        name: 'Çarşı Dönüşü',
        icon: '🌀',
        spCost: 35,
        cooldown: 7,
        description: '360° 4.5m yarıçaplı yüksek hasarlı dönüş saldırısı.',
      },
      {
        id: 'triple_slash',
        classId: 'kabadayi',
        key: '3',
        name: 'Üç Yönlü Kesme',
        icon: '⚔️',
        spCost: 28,
        cooldown: 5.5,
        description: 'Öne doğru 3 hızlı ardışık darbe indirir.',
      },
      {
        id: 'dash_stun',
        classId: 'kabadayi',
        key: '4',
        name: 'Hamle',
        icon: '⚡',
        spCost: 24,
        cooldown: 6.5,
        description: 'İleri atılır ve çarptığı düşmanları 1.5 sn sersemletir.',
      },
    ],
  },
  golge_kurye: {
    id: 'golge_kurye',
    name: 'Gölge Kurye',
    archetype: 'Ninja',
    role: 'Yüksek Hız, Görünmezlik & Zehir Suikastçısı',
    weaponLabel: 'Gölge Hançeri (Çift)',
    weaponStyle: 'daggers',
    icon: '🗡️',
    accentColor: '#58d68d',
    coatColor: 0x162421,
    sashColor: 0x2ecc71,
    baseAtk: 26,
    baseMag: 12,
    baseDef: 9,
    baseCritChance: 0.18,
    baseAttackSpeed: 1.35,
    maxHp: 560,
    maxSp: 240,
    attackRange: 2.4,
    attackHalfAngle: (95 * Math.PI) / 360, // 95 deg total
    isRanged: false,
    aoeOnThird: false,
    skills: [
      {
        id: 'smoke_veil',
        classId: 'golge_kurye',
        key: '1',
        name: 'Sis Perdesi',
        icon: '💨',
        spCost: 25,
        cooldown: 18,
        description: '8 sn yarı saydam görünmezlik, aggro sıfırlar; ilk vuruş 1.8x hasar.',
      },
      {
        id: 'assassinate',
        classId: 'golge_kurye',
        key: '2',
        name: 'Suikast',
        icon: '🩸',
        spCost: 30,
        cooldown: 10,
        description: 'Hedefin 1.5m arkasına atılır, 2.6x ATK (sırt açısı ±75° ise x1.4 ek).',
      },
      {
        id: 'blade_spin',
        classId: 'golge_kurye',
        key: '3',
        name: 'Bıçak Çevirme',
        icon: '🌪️',
        spCost: 35,
        cooldown: 12,
        description: '5m ileri dönerek kayar, yolundaki düşmanlara 3 x 0.95x ATK.',
      },
      {
        id: 'poison_cloud',
        classId: 'golge_kurye',
        key: '4',
        name: 'Zehirli Bulut',
        icon: '☠️',
        spCost: 35,
        cooldown: 14,
        description: '4.5m konik bulut (1.4x ATK) + 10 sn savunma yok sayan zehir DoT.',
      },
    ],
  },
  sarnic_buyulusu: {
    id: 'sarnic_buyulusu',
    name: 'Sarnıç Büyülüsü',
    archetype: 'Sura',
    role: 'Hibrit Kılıç Büyücüsü, Lifesteal & Yansıtma',
    weaponLabel: 'Sarnıç Kılıcı',
    weaponStyle: 'aura_sword',
    icon: '🔮',
    accentColor: '#c39bd3',
    coatColor: 0x26142e,
    sashColor: 0xa52a4a,
    baseAtk: 22,
    baseMag: 28,
    baseDef: 11,
    baseCritChance: 0.1,
    baseAttackSpeed: 1.05,
    maxHp: 620,
    maxSp: 280,
    attackRange: 3.0,
    attackHalfAngle: (110 * Math.PI) / 360, // 110 deg total
    isRanged: false,
    aoeOnThird: false,
    skills: [
      {
        id: 'cistern_flame',
        classId: 'sarnic_buyulusu',
        key: '1',
        name: 'Sarnıç Alevi',
        icon: '🔥',
        spCost: 40,
        cooldown: 20,
        description: '35 sn +0.40×MAG saldırı ve temel vuruşlarda %12 can çalma.',
      },
      {
        id: 'wall_shield',
        classId: 'sarnic_buyulusu',
        key: '2',
        name: 'Sur Kalkanı',
        icon: '🛡️',
        spCost: 35,
        cooldown: 25,
        description: '35 sn +%35 DEF ve alınan yakın hasarın %15 yansıtması.',
      },
      {
        id: 'finger_strike',
        classId: 'sarnic_buyulusu',
        key: '3',
        name: 'Parmak Darbesi',
        icon: '💥',
        spCost: 30,
        cooldown: 9,
        description: '5.5m delici ışın: 2.3x hibrit güç, %50 zırh delme, +%20 kritik.',
      },
      {
        id: 'cistern_vortex',
        classId: 'sarnic_buyulusu',
        key: '4',
        name: 'Sarnıç Hortumu',
        icon: '🌊',
        spCost: 40,
        cooldown: 13,
        description: '5.0m AoE girdap (2.1x hibrit güç, 4 sn %25 yavaşlatma).',
      },
    ],
  },
  muneccim: {
    id: 'muneccim',
    name: 'Müneccim',
    archetype: 'Şaman',
    role: 'Menzilli Büyü, Destek Kalkanları & Yanma DoT',
    weaponLabel: 'Bakır Çan / Asa',
    weaponStyle: 'bell_staff',
    icon: '🔔',
    accentColor: '#48c9b0',
    coatColor: 0x133840,
    sashColor: 0xd4af37,
    baseAtk: 16,
    baseMag: 34,
    baseDef: 9,
    baseCritChance: 0.12,
    baseAttackSpeed: 1.1,
    maxHp: 580,
    maxSp: 320,
    attackRange: 7.5,
    attackHalfAngle: Math.PI / 5,
    isRanged: true,
    aoeOnThird: true,
    skills: [
      {
        id: 'nazar_shield',
        classId: 'muneccim',
        key: '1',
        name: 'Nazar Kalkanı',
        icon: '🧿',
        spCost: 35,
        cooldown: 25,
        description: '45 sn alınan tüm hasarı %28 azaltan turkuaz/altın halka.',
      },
      {
        id: 'blessing_buff',
        classId: 'muneccim',
        key: '2',
        name: 'Bereket',
        icon: '✨',
        spCost: 35,
        cooldown: 25,
        description: '45 sn boyunca +%22 kritik şansı ve +%12 saldırı hızı.',
      },
      {
        id: 'bosphorus_roar',
        classId: 'muneccim',
        key: '3',
        name: 'Boğaz Kükremesi',
        icon: '🐉',
        spCost: 40,
        cooldown: 12,
        description: '6.0m ateş halkası (2.2x MAG) + 6 sn saniyede 0.35×MAG yanma DoT.',
      },
      {
        id: 'lightning_incense',
        classId: 'muneccim',
        key: '4',
        name: 'Şimşek ve Tütsü',
        icon: '🌩️',
        spCost: 45,
        cooldown: 14,
        description: '3.5m yıldırım (1.9x MAG, 1.5 sn stun) + %22 MaxHP iyileştirme.',
      },
    ],
  },
};

export const ALL_SKILLS: SkillDefinition[] = CLASS_ORDER.flatMap(
  (cid) => CLASS_DEFINITIONS[cid].skills,
);

export function getClassSkills(classId: ClassId): SkillDefinition[] {
  return CLASS_DEFINITIONS[classId].skills;
}

export function createClassStarterWeapon(classId: ClassId, plusLevel = 0): WeaponItem {
  switch (classId) {
    case 'golge_kurye':
      return createShadowDaggers(plusLevel);
    case 'sarnic_buyulusu':
      return createCisternBlade(plusLevel);
    case 'muneccim':
      return createCopperBell(plusLevel);
    case 'kabadayi':
    default:
      return createMoonlightYatagan(plusLevel);
  }
}

export function createMedusaRewardWeapon(classId: ClassId): WeaponItem {
  const plusLevel = Math.random() < 0.5 ? 3 : 4;
  const bonuses = rollWeaponBonuses();
  // Elevate boss reward bonuses nicely
  bonuses.avgDamage = Math.max(bonuses.avgDamage, 0.2);
  bonuses.skillDamage = Math.max(bonuses.skillDamage ?? 0.1, 0.12);
  switch (classId) {
    case 'golge_kurye':
      return {
        id: `wpn_medusa_daggers_${Date.now()}`,
        kind: 'weapon',
        templateId: 'medusa_daggers',
        name: 'Gorgon Hançerleri',
        baseAtk: 56,
        baseMag: 22,
        plusLevel,
        bonuses,
        icon: '🗡️',
        classId: 'golge_kurye',
        weaponStyle: 'daggers',
      };
    case 'sarnic_buyulusu':
      return {
        id: `wpn_medusa_blade_${Date.now()}`,
        kind: 'weapon',
        templateId: 'medusa_blade',
        name: 'Medusa Aura Kılıcı',
        baseAtk: 54,
        baseMag: 58,
        plusLevel,
        bonuses,
        icon: '🔮',
        classId: 'sarnic_buyulusu',
        weaponStyle: 'aura_sword',
      };
    case 'muneccim':
      return {
        id: `wpn_medusa_bell_${Date.now()}`,
        kind: 'weapon',
        templateId: 'medusa_bell',
        name: 'Ters Sarnıç Asası',
        baseAtk: 38,
        baseMag: 68,
        plusLevel,
        bonuses,
        icon: '🔔',
        classId: 'muneccim',
        weaponStyle: 'bell_staff',
      };
    case 'kabadayi':
    default:
      return {
        id: `wpn_medusa_yatagan_${Date.now()}`,
        kind: 'weapon',
        templateId: 'medusa_yatagan',
        name: 'Gorgon Yatağanı',
        baseAtk: 62,
        baseMag: 18,
        plusLevel,
        bonuses,
        icon: '⚔️',
        classId: 'kabadayi',
        weaponStyle: 'yatagan',
      };
  }
}
