import { describe, expect, it } from 'vitest';
import { magicStars } from './core';

const puzzle = [[2, null, 4], [null, 5, null], [6, 1, null]];

describe('magic-square: зірки прогресу', () => {
  it('підказки не рахуються: на початку 0', () => {
    expect(magicStars(puzzle, puzzle)).toBe(0);
  });
  it('росте з кожною клітинкою, у кінці 5', () => {
    expect(magicStars(puzzle, [[2, 9, 4], [null, 5, null], [6, 1, null]])).toBe(1);
    expect(magicStars(puzzle, [[2, 9, 4], [7, 5, null], [6, 1, null]])).toBe(3);
    expect(magicStars(puzzle, [[2, 9, 4], [7, 5, 3], [6, 1, 8]])).toBe(5);
  });
});
