import { expect, test } from '../app';
import { digitButton, finishButton, midShot, note, openGame, progress, readCells } from './helpers';

/** Судоку 4×4 (блоки 2×2): усі розв'язки перебором, до `limit`. */
function solutions(g: number[][], limit = 2): number[][][] {
  const out: number[][][] = [];
  const ok = (r: number, c: number, v: number) => {
    for (let i = 0; i < 4; i++) if (g[r][i] === v || g[i][c] === v) return false;
    const r0 = r - (r % 2), c0 = c - (c % 2);
    for (let a = r0; a < r0 + 2; a++) for (let b = c0; b < c0 + 2; b++) if (g[a][b] === v) return false;
    return true;
  };
  const go = (pos: number) => {
    if (out.length >= limit) return;
    if (pos === 16) { out.push(g.map((row) => [...row])); return; }
    const r = Math.floor(pos / 4), c = pos % 4;
    if (g[r][c]) return go(pos + 1);
    for (let v = 1; v <= 4; v++) if (ok(r, c, v)) { g[r][c] = v; go(pos + 1); g[r][c] = 0; }
  };
  go(0);
  return out;
}

test('sudoku (grade1): рівень 1, заповнити поле до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'sudoku');
  const cell = (r: number, c: number) => page.locator(`button[aria-label^="Клітинка ${r + 1},${c + 1}:"]`);
  const start = await readCells(page, 4);
  const empties = start.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).filter((x) => !x.v);
  expect(empties.length).toBe(6);
  const sols = solutions(start.map((r) => [...r]));
  expect(sols.length, 'у поля один розв\'язок').toBe(1);
  const sol = sols[0];

  // Помилка: цифра, що вже стоїть у рядку, не вписується.
  const e0 = empties[0];
  const clash = start[e0.r].find((v) => v) ?? 1;
  await cell(e0.r, e0.c).click();
  await digitButton(page, clash).click();
  await expect(cell(e0.r, e0.c)).toHaveAttribute('aria-label', /порожня/);
  await page.waitForTimeout(800);

  for (const [k, e] of empties.entries()) {
    await cell(e.r, e.c).click();
    await digitButton(page, sol[e.r][e.c]).click();
    if (k < empties.length - 1) await expect(cell(e.r, e.c), `цифра ${sol[e.r][e.c]} в ${e.r + 1},${e.c + 1} не прийнята (розв'язків: ${sols.length})`)
      .toHaveAttribute('aria-label', new RegExp(`: ${sol[e.r][e.c]}$`));
    if (k === 0) await midShot(page, 'sudoku', info.project.name);
    // за один хід до кінця — 4 зірки, а не 5
    if (k === empties.length - 2) {
      await expect.poll(() => progress(page).then((p) => p.split('|')[0])).toBe('4');
      await midShot(page, 'sudoku-last', info.project.name);
    }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('sudoku', info.project.name, { done: true, wrongChecked: true, solutions: sols.length });
});
