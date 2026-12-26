import type { ClassLevel, Difficulty } from '../types';

export interface MirrorBoard {
  rows: number;
  /** Колонок у половині. */
  half: number;
  /** Ліва половина порядково: номер кольору або null. */
  cells: (number | null)[];
}

export const COLORS = ['#F2647C', '#F5A623', '#4CAF6D', '#4A90E2'];

/** [рядки, колонки половини, кольорові клітинки, кольори] */
const SIZES: Record<'kid' | 'school', Record<Difficulty, [number, number, number, number]>> = {
  kid: { 1: [3, 2, 3, 2], 2: [4, 3, 5, 3], 3: [5, 3, 7, 3] },
  school: { 1: [4, 3, 5, 3], 2: [5, 4, 8, 3], 3: [6, 4, 11, 4] },
};

export function makeBoard(difficulty: Difficulty, cls: ClassLevel, rng: () => number = Math.random): MirrorBoard {
  const [rows, half, count, colors] = SIZES[cls === 'preschool' ? 'kid' : 'school'][difficulty];
  const order = Array.from({ length: rows * half }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const cells: (number | null)[] = Array(rows * half).fill(null);
  for (const i of order.slice(0, count)) cells[i] = Math.floor(rng() * colors);
  return { rows, half, cells };
}

/** Клітинка правої половини (рядок r, колонка c від осі) → індекс відповідної зліва. */
export const mirrorIndex = (half: number, r: number, c: number) => r * half + (half - 1 - c);
