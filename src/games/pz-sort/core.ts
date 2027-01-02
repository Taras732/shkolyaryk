import type { Difficulty } from '../types';
import { shuffleWith } from '../puzzles/shared';
import { shortest, type Move } from '../puzzles/search';

/**
 * Сортуй кольори: пробірки по CAP шарів. Переливати можна верхній колір у порожню
 * пробірку або на такий самий колір, якщо є місце (переливається весь однаковий
 * верхній шар, скільки влізе). Мета — кожна пробірка порожня або одного кольору.
 */
export const CAP = 4;
export const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#EAB308', '#A855F7', '#F97316'];
export const LEVELS: Record<Difficulty, { colors: number; empty: number }> = {
  1: { colors: 3, empty: 2 },
  2: { colors: 4, empty: 2 },
  3: { colors: 5, empty: 2 },
};

export type Tubes = number[][];

export function canPour(t: Tubes, from: number, to: number, cap = CAP): boolean {
  if (from === to || t[from].length === 0 || t[to].length >= cap) return false;
  return t[to].length === 0 || t[to][t[to].length - 1] === t[from][t[from].length - 1];
}

export function pour(t: Tubes, from: number, to: number, cap = CAP): Tubes {
  if (!canPour(t, from, to, cap)) return t;
  const out = t.map((x) => [...x]);
  const color = out[from][out[from].length - 1];
  while (out[from].length && out[from][out[from].length - 1] === color && out[to].length < cap) out[to].push(out[from].pop()!);
  return out;
}

export const isSolved = (t: Tubes, cap = CAP) => t.every((x) => x.length === 0 || (x.length === cap && x.every((c) => c === x[0])));

/** Пошук у глибину з памʼяттю станів — перевірити, що розкладку можна розвʼязати. */
export function isSolvable(start: Tubes, limit = 50000, cap = CAP): boolean {
  const key = (t: Tubes) => t.map((x) => x.join('')).sort().join('|');
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length && seen.size < limit) {
    const t = stack.pop()!;
    if (isSolved(t, cap)) return true;
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) if (canPour(t, i, j, cap)) stack.push(pour(t, i, j, cap));
  }
  return false;
}

/** Скільки одноколірних шарів у всіх пробірках разом. */
const layers = (t: Tubes) => t.reduce((sum, x) => sum + x.filter((c, k) => c !== x[k - 1]).length, 0);

/** Найкоротший розвʼязок із поточного стану; null — глухий кут, звідси вже не розкласти. */
export function solve(t: Tubes, cap = CAP): Move[] | null {
  const colors = new Set(t.flat()).size;
  return shortest(t, {
    next: (s) => s.flatMap((_, a) => s.flatMap((__, b): [Move, Tubes][] => (canPour(s, a, b, cap) ? [[[a, b], pour(s, a, b, cap)]] : []))),
    key: (s) => s.map((x) => x.join('')).sort().join('|'), // порядок пробірок нічого не міняє
    done: (s) => isSolved(s, cap),
    atLeast: (s) => layers(s) - colors, // одне переливання прибирає щонайбільше один шар
  });
}

/** Наступний правильний хід; null — уже розкладено або глухий кут. */
export const hint = (t: Tubes, cap = CAP): Move | null => solve(t, cap)?.[0] ?? null;

/** Що малює підказка в пробірках: які шари переїдуть (`lift`), куди стануть (`land`) — номери знизу, кінець не входить. */
export function tipSpans(t: Tubes, [from, to]: Move, cap = CAP) {
  const moved = pour(t, from, to, cap)[to].length - t[to].length;
  return {
    color: t[from][t[from].length - 1],
    lift: [t[from].length - moved, t[from].length] as const,
    land: [t[to].length, t[to].length + moved] as const,
  };
}

/** Палець — над шарами, на які показує, а коли пробірка повна — під ними. */
export const fingerAt = ([low, high]: readonly [number, number], cap = CAP) => (high < cap ? { slot: high, down: true } : { slot: low - 1, down: false });

/** Дошкілля (10.10.2026): менше кольорів і коротші пробірки — 2×3 → 3×3 → 3×4 кульки; дві порожні, щоб рідше заходити в глухий кут. */
export const KID_LEVELS: Record<Difficulty, { colors: number; empty: number; cap: number }> = {
  1: { colors: 2, empty: 2, cap: 3 },
  2: { colors: 3, empty: 2, cap: 3 },
  3: { colors: 3, empty: 2, cap: 4 },
};

export function generate(d: Difficulty, rng: () => number = Math.random, kid = false): Tubes {
  const { colors, empty } = kid ? KID_LEVELS[d] : LEVELS[d];
  const cap = kid ? KID_LEVELS[d].cap : CAP;
  for (;;) {
    const units = shuffleWith(Array.from({ length: colors * cap }, (_, i) => Math.floor(i / cap)), rng);
    const tubes: Tubes = Array.from({ length: colors }, (_, i) => units.slice(i * cap, i * cap + cap));
    for (let e = 0; e < empty; e++) tubes.push([]);
    if (!isSolved(tubes, cap) && isSolvable(tubes, 50000, cap)) return tubes;
  }
}
