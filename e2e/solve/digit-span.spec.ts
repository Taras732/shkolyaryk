import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`digit-span (${cl}): рівень 1 до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'digit-span');
    const key = (d: string) => page.locator('button.g-choice').getByText(d, { exact: true }).click();
    const shownDigits = page.locator('div[style*="font-size: 64px"]');
    let wrongChecked = false, shot = false;
    for (let i = 0; i < 5; i++) {
      await expect(shownDigits).toBeVisible();
      const digits = (await shownDigits.innerText()).trim();
      await page.getByRole('button', { name: /Запам.ятав/ }).click();
      await expect(page.getByText('Введи цифри')).toBeVisible();
      if (i === 0) {
        // вихід із глухого кута: «Показати ще раз» повертає той самий ряд
        await page.getByRole('button', { name: /Показати ще раз/ }).click();
        await expect(shownDigits).toHaveText(digits);
        await page.getByRole('button', { name: /Запам.ятав/ }).click();
        await expect(page.getByText('Введи цифри')).toBeVisible();
      }
      if (!wrongChecked) {
        const wrong = String((+digits[0] + 1) % 10) + digits.slice(1);
        await expectWrongNotCounted(page, async () => {
          for (const d of wrong) await key(d);
          await page.getByRole('button', { name: 'Перевірити' }).click();
        });
        wrongChecked = true;
      }
      for (const d of digits) await key(d);
      if (!shot) { await midShot(page, 'digit-span-' + cl, info.project.name); shot = true; }
      const before = await progress(page);
      await page.getByRole('button', { name: 'Перевірити' }).click();
      if (i < 4) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('digit-span-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
