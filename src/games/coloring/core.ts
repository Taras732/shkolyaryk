import { fiveOf } from '../shared/preschool';

/** Зірки прогресу розмальовки: скільки частин малюнка вже має колір. */
export function coloringStars(fill: Record<string, string>, regionIds: string[]): number {
  const painted = regionIds.filter((id) => fill[id]).length;
  return fiveOf(painted, regionIds.length);
}
