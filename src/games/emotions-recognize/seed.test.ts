import { describe, it, expect } from 'vitest';
import { generate } from './index';

// Раніше зерно було зашите: щоразу ті самі завдання. Тепер зерно можна передати,
// а без нього воно щоразу нове.
const run = (seed?: number) => JSON.stringify(generate(2, 'L3', undefined, seed).rounds);

describe('emotions-recognize: зерно завдань', () => {
  it('те саме зерно — ті самі завдання', () => {
    expect(run(111)).toBe(run(111));
  });
  it('різне зерно — різні завдання', () => {
    expect(run(111)).not.toBe(run(222));
  });
  it('без зерна — щоразу нові завдання', () => {
    const runs = new Set(Array.from({ length: 5 }, () => run()));
    expect(runs.size).toBeGreaterThan(1);
  });
});
