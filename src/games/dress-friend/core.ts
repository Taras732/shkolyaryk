import { fiveOf } from '../shared/preschool';

/** Зірки прогресу: скільки місць (голова, очі, шия…) уже вдягнено з тих, що дають наявні речі. */
export function dressStars(worn: number, slotsAvailable: number): number {
  return fiveOf(worn, slotsAvailable);
}
