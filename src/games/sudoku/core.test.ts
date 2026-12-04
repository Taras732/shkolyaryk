import { describe, expect, it } from 'vitest';
import sudoku from './index';
import { countSolutions, type Size } from './core';

describe('sudoku: поле має єдиний розв\'язок', () => {
  for (const d of [1, 2, 3] as const) {
    it(`рівень ${d}: 200 полів, жодного з двома розв'язками`, () => {
      for (let i = 0; i < 200; i++) {
        const { puzzle, size, solution } = sudoku.generate(d, 'L3').rounds[0].payload as { puzzle: (number | null)[][]; size: Size; solution: number[][] };
        expect(countSolutions(puzzle, size)).toBe(1);
        puzzle.forEach((row, r) => row.forEach((v, c) => { if (v !== null) expect(v).toBe(solution[r][c]); }));
      }
    });
  }
  it('countSolutions бачить неоднозначне поле', () => {
    expect(countSolutions([[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]], 4)).toBe(2);
  });
});
