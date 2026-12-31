import { expect, test } from '../app';
import { digitButton, finishButton, midShot, note, openGame, progress, readCells } from './helpers';

const LO_SHU = [[2, 9, 4], [7, 5, 3], [6, 1, 8]];
const rot = (g: number[][]) => g.map((_, r) => g.map((__, c) => g[2 - c][r]));
const flip = (g: number[][]) => g.map((row) => [...row].reverse());
/** Усі 8 симетрій квадрата Ло Шу. */
const VARIANTS = (() => {
  const out: number[][][] = [];
  let g = LO_SHU;
  for (let i = 0; i < 4; i++) { out.push(g, flip(g)); g = rot(g); }
  return out;
})();

test('magic-square (grade3): рівень 1, заповнити квадрат до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade3', 'magic-square');
  const cell = (r: number, c: number) => page.locator(`button[aria-label^="Клітинка ${r + 1},${c + 1}:"]`);
  const start = await readCells(page, 3);
  const fits = VARIANTS.filter((v) => start.every((row, r) => row.every((x, c) => !x || x === v[r][c])));
  expect(fits.length, 'квадрат визначено однозначно').toBe(1);
  const sol = fits[0];
  const empties = start.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).filter((x) => !x.v);
  expect(empties.length).toBe(2);

  // Помилка: цифра не з розв'язку не вписується.
  const e0 = empties[0];
  const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== sol[e0.r][e0.c])!;
  await cell(e0.r, e0.c).click();
  await digitButton(page, wrong).click();
  await expect(cell(e0.r, e0.c)).toHaveAttribute('aria-label', /порожня/);
  await page.waitForTimeout(800);

  for (const [k, e] of empties.entries()) {
    await cell(e.r, e.c).click();
    await digitButton(page, sol[e.r][e.c]).click();
    if (k < empties.length - 1) await expect(cell(e.r, e.c)).toHaveAttribute('aria-label', new RegExp(`: ${sol[e.r][e.c]}$`));
    if (k === 0) await midShot(page, 'magic-square', info.project.name);
    // 2 порожні клітинки: 1 з 2 дає 3 зірки (округлення fiveOf), 5 — лише на фініші
    if (k === empties.length - 2) {
      await expect.poll(() => progress(page).then((p) => p.split('|')[0])).toBe('3');
      await midShot(page, 'magic-square-last', info.project.name);
    }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('magic-square', info.project.name, { done: true, wrongChecked: true });
});
