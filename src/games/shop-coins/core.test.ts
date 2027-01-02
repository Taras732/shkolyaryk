import { describe, expect, it } from 'vitest';
import { fewest, makeTasks } from './core';
import type { ClassLevel } from '../types';

const most = (cls: ClassLevel, d: 1 | 2 | 3) =>
  Math.max(...Array.from({ length: 300 }, () => makeTasks(d, cls, 4)).flat().map((t) => t.price));

describe('shop-coins: ціни за віком', () => {
  it('дошкілля до 20, 1–2 клас до 100, 3 клас — і понад 100', () => {
    for (const d of [1, 2, 3] as const) {
      expect(most('preschool', d)).toBeLessThanOrEqual(20);
      expect(most('grade1', d)).toBeLessThanOrEqual(100);
      expect(most('grade2', d)).toBeLessThanOrEqual(100);
    }
    expect(most('grade3', 3)).toBeGreaterThan(100);
  });

  it('кожну ціну можна набрати й на прилавку вистачає місця (18 монет)', () => {
    for (const cls of ['preschool', 'grade1', 'grade3'] as const) for (const d of [1, 2, 3] as const) {
      for (const t of Array.from({ length: 300 }, () => makeTasks(d, cls, 4)).flat()) {
        const c = fewest(t.price, t.money);
        expect(c.reduce((a, b) => a + b, 0)).toBe(t.price);
        expect(c.length).toBeLessThanOrEqual(18);
      }
    }
  });
});
