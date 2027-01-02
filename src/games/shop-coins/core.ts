import type { ClassLevel, Difficulty } from '../types';

export interface Item {
  emoji: string;
  /** Знахідний відмінок: «хоче купити …». */
  name: string;
}

export const ITEMS: Item[] = [
  { emoji: '🍎', name: 'яблуко' },
  { emoji: '🍌', name: 'банан' },
  { emoji: '🍩', name: 'пончик' },
  { emoji: '🥛', name: 'молоко' },
  { emoji: '🍦', name: 'морозиво' },
  { emoji: '🍬', name: 'цукерку' },
  { emoji: '⚽', name: 'мʼяч' },
  { emoji: '🎈', name: 'кульку' },
  { emoji: '📕', name: 'книжку' },
  { emoji: '🧸', name: 'ведмедика' },
];

export const ANIMALS = [
  { img: 'bunny', name: 'Зайчик' },
  { img: 'bear', name: 'Ведмедик' },
  { img: 'cat', name: 'Котик' },
  { img: 'fox', name: 'Лисичка' },
  { img: 'hedgehog', name: 'Їжачок' },
  { img: 'mouse', name: 'Мишка' },
];

export interface ShopTask {
  item: Item;
  animal: (typeof ANIMALS)[number];
  price: number;
  /** Монети й купюри, якими можна платити. */
  money: number[];
}

/** [мінімальна ціна, максимальна, номінали] */
type Band = [number, number, number[]];
const KID: Record<Difficulty, Band> = { 1: [2, 5, [1, 2]], 2: [4, 10, [1, 2, 5]], 3: [8, 20, [1, 2, 5, 10]] };
const SCHOOL: Record<Difficulty, Band> = { 1: [5, 20, [1, 2, 5, 10]], 2: [15, 60, [1, 2, 5, 10, 20]], 3: [35, 150, [1, 2, 5, 10, 20, 50]] };

export function makeTasks(difficulty: Difficulty, cls: ClassLevel, count: number, rng: () => number = Math.random): ShopTask[] {
  const [min, top, money] = (cls === 'preschool' ? KID : SCHOOL)[difficulty];
  // 1–2 клас рахують до 100
  const max = cls === 'grade1' || cls === 'grade2' ? Math.min(top, 100) : top;
  const pick = <T,>(a: T[]) => a.splice(Math.floor(rng() * a.length), 1)[0];
  const items = [...ITEMS];
  const animals = [...ANIMALS];
  const prices = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return Array.from({ length: count }, () => ({ item: pick(items), animal: pick(animals), price: pick(prices), money }));
}

export function hryvnia(n: number): string {
  const t = n % 100;
  const u = n % 10;
  if (t >= 11 && t <= 14) return 'гривень';
  if (u === 1) return 'гривня';
  return u >= 2 && u <= 4 ? 'гривні' : 'гривень';
}

/** Найменший набір монет на суму — підказка після двох спроб. */
export function fewest(sum: number, money: number[]): number[] {
  const out: number[] = [];
  let left = sum;
  for (const m of [...money].sort((a, b) => b - a)) {
    while (left >= m) {
      out.push(m);
      left -= m;
    }
  }
  return out;
}
