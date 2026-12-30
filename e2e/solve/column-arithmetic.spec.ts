import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

// Цифри відповіді вводяться з одиниць: спершу остання цифра числа.
async function typeFromUnits(page: import('@playwright/test').Page, n: number) {
  for (const d of String(n).split('').reverse()) await page.locator('button.g-choice').getByText(d, { exact: true }).click();
}

test('column-arithmetic (grade2): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade2', 'column-arithmetic');
  let wrongChecked = false, shot = false;
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText('Починай з одиниць')).toBeVisible();
    // два рядки стовпчика: числа, у другому знак дії першим символом
    const rows = await page.locator('div[style*="justify-content: center"][style*="gap: 4px"]').evaluateAll(
      (els) => els.map((e) => (e.textContent ?? '').trim()).filter((t) => /^[+−-]?\d+$/.test(t)).slice(0, 2)); // без рядка зірок прогресу
    const a = Number(rows[0]);
    const op = rows[1][0];
    const b = Number(rows[1].slice(1));
    const answer = op === '+' ? a + b : a - b;
    if (!wrongChecked) {
      await expectWrongNotCounted(page, async () => {
        await typeFromUnits(page, answer > 0 ? answer - 1 : 1);
        await page.getByRole('button', { name: 'Перевірити' }).click();
        await expect(page.getByText(`Правильно: ${answer}`)).toBeVisible();
      });
      wrongChecked = true;
    }
    await typeFromUnits(page, answer);
    if (!shot) { await midShot(page, 'column-arithmetic', info.project.name); shot = true; }
    const before = await progress(page);
    await page.getByRole('button', { name: 'Перевірити' }).click();
    if (i < 4) await expect.poll(() => progress(page), { timeout: 5000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('column-arithmetic', info.project.name, { done: true, wrongChecked });
});
