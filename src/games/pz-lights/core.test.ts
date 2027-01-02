import { describe, expect, it } from 'vitest';
import { LEVELS, generate, solve } from './core';

describe('pz-lights: «Можна за N» — правда', () => {
  it.each([1, 2, 3, 4] as const)('рівень %i: коротшого розвʼязку немає', (d) => {
    for (let i = 0; i < 60; i++) {
      const g = generate(d);
      expect(g.presses).toBe(LEVELS[d].presses);
      expect(solve(g.board, g.n)).toHaveLength(g.presses);
    }
  });
});
