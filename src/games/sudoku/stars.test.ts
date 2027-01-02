import { describe, expect, it } from 'vitest';
import { filledStars } from '../shared/preschool';
import type { Cell } from './core';

const puzzle: Cell[][] = [[1, null, null, null], [null, null, 3, null], [null, 4, null, null], [null, null, null, 2]];
describe('sudoku: зірки прогресу', () => {
  it('без ходів 0; частина — частково; усі порожні заповнено — 5', () => {
    expect(filledStars(puzzle, puzzle)).toBe(0);
    const part = puzzle.map((r) => [...r]);
    part[0][1] = 2; part[0][2] = 4; part[0][3] = 3; part[1][0] = 4; // 4 з 12
    expect(filledStars(puzzle, part)).toBe(2);
    const full = puzzle.map((r) => r.map((v) => v ?? 1));
    expect(filledStars(puzzle, full)).toBe(5);
  });
});
