import type { ComputedPlayerStats, PlayerState, Vec2 } from '../types/game';
import { getBiologistPermanentBonuses } from './biologist';
import { getAlignmentInfo } from './skillProgression';
import { getSocketBonuses } from './sockets';
import { getPlayerEffectModifiers } from './statusEffects';
import { getWeaponDamage, getWeaponGlowTier, getWeaponMag } from './upgrade';

export const COMBO_MULTIPLIERS = [1.0, 1.0, 1.15, 1.45] as const;
export const BASE_CRIT_MULTIPLIER = 2.0;
export const BASIC_ATTACK_RANGE = 3.2;
export const BASIC_ATTACK_HALF_ANGLE = Math.PI / 3; // 120 deg total cone
export const FOURTH_HIT_KNOCKBACK = 2.5;
export const BOSPHORUS_WIND_ATK_BONUS = 0.35;

export interface DamageInput {
  atk: number;
  def: number;
  avgDmgBonus: number;
  comboMult: number;
  isCrit: boolean;
}

export interface SkillDamageInput {
  primaryPower: number;
  skillMult: number;
  skillBonus: number;
  targetDef: number;
  armorPen?: number;
  isCrit: boolean;
}

export function calculateDamage(input: DamageInput): number {
  const critMult = input.isCrit ? BASE_CRIT_MULTIPLIER : 1.0;
  const raw = (input.atk * (1 + input.avgDmgBonus) - input.def * 0.65) * input.comboMult * critMult;
  return Math.max(1, Math.round(raw));
}

export function calculateSkillDamage(input: SkillDamageInput): number {
  const armorPen = Math.max(0, Math.min(1, input.armorPen ?? 0));
  const critMult = input.isCrit ? BASE_CRIT_MULTIPLIER : 1.0;
  const raw =
    (input.primaryPower * input.skillMult * (1 + input.skillBonus) -
      input.targetDef * (1 - armorPen) * 0.45) *
    critMult;
  return Math.max(1, Math.round(raw));
}

export function computeLifesteal(damageDealt: number, lifestealPct: number): number {
  if (damageDealt <= 0 || lifestealPct <= 0) return 0;
  return Math.max(1, Math.round(damageDealt * lifestealPct));
}

export function computeReflectDamage(incomingDamage: number, reflectPct: number): number {
  if (incomingDamage <= 0 || reflectPct <= 0) return 0;
  return Math.max(1, Math.round(incomingDamage * reflectPct));
}

export function applyDamageReduction(incomingDamage: number, reductionPct: number): number {
  if (incomingDamage <= 0) return 0;
  const clamped = Math.max(0, Math.min(0.85, reductionPct));
  return Math.max(1, Math.round(incomingDamage * (1 - clamped)));
}

export function rollCrit(critChance: number, rng: () => number = Math.random): boolean {
  return rng() < Math.max(0, Math.min(1, critChance));
}

export function isBackstabAngle(
  attackerPos: Vec2,
  targetPos: Vec2,
  targetRotationY: number,
  maxAngleDeg = 75,
): boolean {
  const backX = -Math.sin(targetRotationY);
  const backZ = -Math.cos(targetRotationY);
  const dx = attackerPos.x - targetPos.x;
  const dz = attackerPos.z - targetPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return true;
  const dot = (dx / dist) * backX + (dz / dist) * backZ;
  const angleDeg = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
  return angleDeg <= maxAngleDeg;
}

export function isInConeAoE(
  attackerPos: Vec2,
  attackerForward: Vec2,
  targetPos: Vec2,
  maxRange: number,
  halfAngleRad: number,
  targetRadius = 0,
): boolean {
  const dx = targetPos.x - attackerPos.x;
  const dz = targetPos.z - attackerPos.z;
  const distSq = dx * dx + dz * dz;
  const effectiveRange = maxRange + targetRadius;
  if (distSq > effectiveRange * effectiveRange) return false;
  const dist = Math.sqrt(distSq);
  if (dist < 0.001) return true;

  const fwdLen = Math.hypot(attackerForward.x, attackerForward.z);
  if (fwdLen < 0.0001) return true;

  const fx = attackerForward.x / fwdLen;
  const fz = attackerForward.z / fwdLen;
  const dot = (dx / dist) * fx + (dz / dist) * fz;
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
  return angle <= halfAngleRad;
}

export function computeKnockbackDisplacement(
  attackerPos: Vec2,
  targetPos: Vec2,
  distance: number,
): Vec2 {
  const dx = targetPos.x - attackerPos.x;
  const dz = targetPos.z - attackerPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.0001) return { x: 0, z: distance };
  return { x: (dx / dist) * distance, z: (dz / dist) * distance };
}

export function getXpToNextLevel(level: number): number {
  return Math.round(120 * Math.pow(level, 1.38));
}

export interface XpGainResult {
  level: number;
  xp: number;
  xpToNext: number;
  levelsGained: number;
  bonusMaxHp: number;
  bonusMaxSp: number;
  bonusAtk: number;
  bonusDef: number;
  bonusMag: number;
}

