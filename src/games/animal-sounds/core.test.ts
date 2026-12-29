import { describe, expect, it } from 'vitest';
import { SINGERS } from './index';
import { optionCount, pickOptions } from './core';

const ids = SINGERS.map((s) => s.id);

describe('animal-sounds: рівні', () => {
  it('кількість варіантів: 3 / 4 / 4, без повторів, ціль є серед них', () => {
    expect([1, 2, 3].map((d) => optionCount(d as 1 | 2 | 3))).toEqual([3, 4, 4]);
    for (const t of ids) for (const d of [1, 2, 3] as const) {
      const o = pickOptions(t, ids, d);
      expect(o).toHaveLength(optionCount(d));
      expect(new Set(o).size).toBe(o.length);
      expect(o).toContain(t);
    }
  });
  it('на рівні 3 завжди є схожий за звуком сусід (котик — мишка), на рівні 2 це не гарантовано', () => {
    expect(pickOptions('cat', ['frog', 'dog', 'cow', 'mouse', 'pig'], 3)).toContain('mouse');
    expect(pickOptions('cat', ['frog', 'dog', 'cow', 'mouse', 'pig'], 2)).not.toContain('mouse');
  });
});
