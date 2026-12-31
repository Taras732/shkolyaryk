import { fiveOf } from '../shared/preschool';

/**
 * Зірки прогресу: скільки місць (голова, очі, шия…) уже вдягнено з тих, що дають речі на екрані.
 * `outfit` — місце → річ (збережене вбрання), `shown` — річ на екрані → її місце.
 * Річ, якої вже нема серед показаних (старе збережене вбрання), не рахується.
 */
export function dressStars(outfit: Partial<Record<string, string>>, shown: Record<string, string>): number {
  const slots = new Set(Object.values(shown)).size;
  const worn = Object.entries(outfit).filter(([slot, id]) => id !== undefined && shown[id] === slot).length;
  return fiveOf(worn, slots);
}

/** Що малювати на звірятку: лише речі, показані на екрані (ті, що в `shown`), і лише на своєму місці. Решта збереженого лишається в пам'яті. */
export function visibleOutfit(outfit: Partial<Record<string, string>>, shown: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [slot, id] of Object.entries(outfit)) if (id !== undefined && shown[id] === slot) out[slot] = id;
  return out;
}
