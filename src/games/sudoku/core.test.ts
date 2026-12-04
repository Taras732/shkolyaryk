import { describe, expect, it } from 'vitest';
import sudoku from './index';
import { buildUniquePuzzle, countSolutions, type Size } from './core';

const GIVEN = { 1: 10, 2: 7, 3: 18 } as const;

describe('sudoku: поле має єдиний розв\'язок', () => {
  for (const d of [1, 2, 3] as const) {
    it(`рівень ${d}: 200 полів, жодного з двома розв'язками`, () => {
      for (let i = 0; i < 200; i++) {
        const { puzzle, size, solution } = sudoku.generate(d, 'L3').rounds[0].payload as { puzzle: (number | null)[][]; size: Size; solution: number[][] };
        expect(countSolutions(puzzle, size)).toBe(1);
        expect(puzzle.flat().filter((v) => v !== null).length, 'підказок').toBe(GIVEN[d]);
        puzzle.forEach((row, r) => row.forEach((v, c) => { if (v !== null) expect(v).toBe(solution[r][c]); }));
      }
    });
  }
  it('countSolutions: поле без розв\'язку дає 0', () => {
    expect(countSolutions([[1, 1, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]], 4)).toBe(0);
  });
  it('countSolutions: 6×6 з блоками 2×3', () => {
    const sol = [[1, 2, 3, 4, 5, 6], [4, 5, 6, 1, 2, 3], [2, 3, 1, 5, 6, 4], [5, 6, 4, 2, 3, 1], [3, 1, 2, 6, 4, 5], [6, 4, 5, 3, 1, 2]];
    expect(countSolutions(sol, 6)).toBe(1);
    const empty = sol.map((row) => row.map(() => null));
    expect(countSolutions(empty, 6)).toBe(2);
  });
  it('buildUniquePuzzle не прибирає клітинку, якщо з\'явиться другий розв\'язок', () => {
    const sol = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]];
    const all: [number, number][] = sol.flatMap((row, r) => row.map((_, c) => [r, c] as [number, number]));
    const p = buildUniquePuzzle(sol, 4, 0, all);
    expect(countSolutions(p, 4)).toBe(1);
    expect(p.flat().filter((v) => v !== null).length).toBeGreaterThan(0);
    const p10 = buildUniquePuzzle(sol, 4, 10, all);
    expect(p10.flat().filter((v) => v !== null).length).toBe(10);
  });
  it('countSolutions бачить неоднозначне поле', () => {
    expect(countSolutions([[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]], 4)).toBe(2);
  });
});
