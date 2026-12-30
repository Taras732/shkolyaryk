import { fiveOf } from '../shared/preschool';

type Cell = number | null;

/** Зірки прогресу: скільки порожніх клітинок уже заповнено правильно. */
export function magicStars(puzzle: Cell[][], grid: Cell[][]): number {
  let empty = 0;
  let filled = 0;
  puzzle.forEach((row, r) => row.forEach((v, c) => {
    if (v !== null) return;
    empty += 1;
    if (grid[r][c] !== null) filled += 1;
  }));
  return fiveOf(filled, empty);
}
