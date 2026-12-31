import { describe, expect, it } from 'vitest';
import { dressStars, visibleOutfit } from './core';

const shown = { wear_sunhat: 'head', wear_scarf: 'neck' };

describe('dress-friend: зірки прогресу', () => {
  it('нічого не вдягнено — 0, усі місця — 5', () => {
    expect(dressStars({}, shown)).toBe(0);
    expect(dressStars({ head: 'wear_sunhat' }, shown)).toBe(3);
    expect(dressStars({ head: 'wear_sunhat', neck: 'wear_scarf' }, shown)).toBe(5);
  });
  it('без речей не ділить на нуль', () => {
    expect(dressStars({}, {})).toBe(0);
  });
  it('старе вбрання з речей, яких уже нема на екрані, не рахується', () => {
    expect(dressStars({ head: 'wear_sunhat', neck: 'wear_scarf' }, { wear_jacket: 'body' })).toBe(0);
    expect(dressStars({ head: 'wear_sunhat', body: 'wear_jacket' }, { wear_jacket: 'body' })).toBe(5);
  });
});

describe('dress-friend: що малюється на звірятку', () => {
  it('лише речі, показані на екрані; решта збереженого не малюється', () => {
    const outfit = { head: 'wear_sunhat', neck: 'wear_scarf', feet: 'wear_boots' };
    expect(visibleOutfit(outfit, shown)).toEqual({ head: 'wear_sunhat', neck: 'wear_scarf' });
  });
  it('річ на чужому місці не малюється, вхідне вбрання не змінюється', () => {
    const outfit = { head: 'wear_scarf' };
    expect(visibleOutfit(outfit, shown)).toEqual({});
    expect(outfit).toEqual({ head: 'wear_scarf' });
  });
});
