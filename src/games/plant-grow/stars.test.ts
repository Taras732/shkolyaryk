import { describe, expect, it } from 'vitest';
import { gardenStars } from './stars';

const empty = { seed: null, grown: 0 } as const;
describe('plant-grow: зірки города', () => {
  it('порожній город — 0', () => expect(gardenStars([empty, empty, empty], '2026-12-30', 2)).toBe(0));
  it('посаджене без догляду — частково, догляд — більше, усе доглянуте — 5', () => {
    const planted = { seed: 'x', grown: 0 } as never;
    const cared = { seed: 'x', grown: 0, caredDay: '2026-12-30' } as never;
    expect(gardenStars([planted, empty, empty], '2026-12-30', 2)).toBe(1);
    expect(gardenStars([cared, planted, empty], '2026-12-30', 2)).toBe(3);
    expect(gardenStars([cared, cared, cared], '2026-12-30', 2)).toBe(5);
  });
});
