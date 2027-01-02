import { describe, it, expect } from 'vitest';
import { FINDS, SLIDES, buildSession, optionsFor } from './core';

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('syllable-words: складність задає кількість картинок', () => {
  it('1 — дві, 2 — три, 3 — чотири картинки; правильна серед них, без повторів', () => {
    for (const d of [1, 2, 3] as const) {
      for (let s = 1; s <= 20; s++) {
        const steps = buildSession(d, seeded(s));
        expect(steps).toHaveLength(SLIDES + FINDS);
        for (const st of steps) {
          if (st.kind !== 'find') continue;
          expect(st.options).toHaveLength(optionsFor(d));
          expect(st.options.map((o) => o.word)).toContain(st.word.word);
          expect(new Set(st.options.map((o) => o.emoji)).size).toBe(st.options.length);
        }
      }
    }
    expect([1, 2, 3].map((d) => optionsFor(d as 1 | 2 | 3))).toEqual([2, 3, 4]);
  });
});
