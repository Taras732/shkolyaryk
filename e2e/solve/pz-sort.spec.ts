import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';
import { canPour, solveTubes, type Tubes } from './tubes';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`pz-sort (${cl}): рівень 1, пробірки до одного кольору`, async ({ page }, info) => {
    await openGame(page, cl, 'pz-sort');
    const tubes = page.getByRole('button', { name: /^Пробірка \d+$/ });
    await expect(tubes.first()).toBeVisible();
    // кольори кульок: дошкілля — span, школа — div (колір завжди в background-color)
    const read = async (): Promise<string[][]> => tubes.evaluateAll((ts) => ts.map((t) => [...t.children].map((c) => getComputedStyle(c).backgroundColor)));
    const raw = await read();
    const palette = [...new Set(raw.flat())];
    const start: Tubes = raw.map((t) => t.map((c) => palette.indexOf(c)));
    const cap = Math.max(...start.map((t) => t.length));
    const moves = solveTubes(start, cap);
    expect(moves, `розкладку не розвʼязати: ${JSON.stringify(start)}`).not.toBeNull();

    // Помилка: лити на пробірку з іншим верхнім кольором не можна — стан не змінюється.
    let wrongChecked = false;
    for (let i = 0; i < start.length && !wrongChecked; i++) for (let j = 0; j < start.length && !wrongChecked; j++) {
      if (!start[i].length || !start[j].length || canPour(start, i, j, cap)) continue;
      await tubes.nth(i).click(); await tubes.nth(j).click();
      await page.waitForTimeout(500);
      expect(await read(), 'недозволене переливання змінило пробірки').toEqual(raw);
      wrongChecked = true;
    }

    for (const [k, [i, j]] of moves!.entries()) {
      await tubes.nth(i).click(); await tubes.nth(j).click();
      if (k === 0) await midShot(page, 'pz-sort-' + cl, info.project.name);
      await page.waitForTimeout(450); // кульки летять
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('pz-sort-' + cl, info.project.name, { done: true, wrongChecked, moves: moves!.length });
  });
}
