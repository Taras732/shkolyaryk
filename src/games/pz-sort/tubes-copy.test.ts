import { describe, expect, it } from 'vitest';
import { canPour, generate, isSolved, pour, KID_LEVELS, CAP, type Tubes } from './core';
import * as copy from '../../../e2e/solve/tubes';

// e2e/solve/tubes.ts — копія правил для сценаріїв (Playwright не вантажить цю теку). Тут ловимо розбіжність.
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('pz-sort: копія правил у e2e/solve/tubes.ts збігається з грою', () => {
  it('canPour, pour, isSolved однакові на випадкових станах і ходах', () => {
    const rng = seeded(7);
    for (const kid of [false, true]) for (const d of [1, 2, 3] as const) {
      const cap = kid ? KID_LEVELS[d].cap : CAP;
      let t: Tubes = generate(d, rng, kid);
      for (let step = 0; step < 40; step++) {
        expect(copy.isSolved(t, cap)).toBe(isSolved(t, cap));
        const from = Math.floor(rng() * t.length), to = Math.floor(rng() * t.length);
        expect(copy.canPour(t, from, to, cap)).toBe(canPour(t, from, to, cap));
        const next = pour(t, from, to, cap);
        expect(copy.pour(t, from, to, cap)).toEqual(next);
        t = next;
      }
    }
  });
  it('розв’язок із копії справді розкладає пробірки за правилами гри', () => {
    const cap = KID_LEVELS[1].cap;
    let t = generate(1, seeded(3), true);
    const moves = copy.solveTubes(t, cap);
    expect(moves).not.toBeNull();
    for (const [a, b] of moves!) { expect(canPour(t, a, b, cap)).toBe(true); t = pour(t, a, b, cap); }
    expect(isSolved(t, cap)).toBe(true);
  });
});
