import { describe, expect, it } from 'vitest';
import { KID_LEVELS, canPour, generate, hint, isSolvable, isSolved, pour, type Tubes } from './core';

describe('pz-sort kids levels', () => {
  it.each([1, 2, 3] as const)('level %i generates a solvable, unsolved board', (d) => {
    const { cap, colors, empty } = KID_LEVELS[d];
    for (let k = 0; k < 20; k++) {
      const t = generate(d, Math.random, true);
      expect(t).toHaveLength(colors + empty);
      expect(isSolved(t, cap)).toBe(false);
      expect(isSolvable(t, 50000, cap)).toBe(true);
    }
  });
  it.each([1, 2, 3] as const)('рівень %i: глухих кутів немає, підказка є на кожному досяжному полі', (d) => {
    const { cap } = KID_LEVELS[d];
    for (let k = 0; k < 10; k++) {
      const seen = new Set<string>();
      const queue: Tubes[] = [generate(d, Math.random, true)];
      while (queue.length) {
        const t = queue.pop()!;
        const key = t.map((x) => x.join('')).sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        if (!isSolved(t, cap)) expect(hint(t, cap), key).not.toBeNull();
        t.forEach((_, a) => t.forEach((__, b) => { if (canPour(t, a, b, cap)) queue.push(pour(t, a, b, cap)); }));
      }
    }
  });
});
