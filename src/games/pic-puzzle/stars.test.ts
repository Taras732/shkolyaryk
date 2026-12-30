import { describe, expect, it } from 'vitest';
import { puzzleStars } from './core';

describe('pic-puzzle: зірки прогресу', () => {
  it('до першого ходу 0, навіть якщо шматки випадково на місці', () => {
    expect(puzzleStars([0, 2, 1, 3], 0)).toBe(0);
  });
  it('після ходу — частка на місці, не більше 4; складено — 5', () => {
    expect(puzzleStars([0, 2, 1, 3], 1)).toBe(Math.min(4, 3));
    expect(puzzleStars([0, 1, 3, 2], 1)).toBe(3);
    expect(puzzleStars([0, 1, 2, 3], 3)).toBe(5);
  });
});
