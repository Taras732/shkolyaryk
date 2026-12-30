import { describe, expect, it } from 'vitest';
import type { Pot } from '@/pets/garden';
import { gardenStars } from './stars';

const today = '2026-12-30';
const empty: Pot = { seed: null, grown: 0 };
const planted: Pot = { seed: 'sunflower', grown: 0 };
const cared: Pot = { seed: 'sunflower', grown: 0, caredDay: today };

describe('plant-grow: зірки города', () => {
  it('порожній город — 0', () => expect(gardenStars([empty, empty, empty], today, 2)).toBe(0));
  it('посаджене без догляду — частково, догляд — більше, усе доглянуте — 5', () => {
    expect(gardenStars([planted, empty, empty], today, 2)).toBe(1);
    expect(gardenStars([cared, planted, empty], today, 2)).toBe(3);
    expect(gardenStars([cared, cared, cared], today, 2)).toBe(5);
  });
  it('дозріле рахується як доглянуте, догляд учора — ні', () => {
    const ripe: Pot = { seed: 'sunflower', grown: 2 };
    const yesterday: Pot = { seed: 'sunflower', grown: 1, caredDay: '2026-12-29' };
    expect(gardenStars([ripe, ripe, ripe], today, 2)).toBe(5);
    expect(gardenStars([yesterday, empty, empty], today, 2)).toBe(1);
  });
});
