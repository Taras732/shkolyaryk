import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

test('reverse-sequence (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'reverse-sequence');
  let wrongChecked = false, shot = false;
  for (let i = 0; i < 5; i++) {
    // фаза показу: ряд цифр на екрані 1,5–2 с
    const shown = page.locator('div[style*="font-size: 64px"]');
    await expect(shown).toBeVisible();
    const digits = (await shown.innerText()).trim();
    const answer = digits.split('').reverse().join('');
    await expect(page.getByText('Введи ряд навпаки')).toBeVisible({ timeout: 6000 });
    if (!wrongChecked) {
      // помилка: той самий ряд не навпаки (якщо ряд паліндром, міняємо одну цифру)
      const wrong = digits !== answer ? digits : String((+digits[0] + 1) % 10) + digits.slice(1);
      await expectWrongNotCounted(page, async () => {
        await page.locator('button.g-choice').getByText(wrong[0], { exact: true }).click();
        for (const d of wrong.slice(1)) await page.locator('button.g-choice').getByText(d, { exact: true }).click();
        await page.getByRole('button', { name: 'Перевірити' }).click();
      });
      wrongChecked = true;
    }
    for (const d of answer) await page.locator('button.g-choice').getByText(d, { exact: true }).click();
    if (!shot) { await midShot(page, 'reverse-sequence', info.project.name); shot = true; }
    const before = await progress(page);
    await page.getByRole('button', { name: 'Перевірити' }).click();
    if (i < 4) await expect.poll(() => progress(page), { timeout: 5000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('reverse-sequence', info.project.name, { done: true, wrongChecked });
});