export function applyXpGain(level: number, currentXp: number, gain: number): XpGainResult {
  let lv = level;
  let xp = currentXp + Math.max(0, gain);
  let levelsGained = 0;

  while (xp >= getXpToNextLevel(lv)) {
    xp -= getXpToNextLevel(lv);
    lv += 1;
    levelsGained += 1;
  }

  return {
    level: lv,
    xp,
    xpToNext: getXpToNextLevel(lv),
    levelsGained,
    bonusMaxHp: levelsGained * 100,
    bonusMaxSp: levelsGained * 25,
    bonusAtk: levelsGained * 6,
    bonusDef: levelsGained * 3,
    bonusMag: levelsGained * 4,
  };
}

export function getPlayerTotalStats(player: PlayerState): ComputedPlayerStats {
  const weaponDamage = getWeaponDamage(player.equippedWeapon.baseAtk, player.equippedWeapon.plusLevel);
  const weaponMag = getWeaponMag(
    player.equippedWeapon.baseMag ?? Math.round(player.equippedWeapon.baseAtk * 0.45),
    player.equippedWeapon.plusLevel,
  );
  const bio = getBiologistPermanentBonuses(player.biologistStage ?? 0);
  const sock = getSocketBonuses(player.equippedWeapon, player.equippedArmor);
  const align = getAlignmentInfo(player.alignment ?? 0);

  const mag = player.baseMag + weaponMag + bio.magBonus;
  const mods = getPlayerEffectModifiers(player.activeEffects ?? [], mag);
  const legacyWind = player.bosphorusWindRemaining > 0 && mods.atkPctBonus === 0;
  const totalAtkPctBonus = mods.atkPctBonus + (legacyWind ? BOSPHORUS_WIND_ATK_BONUS : 0);

  const rawAtk = player.baseAtk + weaponDamage + mods.atkFlatBonus + bio.atkBonus;
  const atk = Math.round(rawAtk * (1 + totalAtkPctBonus));

  const horseMounted = Boolean(player.horse?.mounted);
  const rawDef = player.baseDef + player.equippedArmor.baseDef + sock.def + bio.defBonus;
  const def = Math.round(rawDef * (1 + mods.defPctBonus + (horseMounted ? 0.15 : 0)));

  const maxHp =
    player.maxHp +
    player.equippedWeapon.bonuses.maxHp +
    player.equippedArmor.bonusHp +
    sock.maxHp;
  const maxSp = player.maxSp;

  const critChance = Math.min(
    0.95,
    player.baseCritChance + player.equippedWeapon.bonuses.critChance + mods.critBonus + sock.critChance,
  );
  const innateAvg = (player.equippedWeapon.innateAvgDmg ?? 0) / 100;
  const innateSkill = (player.equippedWeapon.innateSkillDmg ?? 0) / 100;
  const avgDmgBonus = Number((player.equippedWeapon.bonuses.avgDamage + innateAvg).toFixed(4));
  const skillDmgBonus = Number(((player.equippedWeapon.bonuses.skillDamage ?? 0) + innateSkill).toFixed(4));

  const fishAspd = (player.aspdFishBuffRemaining ?? 0) > 0 ? 0.15 : 0;
  const fishSpeed = (player.moveSpeedBuffRemaining ?? 0) > 0 ? 0.15 : 0;
  const wpnAspdOffset = player.equippedWeapon.baseAttackSpeedOffset ?? 0;
  const attackSpeed = Number(
    Math.max(
      0.5,
      player.baseAttackSpeed +
        player.equippedWeapon.bonuses.attackSpeed +
        mods.aspdBonus +
        bio.attackSpeedBonus +
        fishAspd +
        wpnAspdOffset,
    ).toFixed(2),
  );
  const moveSpeed = Number(
    (1.0 + sock.moveSpeedBonus + bio.moveSpeedBonus + fishSpeed + (horseMounted ? 0.45 : 0)).toFixed(2),
  );
  const weaponGlow = getWeaponGlowTier(player.equippedWeapon.plusLevel);

  return {
    atk,
    mag,
    def,
    maxHp,
    maxSp,
    critChance,
    avgDmgBonus,
    skillDmgBonus,
    attackSpeed,
    moveSpeed,
    pierceChance: sock.pierceChance,
    monsterDmgBonus: sock.monsterDmgBonus,
    itemDropBonus: align.itemDropBonus,
    weaponDamage,
    weaponGlow,
    buffActive:
      player.bosphorusWindRemaining > 0 ||
      (player.activeEffects?.some((e) => e.kind === 'buff') ?? false),
    lifestealPct: mods.lifestealPct,
    reflectPct: mods.reflectPct,
    damageReductionPct: mods.damageReductionPct,
    isStealthed: mods.stealthed,
    stealthCritReady: player.stealthCritReady ?? false,
    isStunned: mods.stunned,
  };
}
