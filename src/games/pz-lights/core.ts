import type { GameLevel } from '../types';

/**
 * «Вимкни всі лампи»: натискання перемикає лампу і її сусідів (хрестом).
 * Поле будуємо натисканнями з повністю вимкненого — тож розвʼязок завжди є,
 * а коротшого за кількість цих натискань немає.
 */
export const LEVELS: Record<GameLevel, { n: number; presses: number }> = {
  1: { n: 3, presses: 1 },
  2: { n: 3, presses: 2 },
  3: { n: 3, presses: 4 },
  4: { n: 4, presses: 6 },
};

/** Лампи, які міняє натискання: сама лампа й сусідки хрестом (на краю їх менше). */
export function cross(i: number, n: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const hit = [i];
  if (r > 0) hit.push(i - n);
  if (r < n - 1) hit.push(i + n);
  if (c > 0) hit.push(i - 1);
  if (c < n - 1) hit.push(i + 1);
  return hit;
}

export function press(b: boolean[], i: number, n: number): boolean[] {
  const hit = cross(i, n);
  return b.map((v, k) => (hit.includes(k) ? !v : v));
}

/** Поле після ходів. «Крок назад» — це той самий список без останнього ходу. */
export const play = (start: boolean[], moves: readonly number[], n: number) => moves.reduce((b, i) => press(b, i, n), start);

export function generate(d: GameLevel, rng: () => number = Math.random): { n: number; board: boolean[]; presses: number } {
  const { n, presses } = LEVELS[d];
  for (;;) {
    let b = Array(n * n).fill(false) as boolean[];
    const used = new Set<number>();
    while (used.size < presses) used.add(Math.floor(rng() * n * n));
    for (const i of used) b = press(b, i, n);
    // на полі 4×4 ті самі лампи часто гасяться коротше — беремо лише поля, де «Можна за N» правда
    if (solve(b, n)?.length === presses) return { n, board: b, presses };
  }
}

export const allOff = (b: boolean[]) => b.every((v) => !v);

/**
 * Найкоротший набір натискань, що вимикає всі лампи; null, якщо такого нема.
 * Порядок натискань нічого не міняє, а друге натискання скасовує перше, тому
 * перебираємо набори різних ламп: спершу порожній, далі з однієї, з двох…
 */
export function solve(board: boolean[], n: number): number[] | null {
  const find = (b: boolean[], from: number, left: number): number[] | null => {
    if (!left) return allOff(b) ? [] : null;
    for (let i = from; i <= b.length - left; i++) {
      const rest = find(press(b, i, n), i + 1, left - 1);
      if (rest) return [i, ...rest];
    }
    return null;
  };
  for (let size = 0; size <= board.length; size++) {
    const found = find(board, 0, size);
    if (found) return found;
  }
  return null;
}

/** «Покажи хід»: лампа, яку варто натиснути далі на цьому полі (не на стартовому); null, коли вже темно. */
export const hint = (board: boolean[], n: number): number | null => solve(board, n)?.[0] ?? null;
