import { boardStars } from '../shared/preschool';

/** Зірки прогресу: скільки плиток уже прибрано з поля; п'ята — лише коли поле чисте. */
export function tilesStars(total: number, remaining: number): number {
  return boardStars(total - remaining, total);
}
