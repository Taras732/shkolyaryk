import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

const neighbours = (pos: number, n: number) => {
  const r = Math.floor(pos / n), c = pos % n, out: number[] = [];
  if (r > 0) out.push(pos - n);
  if (r < n - 1) out.push(pos + n);
  if (c > 0) out.push(pos - 1);
  if (c < n - 1) out.push(pos + 1);
  return out;
};

/** Найкоротший шлях (BFS): послідовність позицій плиток, які треба натиснути. */
function solve(start: number[], n: number): number[] {
  const hole = n * n - 1, goal = start.map((_, i) => i).join();
  const prev = new Map<string, { from: string; tap: number } | null>([[start.join(), null]]);
  const boards = new Map<string, number[]>([[start.join(), start]]);
  let frontier = [start];
  while (frontier.length && !prev.has(goal)) {
    const next: number[][] = [];
    for (const b of frontier) {
      const e = b.indexOf(hole);
      for (const p of neighbours(e, n)) {
        const nb = [...b];
        [nb[e], nb[p]] = [nb[p], nb[e]];
        if (prev.has(nb.join())) continue;
        prev.set(nb.join(), { from: b.join(), tap: p });
        boards.set(nb.join(), nb);
        next.push(nb);
      }
    }
    frontier = next;
  }
  const taps: number[] = [];
  for (let k = goal; prev.get(k); k = prev.get(k)!.from) taps.unshift(prev.get(k)!.tap);
  return taps;
}

test("slide-puzzle (preschool): рівень 1, п'ятнашки 2×2 до фінішу", async ({ page }, info) => {
  await openGame(page, 'preschool', 'slide-puzzle');
  const n = 2, hole = n * n - 1;
  const cells = page.locator('div[style*="aspect-ratio: 1 / 1"] > *');
  await expect(cells).toHaveCount(n * n);
  const board = async () => cells.evaluateAll((els) => els.map((e) => {
    const m = e.getAttribute('aria-label')?.match(/(\d+)$/);
    return m ? Number(m[1]) - 1 : -1;
  }));
  const read = async () => (await board()).map((v) => (v < 0 ? hole : v));
  const start = await read();
  expect(start.some((v, i) => v !== i)).toBe(true);

  // Помилка: плитка не поруч із порожнім місцем не рухається і хід не зараховується.
  const e0 = start.indexOf(hole);
  const far = [0, 1, 2, 3].find((p) => p !== e0 && !neighbours(e0, n).includes(p));
  const moves = page.getByText(/^Ходів: \d+$/);
  if (far !== undefined) {
    await cells.nth(far).click();
    expect(await read()).toEqual(start);
    await expect(moves).toHaveText('Ходів: 0');
  } // на 2×2 діагональна плитка є завжди
  expect(far, 'на 2×2 є плитка по діагоналі від порожнього місця').toBeDefined();

  const taps = solve(start, n);
  for (const [k, p] of taps.entries()) {
    await cells.nth(p).click();
    await expect(moves).toHaveText(`Ходів: ${k + 1}`);
    if (k === 0) await midShot(page, 'slide-puzzle', info.project.name);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('slide-puzzle', info.project.name, { done: true, wrongChecked: true, moves: taps.length });
});
