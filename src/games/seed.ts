/**
 * Свіже зерно для генератора завдань: щоразу інше (час + випадкова домішка).
 * Тести передають своє зерно параметром `generate(..., seed)` — тоді все детерміновано.
 */
export function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}
