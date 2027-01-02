import { describe, expect, it } from 'vitest';
import { levelStars, unlockedAfter } from '../types';
import memoryPairs from './index';

describe('memory-pairs: поріг зірок', () => {
  it('поле рахується за кількістю пар, а не як один раунд', () => {
    for (const level of ['L0', 'L3'] as const) for (const d of [1, 2, 3] as const) {
      const data = memoryPairs.generate(d, level);
      expect(data.starRounds).toBe(data.rounds[0].payload.pairs);
    }
  });

  it.each([
    [4, 2, 4],
    [6, 3, 6],
    [8, 4, 8],
    [10, 5, 10],
  ])('%i пар: 3 зірки до %i помилок, 2 — до %i, далі 1', (pairs, three, two) => {
    const stars = (m: number) => levelStars(m, { rounds: [], starRounds: pairs });
    expect([0, three, three + 1, two, two + 1, 99].map(stars)).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('середній рівень школяра — 8 пар: 4 помилки відкривають складний, 5 — ні', () => {
    const data = memoryPairs.generate(2, 'L3');
    expect(data.starRounds).toBe(8);
    expect(unlockedAfter(2, levelStars(4, data), 2)).toBe(3);
    expect(unlockedAfter(2, levelStars(5, data), 2)).toBe(2);
  });

  it('звичайні ігри з раундами рахуються, як і раніше', () => {
    const rounds = memoryPairs.generate(1, 'L0').rounds;
    const five = Array.from({ length: 5 }, () => rounds[0]);
    expect([0, 1, 2, 3].map((m) => levelStars(m, { rounds: five }))).toEqual([3, 2, 2, 1]);
  });
});
