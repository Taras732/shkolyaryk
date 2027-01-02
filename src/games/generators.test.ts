import { describe, expect, it } from 'vitest';
import { gamesForClass } from './registry';
import { CLASS_LEVELS, classToProfileLevel, type ClassLevel } from './types';

/**
 * Завдання всіх ігор за віком: по 200 раундів на гру, клас і рівень.
 * Межі чисел: дошкілля до 10 (рівень 3 до 20), 1–2 клас до 100, 3 клас до 1000, 4 клас без межі.
 */
const limit = (cl: ClassLevel, d: number) =>
  cl === 'preschool' ? (d === 3 ? 20 : 10) : cl === 'grade1' || cl === 'grade2' ? 100 : cl === 'grade3' ? 1000 : Infinity;

/** Не числа завдання: час у хвилинах від півночі, розміри малюнка, стіни лабіринту; цифри, які читають по одній. */
const NOT_A_NUMBER = new Set(['clock-set', 'shop-time', 'gears', 'pz-maze', 'digit-span', 'reverse-sequence']);

/** Свідомо більші числа — рішення власника (docs/night/games-9.md). Тут лише стеля, щоб не виросли ще. */
const OWNER: Record<string, number> = {
  'pz-share|preschool': 23,
  'logic-sequences|preschool': 15,
  'measures|grade1': 170,
  'measures|grade2': 9000,
  'measures|grade3': 9000,
  'money-basics|grade2': 500,
  'money-basics|grade3': 3000,
  'window-ops|grade2': 198,
  'numbers-1000|grade3': 9990,
};

function numbers(x: unknown): number[] {
  if (typeof x === 'number') return [x];
  if (typeof x === 'string') return [...x.matchAll(/(?<![#\w])\d+/g)].map((m) => Number(m[0]));
  if (x && typeof x === 'object') return Object.values(x).flatMap(numbers);
  return [];
}
/** Варіант і відповідь буває записано по-різному: рядком, списком або обʼєктом з полем-відповіддю. */
const same = (option: unknown, answer: unknown) => {
  const a = typeof answer === 'string' ? answer : JSON.stringify(answer);
  return String(option) === String(answer) || JSON.stringify(option) === a || (Array.isArray(option) && option.join('') === a)
    || (!!option && typeof option === 'object' && !Array.isArray(option) && Object.values(option).includes(answer));
};

const CASES = CLASS_LEVELS.flatMap((cl) => gamesForClass(cl).map((g) => [g.id, cl, g] as const));

describe('завдання за віком', () => {
  it.each(CASES)('%s, %s', (id, cl, g) => {
    for (const d of [1, 2, 3] as const) {
      const top = Math.max(limit(cl, d), OWNER[`${id}|${cl}`] ?? 0);
      for (let n = 0; n < 200;) {
        const { rounds } = g.generate(d, classToProfileLevel(cl), cl);
        expect(rounds.length).toBeGreaterThan(0);
        n += rounds.length;
        for (const r of rounds) {
          const where = `рівень ${d}: ${JSON.stringify(r.payload).slice(0, 200)}`;
          if (!NOT_A_NUMBER.has(id)) expect(Math.max(0, ...numbers(r.payload), ...numbers(r.answer)), where).toBeLessThanOrEqual(top);
          const { options } = r.payload as { options?: unknown };
          if (!Array.isArray(options)) continue;
          expect(new Set(options.map((o) => JSON.stringify(o))).size, `варіанти повторюються, ${where}`).toBe(options.length);
          // «Форми»: варіант — код фігури, відповідь — її назва
          if (id !== 'shapes') expect(options.filter((o) => same(o, r.answer)).length, `рівно одна правильна відповідь, ${where}`).toBe(1);
        }
      }
    }
  });
});
