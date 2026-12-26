import type { Language, PlayerStats } from '../types';

export const SURVIVAL_CONFIG = {
  // Per-second base drain rates during normal play
  hungerDrainPerSec: 0.24,
  thirstDrainPerSec: 0.31,
  energyBaseDrainPerSec: 0.14,
  energyRunDrainPerSec: 0.36,
  energySwimDrainPerSec: 0.42,
  staminaRunDrainPerSec: 17.5,
  staminaSwimDrainPerSec: 6.5,
  staminaJumpCost: 11,
  staminaRegenIdlePerSec: 26,
  staminaRegenWalkPerSec: 13,
  // Low hunger slows energy/stamina regeneration
  lowHungerThreshold: 25,
  lowThirstThreshold: 25,
  lowEnergyThreshold: 20,
  lowHealthThreshold: 30,
  criticalThreshold: 10,
  // Health effects
  starvationDamagePerSec: 1.0,
  dehydrationDamagePerSec: 1.25,
  healthyRegenPerSec: 0.7,
  campfireHealPerSec: 1.4,
  campfireEnergyPerSec: 1.8,
  // Collection cooldown in seconds
  collectCooldownSec: 0.4,
  // Warning toast cooldown per stat in seconds
  warningCooldownSec: 28,
} as const;

export interface SurvivalWarning {
  stat: keyof PlayerStats;
  message: string;
}

export interface SurvivalTickContext {
  dt: number;
  isRunning: boolean;
  isMoving: boolean;
  isSwimming: boolean;
  nearCampfire: boolean;
  nearShelter: boolean;
  language: Language;
  warningTimers: Record<keyof PlayerStats, number>;
}

export const SURVIVAL_MESSAGES: Record<keyof PlayerStats, Record<Language, string>> = {
  hunger: { uz: 'Qorning ochmoqda!', en: 'You are getting hungry!' },
  thirst: { uz: 'Suv ichishing kerak!', en: 'You need to drink water!' },
  energy: { uz: 'Dam olish vaqti!', en: 'Time to rest!' },
  health: { uz: 'Sog‘lig‘ingni ehtiyot qil!', en: 'Watch your health!' },
  stamina: { uz: 'Chidamlilik tugamoqda!', en: 'Low stamina!' },
};

/**
 * Pure survival tick calculation updating all five player statistics smoothly
 * and returning any warning notifications whose cooldown has elapsed.
 */
export function tickSurvival(stats: PlayerStats, ctx: SurvivalTickContext): SurvivalWarning[] {
  const { dt, isRunning, isMoving, isSwimming, nearCampfire, nearShelter, language, warningTimers } = ctx;
  const cfg = SURVIVAL_CONFIG;

  // Hunger & thirst decrease gradually over game time
  const activityMult = isRunning ? 1.35 : isSwimming ? 1.45 : isMoving ? 1.12 : 0.75;
  stats.hunger = Math.max(0, stats.hunger - cfg.hungerDrainPerSec * activityMult * dt);
  stats.thirst = Math.max(0, stats.thirst - cfg.thirstDrainPerSec * activityMult * dt);

  // Energy decreases with demanding activity, slowly recovers near campfire/shelter while idle
  if (isRunning) {
    stats.energy = Math.max(0, stats.energy - cfg.energyRunDrainPerSec * dt);
  } else if (isSwimming) {
    stats.energy = Math.max(0, stats.energy - cfg.energySwimDrainPerSec * dt);
  } else if (!isMoving && (nearCampfire || nearShelter)) {
    const hungerFactor = stats.hunger < cfg.lowHungerThreshold ? 0.35 : 1.0;
    stats.energy = Math.min(100, stats.energy + cfg.campfireEnergyPerSec * hungerFactor * dt);
  } else if (isMoving) {
    stats.energy = Math.max(0, stats.energy - cfg.energyBaseDrainPerSec * dt);
  } else {
    // Gentle resting energy recovery when well-fed
    const restRecovery = stats.hunger > 45 && stats.thirst > 45 ? 0.45 : 0;
    stats.energy = Math.min(100, stats.energy + restRecovery * dt);
  }

  // Stamina drain and recovery (affected by low hunger/energy)
  const fatiguePenalty =
    (stats.hunger < cfg.lowHungerThreshold ? 0.6 : 1.0) *
    (stats.energy < cfg.lowEnergyThreshold ? 0.65 : 1.0);

  if (isRunning) {
    stats.stamina = Math.max(0, stats.stamina - cfg.staminaRunDrainPerSec * dt);
  } else if (isSwimming && isMoving) {
    stats.stamina = Math.max(0, stats.stamina - cfg.staminaSwimDrainPerSec * dt);
  } else {
    const regen = isMoving ? cfg.staminaRegenWalkPerSec : cfg.staminaRegenIdlePerSec;
    stats.stamina = Math.min(100, stats.stamina + regen * fatiguePenalty * dt);
  }

  // Health responds to survival needs and camp warmth
  if (stats.hunger <= cfg.criticalThreshold) {
    stats.health = Math.max(5, stats.health - cfg.starvationDamagePerSec * dt);
  }
  if (stats.thirst <= cfg.criticalThreshold) {
    stats.health = Math.max(5, stats.health - cfg.dehydrationDamagePerSec * dt);
  }
  if (
    stats.hunger > cfg.criticalThreshold &&
    stats.thirst > cfg.criticalThreshold
  ) {
    if (nearCampfire && !isMoving) {
      stats.health = Math.min(100, stats.health + cfg.campfireHealPerSec * dt);
    } else if (stats.hunger > 55 && stats.thirst > 55 && stats.energy > 35) {
      stats.health = Math.min(100, stats.health + cfg.healthyRegenPerSec * dt);
    }
  }

  // Tick warning cooldown timers
  (Object.keys(warningTimers) as (keyof PlayerStats)[]).forEach((k) => {
    warningTimers[k] = Math.max(0, warningTimers[k] - dt);
  });

  const warnings: SurvivalWarning[] = [];
  const checkWarn = (stat: keyof PlayerStats, threshold: number) => {
    if (stats[stat] <= threshold && warningTimers[stat] <= 0) {
      warningTimers[stat] = cfg.warningCooldownSec;
      warnings.push({ stat, message: SURVIVAL_MESSAGES[stat][language] });
    }
  };

  checkWarn('health', cfg.lowHealthThreshold);
  checkWarn('hunger', cfg.lowHungerThreshold);
  checkWarn('thirst', cfg.lowThirstThreshold);
  checkWarn('energy', cfg.lowEnergyThreshold);

  return warnings;
}

export function getStatBarColor(stat: keyof PlayerStats, value: number): string {
  if (value <= 20) return '#ef4444';
  if (value <= 40) return '#f59e0b';
  switch (stat) {
    case 'health':
      return '#22c55e';
    case 'hunger':
      return '#fb923c';
    case 'thirst':
      return '#38bdf8';
    case 'energy':
      return '#facc15';
    case 'stamina':
      return '#34d399';
  }
}
