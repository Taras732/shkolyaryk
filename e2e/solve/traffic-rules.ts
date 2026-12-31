/**
 * Правила «Затору» для сценарію. Копія з src/games/traffic/core.ts (Playwright не вантажить ту теку).
 * Розбіжність ловить src/games/traffic/rules-copy.test.ts.
 * Машина поля 6×6; позиція — рядок або стовпчик залежно від напрямку.
 */
export interface Car { row: number; col: number; len: number; horizontal: boolean }
export const SIZE = 6;
export const pos = (c: Car) => (c.horizontal ? c.col : c.row);
export const at = (c: Car, p: number): Car => (c.horizontal ? { ...c, col: p } : { ...c, row: p });
export const cellsOf = (c: Car) => Array.from({ length: c.len }, (_, k) => (c.horizontal ? c.row * SIZE + c.col + k : (c.row + k) * SIZE + c.col));

export function canGo(cars: Car[], i: number, p: number): boolean {
  const taken = new Set(cars.flatMap((c, j) => (j === i ? [] : cellsOf(c))));
  return p >= 0 && p + cars[i].len <= SIZE && !cellsOf(at(cars[i], p)).some((x) => taken.has(x));
}

/** Червона машина (cars[0]) доїхала до правого краю. */
export const isSolved = (cs: Car[]) => cs[0].col + cs[0].len === SIZE;

/** Ширина: найкоротша послідовність ходів на одну клітинку (машина, напрям). Червона — cars[0]. */
export function solve(start: Car[]): [number, -1 | 1][] | null {
  const key = (cs: Car[]) => cs.map(pos).join(',');
  const queue = [{ cs: start, moves: [] as [number, -1 | 1][] }];
  const seen = new Set([key(start)]);
  while (queue.length) {
    const { cs, moves } = queue.shift()!;
    if (isSolved(cs)) return moves;
    for (let i = 0; i < cs.length; i++) for (const d of [-1, 1] as const) {
      const p = pos(cs[i]) + d;
      if (!canGo(cs, i, p)) continue;
      const next = cs.map((c, j) => (j === i ? at(c, p) : c));
      if (!seen.has(key(next))) { seen.add(key(next)); queue.push({ cs: next, moves: [...moves, [i, d]] }); }
    }
  }
  return null;
}
