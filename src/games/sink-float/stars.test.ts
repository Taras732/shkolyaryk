import { describe, expect, it } from 'vitest';
import { raftStars } from './stars';

describe('sink-float: зірки плоту', () => {
  it('0 → 0, 1 з 3 → 2, 2 з 3 → 3, 3 з 3 → 5', () => {
    expect([0, 1, 2, 3].map((n) => raftStars(n, 3))).toEqual([0, 2, 3, 5]);
  });
});
