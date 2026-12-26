import { ITEMS } from '../data';
import type { ItemCategory, ItemDef, ItemId, Language, PlayerStats } from '../types';

export const CATEGORY_LABELS: Record<ItemCategory, Record<Language, string>> = {
  resources: { uz: 'Resurslar', en: 'Resources' },
  food: { uz: 'Oziq-ovqat', en: 'Food' },
  materials: { uz: 'Materiallar', en: 'Materials' },
  tools: { uz: 'Asboblar', en: 'Tools' },
  special: { uz: 'Maxsus buyum', en: 'Special' },
};

export function getItemDef(itemId: ItemId): ItemDef {
  return ITEMS[itemId];
}

export function getCategoryLabel(category: ItemCategory, lang: Language): string {
  return CATEGORY_LABELS[category]?.[lang] || category;
}

/**
 * Checks whether consuming a food or water item would actually restore at least
 * one relevant statistic, preventing accidental wasted consumption when full.
 */
export function canConsumeItem(
  itemId: ItemId,
  stats: PlayerStats
): { ok: boolean; reason?: Record<Language, string> } {
  const def = ITEMS[itemId];
  if (!def || (def.usable !== 'eat' && def.usable !== 'drink')) {
    return { ok: true };
  }

  const restoresHunger = Boolean(def.restoreHunger && stats.hunger < 99.5);
  const restoresThirst = Boolean(def.restoreThirst && stats.thirst < 99.5);
  const restoresHealth = Boolean(def.restoreHealth && stats.health < 99.5);
  const restoresEnergy = Boolean(def.restoreEnergy && stats.energy < 99.5);

  if (restoresHunger || restoresThirst || restoresHealth || restoresEnergy) {
    return { ok: true };
  }

  if (def.usable === 'drink') {
    return {
      ok: false,
      reason: { uz: 'Chanqog‘ingiz allaqachon qongan', en: 'Thirst is already full' },
    };
  }
  return {
    ok: false,
    reason: { uz: 'Qorningiz allaqachon to‘q', en: 'You are already full' },
  };
}

export function getConsumeSummary(itemId: ItemId, lang: Language): string[] {
  const def = ITEMS[itemId];
  if (!def) return [];
  const parts: string[] = [];
  if (def.restoreHealth) parts.push(`${lang === 'uz' ? 'Salomatlik' : 'Health'} +${def.restoreHealth}`);
  if (def.restoreHunger) parts.push(`${lang === 'uz' ? 'Ochlik' : 'Hunger'} +${def.restoreHunger}`);
  if (def.restoreThirst) parts.push(`${lang === 'uz' ? 'Chanqoq' : 'Thirst'} +${def.restoreThirst}`);
  if (def.restoreEnergy) parts.push(`${lang === 'uz' ? 'Energiya' : 'Energy'} +${def.restoreEnergy}`);
  return parts;
}
