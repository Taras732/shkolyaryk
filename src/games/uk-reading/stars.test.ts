import { describe, expect, it } from 'vitest';
import { readingStars } from './core';

describe('uk-reading: зірки прогресу', () => {
  it('читання 0, далі росте, п\'ята лише на фініші', () => {
    expect(readingStars('read', 0, 3)).toBe(0);
    expect(readingStars('questions', 0, 3)).toBe(1);
    expect(readingStars('questions', 2, 3)).toBe(4);
  });
});
