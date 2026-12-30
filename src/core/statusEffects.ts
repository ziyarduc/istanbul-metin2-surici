import type { ActiveStatusEffect, StatusEffectType } from '../types/game';

export interface StatusTickEvent {
  type: StatusEffectType;
  damage: number;
  ignoresDef: boolean;
  label: string;
}

export interface PlayerEffectModifiers {
  atkFlatBonus: number;
  atkPctBonus: number;
  defPctBonus: number;
  critBonus: number;
  aspdBonus: number;
  lifestealPct: number;
  reflectPct: number;
  damageReductionPct: number;
  stealthed: boolean;
  stunned: boolean;
}

/**
 * Adds or refreshes a status effect by its type.
 */
export function applyStatusEffect(
  effects: ActiveStatusEffect[],
  incoming: ActiveStatusEffect,
): ActiveStatusEffect[] {
  const next = effects.filter((e) => e.type !== incoming.type);
  next.push({
    ...incoming,
    tickTimer: incoming.tickInterval ?? incoming.tickTimer,
  });
  return next;
}

export function removeStatusEffect(
  effects: ActiveStatusEffect[],
  type: StatusEffectType,
): ActiveStatusEffect[] {
  return effects.filter((e) => e.type !== type);
}

/**
 * Advances durations and fires DoT events (Poison & Burn).
 * - Poison: every 2s for 10s, ignores defense: 4% MaxHP normal mob, 1.5% MaxHP boss/Metin.
 * - Burn: every 1s for 6s, 0.35 * caster MAG.
 */
export function tickStatusEffects(
  effects: ActiveStatusEffect[],
  dt: number,
  targetMaxHp: number,
): { effects: ActiveStatusEffect[]; ticks: StatusTickEvent[] } {
  const updated: ActiveStatusEffect[] = [];
  const ticks: StatusTickEvent[] = [];

  for (const eff of effects) {
    const remaining = eff.remaining - dt;
    let tickTimer = eff.tickTimer;

    if (eff.tickInterval && tickTimer !== undefined) {
      tickTimer -= dt;
      while (tickTimer <= 0 && remaining + eff.tickInterval > 0) {
        tickTimer += eff.tickInterval;
        if (eff.type === 'poison') {
          const pct = eff.isBossOrMetin ? 0.015 : 0.04;
          const dmg = Math.max(1, Math.round(targetMaxHp * pct));
          ticks.push({
            type: 'poison',
            damage: dmg,
            ignoresDef: true,
            label: `ZEHİR ${dmg}`,
          });
        } else if (eff.type === 'burn') {
          const magPower = eff.value ?? 20;
          const dmg = Math.max(1, Math.round(magPower * 0.35));
          ticks.push({
            type: 'burn',
            damage: dmg,
            ignoresDef: true,
            label: `YANMA ${dmg}`,
          });
        }
      }
    }

    if (remaining > 0) {
      updated.push({
        ...eff,
        remaining,
        tickTimer,
      });
    }
  }

  return { effects: updated, ticks };
}

export function getPlayerEffectModifiers(
  effects: ActiveStatusEffect[],
  currentMag: number,
): PlayerEffectModifiers {
  const mods: PlayerEffectModifiers = {
    atkFlatBonus: 0,
    atkPctBonus: 0,
    defPctBonus: 0,
    critBonus: 0,
    aspdBonus: 0,
    lifestealPct: 0,
    reflectPct: 0,
    damageReductionPct: 0,
    stealthed: false,
    stunned: false,
  };

  for (const e of effects) {
    switch (e.type) {
      case 'bosphorus_wind':
        mods.atkPctBonus += 0.35;
        break;
      case 'smoke_veil':
        mods.stealthed = true;
        break;
      case 'cistern_flame':
        mods.atkFlatBonus += Math.round(currentMag * 0.4);
        mods.lifestealPct += 0.12;
        break;
      case 'wall_shield':
        mods.defPctBonus += 0.35;
        mods.reflectPct += 0.15;
        break;
      case 'nazar_shield':
        mods.damageReductionPct += 0.28;
        break;
      case 'blessing_buff':
        mods.critBonus += 0.22;
        mods.aspdBonus += 0.12;
        break;
      case 'stun':
        mods.stunned = true;
        break;
      default:
        break;
    }
  }

  mods.damageReductionPct = Math.min(0.75, mods.damageReductionPct);
  return mods;
}

export function getMobSpeedMultiplier(effects: ActiveStatusEffect[]): number {
  let mult = 1.0;
  for (const e of effects) {
    if (e.type === 'stun') return 0;
    if (e.type === 'slow') {
      mult = Math.min(mult, 1 - (e.value ?? 0.25));
    }
  }
  return mult;
}
