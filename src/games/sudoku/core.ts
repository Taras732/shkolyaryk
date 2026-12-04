export type Cell = number | null;
export type Size = 4 | 6;

/** Розмір блоку (рядків×стовпців) для перевірки/розмітки. 4×4 → 2×2, 6×6 → 2×3. */
export function boxDims(size: Size): { br: number; bc: number } {
  return size === 4 ? { br: 2, bc: 2 } : { br: 2, bc: 3 };
}

/** Скільки розв'язків має поле (рахуємо до `limit`: нам досить знати «один чи більше»). */
export function countSolutions(puzzle: Cell[][], size: Size, limit = 2): number {
  const { br, bc } = boxDims(size);
  const g = puzzle.map((row) => row.map((v) => v ?? 0));
  const ok = (r: number, c: number, v: number) => {
    for (let i = 0; i < size; i++) if (g[r][i] === v || g[i][c] === v) return false;
    const r0 = Math.floor(r / br) * br;
    const c0 = Math.floor(c / bc) * bc;
    for (let a = r0; a < r0 + br; a++) for (let b = c0; b < c0 + bc; b++) if (g[a][b] === v) return false;
    return true;
  };
  let found = 0;
  const go = (pos: number) => {
    if (found >= limit) return;
    if (pos === size * size) { found++; return; }
    const r = Math.floor(pos / size);
    const c = pos % size;
    if (g[r][c]) return go(pos + 1);
    for (let v = 1; v <= size; v++) {
      if (!ok(r, c, v)) continue;
      g[r][c] = v;
      go(pos + 1);
      g[r][c] = 0;
    }
  };
  go(0);
  return found;
}

/**
 * Прибрати клітинки з розв'язаної дошки в заданому порядку, лишивши `givenCount` підказок,
 * але лише ті, після яких розв'язок усе ще єдиний: гра приймає тільки збережений розв'язок,
 * тож друге розв'язання зробило б правильну цифру «помилкою». Якщо єдиність не дозволяє
 * прибрати стільки, підказок лишиться трохи більше.
 */
export function buildUniquePuzzle(solution: number[][], size: Size, givenCount: number, order: [number, number][]): Cell[][] {
  const puzzle: Cell[][] = solution.map((row) => [...row]);
  let given = size * size;
  for (const [r, c] of order) {
    if (given <= givenCount) break;
    const keep = puzzle[r][c];
    puzzle[r][c] = null;
    if (countSolutions(puzzle, size) === 1) given--;
    else puzzle[r][c] = keep;
  }
  return puzzle;
}
