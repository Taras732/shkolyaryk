import { describe, expect, it } from 'vitest';
import { dressStars } from './core';

describe('dress-friend: зірки прогресу', () => {
  it('нічого не вдягнено — 0, усі місця — 5', () => {
    expect(dressStars(0, 2)).toBe(0);
    expect(dressStars(1, 2)).toBe(3);
    expect(dressStars(2, 2)).toBe(5);
  });
  it('без речей не ділить на нуль', () => {
    expect(dressStars(0, 0)).toBe(0);
  });
});
