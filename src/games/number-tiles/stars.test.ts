import { describe, expect, it } from 'vitest';
import { tilesStars } from './stars';

describe('number-tiles: зірки прогресу', () => {
  it('усе на місці — 0, половина — 3, порожнє поле — 5', () => {
    expect(tilesStars(20, 20)).toBe(0);
    expect(tilesStars(20, 10)).toBe(3);
    expect(tilesStars(20, 0)).toBe(5);
  });
});
