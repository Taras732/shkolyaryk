import { expect, test } from '../app';
import { canAdd } from '../../src/games/pz-path/core';
import { finishButton, midShot, note, openGame } from './helpers';

/** Простий шлях із сумою, яка дорівнює (exact) або перевищує (over) ціль. */
function find(grid: number[], n: number, target: number, mode: 'exact' | 'over'): number[] | null {
  const walk = (path: number[], sum: number): number[] | null => {
    if (mode === 'exact' ? sum === target : sum > target) return path;
    if (sum > target || (mode === 'over' && sum === target)) return null; // у «over» не можна випадково влучити в ціль
    for (let i = 0; i < grid.length; i++) {
      if (!canAdd(path, i, n)) continue;
      const r = walk([...path, i], sum + grid[i]);
      if (r) return r;
    }
    return null;
  };
  return walk([], 0);
}

test('pz-path (grade1): рівень 1, шлях із потрібною сумою до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-path');
  const cells = page.locator('button[style*="aspect-ratio"]');
  const n = Math.round(Math.sqrt(await cells.count()));
  expect(n).toBe(3);
  const grid = (await cells.allInnerTexts()).map(Number);
  const target = Number(/сумою (\d+)/.exec(await page.getByText(/Знайди шлях із сумою/).innerText())![1]);

  // Помилка: перебір суми — «забагато», шлях скидається, гру не завершено.
  const over = find(grid, n, target, 'over');
  expect(over, 'немає шляху з перебором суми').not.toBeNull();
  for (const i of over!) await cells.nth(i).click();
  await expect(page.getByText(/забагато/)).toBeVisible();
  await expect(page.getByText('…')).toBeVisible({ timeout: 3000 }); // шлях скинуто
  await expect(finishButton(page)).toHaveCount(0);

  const path = find(grid, n, target, 'exact')!;
  expect(path, 'розв’язку немає').not.toBeNull();
  for (const [k, i] of path.entries()) {
    await cells.nth(i).click();
    if (k === 1) await midShot(page, 'pz-path', info.project.name);
  }
  await expect(page.getByText(new RegExp(`= ${target} 🎉`))).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-path', info.project.name, { done: true, wrongChecked: true, target });
});
