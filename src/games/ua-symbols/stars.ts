import { fiveOf } from '../shared/preschool';

/** Зірки подарунків: скільки заслужених подарунків уже в хатинці. Нема заслужених — 0. */
export const giftsStars = (placed: number, earned: number): number => fiveOf(Math.min(placed, earned), earned);
