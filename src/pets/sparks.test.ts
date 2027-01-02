import { describe, expect, it } from 'vitest';
import { ALL_STICKERS, DAILY_ROUNDS, earn, emptySparks, giftChoices, giftsPending, takeSticker } from './sparks';

describe('іскри', () => {
  it('одна гра дає іскри лише за перші раунди дня, назавтра — знову', () => {
    let s = emptySparks();
    for (let i = 0; i < DAILY_ROUNDS; i++) s = earn(s, 'counting', 5, 'd1').sparks;
    expect(earn(s, 'counting', 5, 'd1').gained).toBe(0);
    expect(earn(s, 'compare', 5, 'd1').gained).toBe(5);
    expect(earn(s, 'counting', 5, 'd2').gained).toBe(5);
  });
  it('подарунок кожні 15 іскор, після вибору зникає, дублів нема', () => {
    const s = { ...emptySparks(), total: 31 };
    expect(giftsPending(s)).toBe(2);
    const [a, b] = giftChoices(s);
    expect(a).not.toBe(b);
    const t = takeSticker(s, a);
    expect(giftsPending(t)).toBe(1);
    expect(giftChoices(t)).not.toContain(a);
  });
  it('наліпки не повторюються між наборами', () => {
    expect(new Set(ALL_STICKERS).size).toBe(ALL_STICKERS.length);
  });
});
