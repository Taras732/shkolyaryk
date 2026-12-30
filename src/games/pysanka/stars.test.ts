import { describe, expect, it } from 'vitest';
import { pysankaStars } from './stars';

describe('pysanka: зірки прогресу', () => {
  it('порожня 0, частково, усі пояски — 5', () => {
    expect(pysankaStars([null, null, null, null, null])).toBe(0);
    expect(pysankaStars([1, null, 1, null, null])).toBe(2);
    expect(pysankaStars([1, 1, 1, 1, 1])).toBe(5);
  });
});
