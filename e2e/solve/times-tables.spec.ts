import { expect, test } from '../app';
import { finishButton, midShot, note, openGame, typeDigits } from './helpers';

for (const level of [1, 2, 3]) test(`times-tables (grade2): таблиця ×2, рівень ${level} до фінішу`, async ({ page }, info) => {
  await openGame(page, 'grade2', 'times-tables');
  if (level > 1) await page.getByTitle(`Рівень ${level}`).click();
  await page.locator('button.g-choice').filter({ hasText: /^×2/ }).click();
  const counter = page.getByText(/^\d+ \/ \d+$/);
  const question = page.locator('div[style*="font-size: 46px"]');
  let wrongChecked = false, shot = false, answered = 0;
  while (!(await finishButton(page).isVisible()) && answered < 30) {
    await expect(question).toBeVisible();
    const [, a, op, b] = (await question.innerText()).match(/^(\d+) (\S) (\d+)/)!;
    const answer = op === '×' ? +a * +b : op === '÷' ? +a / +b : op === '+' ? +a + +b : +a - +b;
    if (!wrongChecked) {
      const before = await counter.innerText();
      await typeDigits(page, answer + 1);
      await page.getByRole('button', { name: 'Перевірити' }).click();
      await expect(page.getByText('Ось як правильно')).toBeVisible();
      await page.getByRole('button', { name: /Спробувати ще раз/ }).click();
      await expect(page.getByText('Ось як правильно')).toHaveCount(0);
      // помилкове питання повертається в чергу, тож «/ N» росте на 1; номер лишається
      expect((await counter.innerText()).split(' / ')[0], 'неправильну відповідь зараховано').toBe(before.split(' / ')[0]);
      wrongChecked = true;
    }
    await typeDigits(page, answer);
    if (!shot) { await midShot(page, level > 1 ? `times-tables-L${level}` : 'times-tables', info.project.name); shot = true; }
    const before = await counter.innerText().catch(() => '');
    await page.getByRole('button', { name: 'Перевірити' }).click();
    answered++;
    await expect.poll(async () => (await finishButton(page).isVisible()) || (await counter.innerText().catch(() => '')).split(' / ')[0] !== before.split(' / ')[0], { timeout: 5000 }).toBe(true);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('times-tables', info.project.name, { done: true, level, wrongChecked, answered });
});
