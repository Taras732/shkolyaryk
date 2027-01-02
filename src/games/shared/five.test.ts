import { describe, expect, it } from 'vitest';
import { boardStars, fiveOf } from './preschool';

describe('fiveOf: зірки прогресу', () => {
  it('0 → 0, усе → 5, середина → ціле, зайве обрізається', () => {
    expect(fiveOf(0, 8)).toBe(0);
    expect(fiveOf(8, 8)).toBe(5);
    expect(fiveOf(4, 8)).toBe(3);
    expect(fiveOf(9, 8)).toBe(5);
    expect(fiveOf(-1, 8)).toBe(0);
    expect(fiveOf(3, 0)).toBe(0);
  });
});

describe('boardStars: поле до кінця', () => {
  it('п\'ята зірка лише коли зроблено все, хоч округлення дає 5', () => {
    expect(fiveOf(17, 18)).toBe(5);
    expect(boardStars(17, 18)).toBe(4);
    expect(boardStars(18, 18)).toBe(5);
    expect(boardStars(9, 18)).toBe(3);
    expect(boardStars(0, 0)).toBe(0);
  });
});
