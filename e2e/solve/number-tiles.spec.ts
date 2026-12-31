import { expect, test } from '../app';
import { finishButton, midShot, note, openGame, progress } from './helpers';
import { canConnect, isValidPair, type BoardGrid } from '../../src/games/number-tiles/generate';

type Move = [[number, number], [number, number]];

/** Пошук у глибину: послідовність пар, що прибирає всі плитки за правилами гри. */
function solve(g: BoardGrid): Move[] | null {
  const cells: [number, number][] = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v !== null) cells.push([r, c]); }));
  if (!cells.length) return [];
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      if (!isValidPair(g[a[0]][a[1]]!, g[b[0]][b[1]]!) || !canConnect(g, a, b)) continue;
      const next = g.map((row) => [...row]);
      next[a[0]][a[1]] = null; next[b[0]][b[1]] = null;
      const rest = solve(next);
      if (rest) return [[a, b], ...rest];
    }
  }
  return null;
}

test('number-tiles (grade1): рівень 1, прибрати всі плитки до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'number-tiles');
  await page.getByRole('button', { name: /Почати гру/ }).click();
  const remaining = page.getByText(/^Залишилось плиток:/);
  const cellSel = 'button[aria-label^="плитка"], button[aria-label="порожня клітинка"]';
  const COLS = 4; // grade1, рівень 1: 3×4
  const tile = (r: number, c: number) => page.locator(cellSel).nth(r * COLS + c);
  const labels = await page.locator(cellSel).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
  expect(labels).toHaveLength(12);
  const grid: BoardGrid = [0, 1, 2].map((r) => labels.slice(r * COLS, r * COLS + COLS).map((l) => (l.startsWith('плитка') ? +l.slice(7) : null)));
  const total = grid.flat().filter((v) => v !== null).length;
  await expect(remaining).toHaveText(`Залишилось плиток: ${total} / ${total}`);

  // Помилка: дві плитки, що не рівні й не дають 10, не зникають.
  const flat = grid.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).filter((x) => x.v !== null);
  const bad = flat.flatMap((a) => flat.filter((b) => b !== a && !isValidPair(a.v!, b.v!)).map((b) => [a, b]))[0];
  expect(bad, 'на полі є непідхожа пара').toBeTruthy();
  await tile(bad[0].r, bad[0].c).click();
  await tile(bad[1].r, bad[1].c).click();
  await page.waitForTimeout(800);
  await expect(remaining).toHaveText(`Залишилось плиток: ${total} / ${total}`);

  const plan = solve(grid)!;
  expect(plan, 'розв\'язок знайдено').not.toBeNull();
  let left = total;
  for (const [k, [a, b]] of plan.entries()) {
    await tile(...a).click();
    await tile(...b).click();
    left -= 2;
    if (left > 0) await expect(remaining).toHaveText(`Залишилось плиток: ${left} / ${total}`);
    if (k === 0) await midShot(page, 'number-tiles', info.project.name);
    // за один хід до кінця — 4 зірки, а не 5
    if (k === plan.length - 2) {
      await expect.poll(() => progress(page).then((p) => p.split('|')[0])).toBe('4');
      await midShot(page, 'number-tiles-last', info.project.name);
    }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('number-tiles', info.project.name, { done: true, wrongChecked: true, pairs: plan.length });
});
