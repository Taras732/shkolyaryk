import { describe, expect, it } from 'vitest';
import { coloringStars } from './core';

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('coloring: зірки прогресу', () => {
  it('порожній малюнок — 0, усе розфарбоване — 5', () => {
    expect(coloringStars({}, ids)).toBe(0);
    expect(coloringStars({ a: '#fff', b: '#f00', c: '#0f0' }, ids)).toBe(3);
    expect(coloringStars(Object.fromEntries(ids.map((i) => [i, '#000'])), ids)).toBe(5);
  });
  it('чужі ключі не рахуються', () => {
    expect(coloringStars({ x: '#000' }, ids)).toBe(0);
  });
});
