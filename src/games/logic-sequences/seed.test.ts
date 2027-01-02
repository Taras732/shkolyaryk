import { describe, it, expect } from 'vitest';
import { generate } from './index';

const run = (d: 1 | 2 | 3, level: 'L0' | 'L3', seed?: number) =>
  JSON.stringify(generate(d, level, undefined, seed).rounds);

describe('logic-sequences: зерно завдань', () => {
  it.each([1, 2, 3] as const)('те саме зерно — ті самі ряди (рівень %i)', (d) => {
    expect(run(d, 'L0', 111)).toBe(run(d, 'L0', 111));
    expect(run(d, 'L3', 111)).toBe(run(d, 'L3', 111));
  });
  it.each([1, 2, 3] as const)('різне зерно — різні ряди (рівень %i)', (d) => {
    expect(run(d, 'L3', 111)).not.toBe(run(d, 'L3', 222));
  });
  it('ряди не залежать від Math.random', () => {
    const orig = Math.random;
    Math.random = () => 0.12345;
    const a = run(3, 'L3', 7);
    Math.random = () => 0.98765;
    const b = run(3, 'L3', 7);
    Math.random = orig;
    expect(a).toBe(b);
  });
  it('без зерна — щоразу нові ряди', () => {
    const runs = new Set(Array.from({ length: 5 }, () => run(3, 'L3')));
    expect(runs.size).toBeGreaterThan(1);
  });
});
