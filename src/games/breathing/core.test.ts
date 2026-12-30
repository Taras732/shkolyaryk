import { describe, expect, it } from 'vitest';
import { breathingStars } from './core';

describe('breathing: зірки прогресу', () => {
  it('на початку 0, посередині частково, наприкінці 5', () => {
    expect(breathingStars(0, 4)).toBe(0);
    expect(breathingStars(4, 4)).toBe(3);
    expect(breathingStars(8, 4)).toBe(5);
  });
});
