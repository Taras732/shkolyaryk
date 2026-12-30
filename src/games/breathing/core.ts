import { fiveOf } from '../shared/preschool';

/** Зірки прогресу дихання: `phase` — скільки фаз (вдих/видих) уже минуло з `cycles * 2`. */
export function breathingStars(phase: number, cycles: number): number {
  return fiveOf(phase, cycles * 2);
}
