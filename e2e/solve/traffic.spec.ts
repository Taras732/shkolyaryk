import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

/** Машина поля 6×6; позиція — рядок або стовпчик залежно від напрямку (як у src/games/traffic/core.ts, копія: ту теку Playwright не вантажить). */
interface Car { row: number; col: number; len: number; horizontal: boolean }
const SIZE = 6;
const pos = (c: Car) => (c.horizontal ? c.col : c.row);
const at = (c: Car, p: number): Car => (c.horizontal ? { ...c, col: p } : { ...c, row: p });
const cellsOf = (c: Car) => Array.from({ length: c.len }, (_, k) => (c.horizontal ? c.row * SIZE + c.col + k : (c.row + k) * SIZE + c.col));

function canGo(cars: Car[], i: number, p: number): boolean {
  const taken = new Set(cars.flatMap((c, j) => (j === i ? [] : cellsOf(c))));
  return p >= 0 && p + cars[i].len <= SIZE && !cellsOf(at(cars[i], p)).some((x) => taken.has(x));
}

/** Ширина: найкоротша послідовність ходів на одну клітинку (машина, напрям). Червона — cars[0]. */
function solve(start: Car[]): [number, -1 | 1][] | null {
  const key = (cs: Car[]) => cs.map(pos).join(',');
  const queue = [{ cs: start, moves: [] as [number, -1 | 1][] }];
  const seen = new Set([key(start)]);
  while (queue.length) {
    const { cs, moves } = queue.shift()!;
    if (cs[0].col + cs[0].len === SIZE) return moves;
    for (let i = 0; i < cs.length; i++) for (const d of [-1, 1] as const) {
      const p = pos(cs[i]) + d;
      if (!canGo(cs, i, p)) continue;
      const next = cs.map((c, j) => (j === i ? at(c, p) : c));
      if (!seen.has(key(next))) { seen.add(key(next)); queue.push({ cs: next, moves: [...moves, [i, d]] }); }
    }
  }
  return null;
}

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`traffic (${cl}): рівень 1, червона машина виїжджає з усіх заторів`, async ({ page }, info) => {
    await openGame(page, cl, 'traffic');
    const rounds = 3; // PLAN у грі: дошкілля 3, 1 клас (рівень 1) 3
    let shot = false, wrongChecked = false;
    for (let r = 0; r < rounds; r++) {
      const buttons = page.getByRole('button', { name: /^(Червона машина|Машина \d+)$/ });
      await expect(buttons.first()).toBeVisible({ timeout: 6000 });
      await expect(buttons.first()).toHaveAttribute('aria-label', 'Червона машина');
      // поле з розмітки: left/top/width/height у відсотках від 6 клітинок
      const cars: Car[] = await buttons.evaluateAll((bs, size) => bs.map((b) => {
        const st = (b as HTMLElement).style, f = (v: string) => Math.round((parseFloat(v) * size) / 100);
        const w = f(st.width), h = f(st.height);
        return { col: f(st.left), row: f(st.top), len: Math.max(w, h), horizontal: w >= h };
      }), SIZE);
      expect(cars[0].horizontal && cars[0].row === 2, 'червона в третьому ряду').toBe(true);
      const moves = solve(cars);
      expect(moves, `затор не розвʼязати: ${JSON.stringify(cars)}`).not.toBeNull();

      if (!wrongChecked) {
        // Помилка: стрілка в бік, де зайнято, — «Туди не проїхати», машина на місці.
        for (let i = 0; i < cars.length && !wrongChecked; i++) for (const d of [-1, 1] as const) {
          if (canGo(cars, i, pos(cars[i]) + d)) continue;
          await buttons.nth(i).click();
          const horiz = cars[i].horizontal;
          await page.getByRole('button', { name: horiz ? (d < 0 ? 'Ліворуч' : 'Праворуч') : (d < 0 ? 'Вгору' : 'Вниз'), exact: true }).click();
          await expect(page.getByText('Туди не проїхати — зайнято')).toBeVisible();
          wrongChecked = true;
          break;
        }
      }
      for (const [k, [i, d]] of moves!.entries()) {
        await buttons.nth(i).click();
        const horiz = cars[i].horizontal;
        await page.getByRole('button', { name: horiz ? (d < 0 ? 'Ліворуч' : 'Праворуч') : (d < 0 ? 'Вгору' : 'Вниз'), exact: true }).click();
        cars[i] = at(cars[i], pos(cars[i]) + d);
        if (!shot && k === 0) { await midShot(page, 'traffic-' + cl, info.project.name); shot = true; }
      }
      await expect(page.getByText('Виїхала! ⭐')).toBeVisible();
      if (r < rounds - 1) await expect(page.getByText('Торкнись машини')).toBeVisible({ timeout: 8000 });
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('traffic-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
