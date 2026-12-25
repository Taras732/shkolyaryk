import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress, typeDigits, typeNumber } from './helpers';

// Рівень 1, grade1: лише «додати» (поставили ще) і «відняти» (з'їли).
const solve = (text: string) => {
  const [a, b] = text.match(/\d+/g)!.map(Number);
  return /з['ʼ]їли/.test(text) ? { op: '−', answer: a - b } : { op: '+', answer: a + b };
};

test('word-problems (grade1): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'word-problems');
  let wrongOp = false, wrongNum = false, shot = false;
  for (let i = 0; i < 5; i++) {
    const text = page.getByTestId('wp-text');
    await expect(text).toBeVisible();
    const { op, answer } = solve(await text.innerText());
    const opButton = (o: string) => page.locator('button.g-choice').filter({ hasText: new RegExp(`^[${o}] `) });
    if (!wrongOp) {
      await expectWrongNotCounted(page, () => opButton(op === '+' ? '−' : '+').click());
      await expect(opButton(op)).toBeVisible(); // лишились на кроці вибору дії
      wrongOp = true;
    }
    await opButton(op).click();
    await expect(page.getByText(`✓ Дія: ${op}`)).toBeVisible();
    if (!shot) {
      const hint = page.getByRole('button', { name: /Підказка/ });
      if (await hint.count()) await hint.click();
      await typeDigits(page, answer);
      await midShot(page, 'word-problems', info.project.name);
      shot = true;
    } else if (!wrongNum) {
      await expectWrongNotCounted(page, () => typeNumber(page, answer + 1));
      wrongNum = true;
      await typeDigits(page, answer);
    } else await typeDigits(page, answer);
    const before = await progress(page);
    await page.getByRole('button', { name: 'Перевірити' }).click();
    if (i < 4) await expect.poll(() => progress(page), { timeout: 5000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('word-problems', info.project.name, { done: true, wrongOp, wrongNum });
});
