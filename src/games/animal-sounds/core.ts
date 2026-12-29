import type { Difficulty } from '../types';

/** Звірятка зі схожим звучанням: на «складно» їх ставимо поруч, щоб довелось слухати уважно. */
export const SIMILAR: string[][] = [['cat', 'mouse'], ['dog', 'pig'], ['cow', 'horse'], ['cyc_hen', 'frog']];

export const optionCount = (d: Difficulty): number => (d === 1 ? 3 : 4);

/**
 * Варіанти відповіді: 1 — 3 звірятка; 2 — 4 будь-яких; 3 — 4, і схожий за звуком «сусід» обовʼязково серед них.
 * `others` — решта звірят у випадковому порядку (вже перемішана).
 */
export function pickOptions(target: string, others: string[], d: Difficulty): string[] {
  const n = optionCount(d);
  const pool = others.filter((x) => x !== target);
  if (d === 3) {
    const twin = SIMILAR.find((g) => g.includes(target))?.find((x) => x !== target);
    if (twin && pool.includes(twin)) return [target, twin, ...pool.filter((x) => x !== twin).slice(0, n - 2)];
  }
  return [target, ...pool.slice(0, n - 1)];
}
