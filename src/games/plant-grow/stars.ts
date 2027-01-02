import { fiveOf } from '../shared/preschool';
import type { Pot } from '@/pets/garden';

/** Зірки «Города друга»: за кожен горщик — 1 бал за посаджене, 1 за догляд сьогодні (дозріле — обидва). */
export function gardenStars(pots: Pot[], today: string, ripeAt: number): number {
  let score = 0;
  for (const p of pots) {
    if (!p.seed) continue;
    score += p.grown >= ripeAt || p.caredDay === today ? 2 : 1;
  }
  return fiveOf(score, pots.length * 2);
}
