import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress, typeDigits, typeNumber } from './helpers';

const solve = (a: number, op: string, b: number) =>
  op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;

test('math-examples (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'math-examples');
  let wrongChecked = false, shot = false;
  for (let i = 0; i < 5; i++) {
    const task = page.getByText(/^\d+ [+−×÷] \d+ = \?$/);
    await expect(task).toBeVisible();
    const [, a, op, b] = (await task.innerText()).match(/^(\d+) (\S) (\d+)/)!;
    const answer = solve(+a, op, +b);
    if (!wrongChecked) {
      await expectWrongNotCounted(page, () => typeNumber(page, answer + 1));
      wrongChecked = true;
    }
    await typeDigits(page, answer);
    if (!shot) { await midShot(page, 'math-examples', info.project.name); shot = true; }
    const before = await progress(page);
    await page.getByRole('button', { name: 'Перевірити' }).click();
    if (i < 4) await expect.poll(() => progress(page), { timeout: 5000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('math-examples', info.project.name, { done: true, wrongChecked });
});
