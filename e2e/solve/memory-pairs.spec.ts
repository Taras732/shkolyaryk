import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame } from './helpers';

test('memory-pairs (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'memory-pairs');
  const grid = page.locator('button[type="button"]:has(span:text("★"))');
  await expect(grid).toHaveCount(8);
  // Емодзі лежать у DOM на зворотному боці картки: сценарій групує картки в пари за ним.
  const faces = await grid.evaluateAll((bs) => bs.map((b) => [...b.querySelectorAll('span')].map((s) => s.textContent).find((t) => t !== '★')!));
  const pairs = new Map<string, number[]>();
  faces.forEach((f, i) => pairs.set(f, [...(pairs.get(f) ?? []), i]));
  const list = [...pairs.values()];
  expect(list.every((p) => p.length === 2), 'кожне емодзі рівно на двох картках').toBe(true);

  // Хибна пара: дві різні картки закриваються, зарахування не росте.
  const [a] = list[0], [b] = list[1];
  await expectWrongNotCounted(page, async () => {
    await grid.nth(a).click();
    await grid.nth(b).click();
    await expect(grid.nth(a)).toHaveAttribute('aria-label', faces[a]);
    await page.waitForTimeout(600); // поворот картки .4 с
    await midShot(page, 'memory-pairs', info.project.name);
  });
  await expect(grid.nth(a)).toHaveAttribute('aria-label', 'закрита картка');
  await expect(grid.nth(b)).toHaveAttribute('aria-label', 'закрита картка');

  for (const [n, [x, y]] of list.entries()) {
    await grid.nth(x).click();
    await grid.nth(y).click();
    if (n < list.length - 1) await expect(grid.nth(y)).toBeDisabled(); // пару зараховано; після останньої сітка зникає
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('memory-pairs', info.project.name, { done: true, wrongChecked: true });
});
