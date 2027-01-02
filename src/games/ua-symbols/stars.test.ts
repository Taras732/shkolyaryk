import { describe, expect, it } from 'vitest';
import { giftsStars } from './stars';

describe('ua-symbols: зірки подарунків', () => {
  it('нема заслужених — 0; половина — 3; усі — 5; зайві не рахуються', () => {
    expect(giftsStars(0, 0)).toBe(0);
    expect(giftsStars(1, 2)).toBe(3);
    expect(giftsStars(2, 2)).toBe(5);
    expect(giftsStars(4, 2)).toBe(5);
  });
});
