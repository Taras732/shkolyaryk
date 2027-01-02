import { fiveOf } from '../shared/preschool';

/** Зірки писанки: скільки пояск(з усіх) розписано. */
export const pysankaStars = (bands: unknown[]): number => fiveOf(bands.filter(Boolean).length, bands.length);
