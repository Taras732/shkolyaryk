import { describe, expect, it } from 'vitest';
import { computeStars, levelStars } from '../types';
import memoryPairs from './index';

describe('memory-pairs: поріг зірок', () => {
  it('поле рахується за кількістю пар, а не як один раунд', () => {
    for (const d of [1, 2, 3] as const) {
      const data = memoryPairs.generate(d, 'L0');
      expect(data.starRounds).toBe(data.rounds[0].payload.pairs);
    }
    const data = memoryPairs.generate(2, 'L0'); // 6 пар
    // 2 помилки на 6 парах — 2 зірки (раніше було б 1)
    expect(computeStars(2, data.starRounds!)).toBe(2);
    expect(computeStars(2, data.rounds.length)).toBe(1);
    expect(computeStars(0, data.starRounds!)).toBe(3);
  });

  it('оболонка бере поріг від starRounds, а без нього — від кількості раундів', () => {
    const data = memoryPairs.generate(2, 'L0'); // 6 пар, 1 раунд
    expect(levelStars(2, data)).toBe(2);
    expect(levelStars(2, { rounds: data.rounds })).toBe(1);
    expect(levelStars(0, data)).toBe(3);
  });
});
