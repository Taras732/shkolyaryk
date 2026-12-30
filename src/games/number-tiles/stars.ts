import { fiveOf } from '../shared/preschool';

/** Зірки прогресу: скільки плиток уже прибрано з поля. */
export function tilesStars(total: number, remaining: number): number {
  return fiveOf(total - remaining, total);
}
