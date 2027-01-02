/**
 * Логіка пробірок «Сортуй кольори» для сценаріїв. Копія з src/games/pz-sort/core.ts:
 * ту теку Playwright не вміє завантажити (ланцюжок імпортів доходить до .json без `type: json`).
 * Якщо правила гри зміняться — змінити й тут: розбіжність ловить src/games/pz-sort/tubes-copy.test.ts.
 */
export type Tubes = number[][];

export function canPour(t: Tubes, from: number, to: number, cap: number): boolean {
  if (from === to || t[from].length === 0 || t[to].length >= cap) return false;
  return t[to].length === 0 || t[to][t[to].length - 1] === t[from][t[from].length - 1];
}

export function pour(t: Tubes, from: number, to: number, cap: number): Tubes {
  if (!canPour(t, from, to, cap)) return t;
  const out = t.map((x) => [...x]);
  const color = out[from][out[from].length - 1];
  while (out[from].length && out[from][out[from].length - 1] === color && out[to].length < cap) out[to].push(out[from].pop()!);
  return out;
}

export const isSolved = (t: Tubes, cap: number) => t.every((x) => x.length === 0 || (x.length === cap && x.every((c) => c === x[0])));

/** Найкоротша послідовність переливань (ширина) або null. */
export function solveTubes(start: Tubes, cap: number): [number, number][] | null {
  const queue: { t: Tubes; moves: [number, number][] }[] = [{ t: start, moves: [] }];
  const seen = new Set([JSON.stringify(start)]);
  while (queue.length) {
    const s = queue.shift()!;
    if (isSolved(s.t, cap)) return s.moves;
    for (let i = 0; i < s.t.length; i++) for (let j = 0; j < s.t.length; j++) {
      if (!canPour(s.t, i, j, cap)) continue;
      const t = pour(s.t, i, j, cap), key = JSON.stringify(t);
      if (!seen.has(key)) { seen.add(key); queue.push({ t, moves: [...s.moves, [i, j]] }); }
    }
  }
  return null;
}
