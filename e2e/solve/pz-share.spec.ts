import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame } from './helpers';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`pz-share (${cl}): рівень 1, розкласти порівну до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'pz-share');
    const basket = page.getByTestId('basket');
    const plates = page.getByRole('button', { name: 'покласти на тарілку' });
    const takes = page.getByRole('button', { name: 'забрати з тарілки' });
    const count = (l: ReturnType<typeof page.locator>) => l.evaluate((e) => e.querySelectorAll('span').length);
    let wrongChecked = false, shot = false;
    for (let t = 0; t < 3; t++) {
      await expect(page.getByText(/^Розклади порівну$/)).toBeVisible({ timeout: 5000 });
      const k = await plates.count();
      const n = await count(basket);
      const per = n / k;
      expect(Number.isInteger(per), `${n} предметів на ${k} тарілок без остачі`).toBe(true);
      if (!wrongChecked) {
        // Помилка: усе на одну тарілку → «Не однаково», завдання не зараховано.
        await expectWrongNotCounted(page, async () => {
          for (let i = 0; i < n; i++) await plates.first().click();
          await expect(page.getByText('Не однаково! Переклади')).toBeVisible();
        });
        // вихід із глухого кута: забрати зайве назад у кошик
        for (let i = 0; i < n - per; i++) await takes.first().click();
        expect(await count(plates.first())).toBe(per);
        wrongChecked = true;
      } else {
        for (let i = 0; i < per; i++) await plates.first().click();
      }
      for (let p = 1; p < k; p++) {
        for (let i = 0; i < per; i++) {
          await plates.nth(p).click();
          if (!shot && p === 1 && i === 0 && k > 2) { await midShot(page, 'pz-share-' + cl, info.project.name); shot = true; }
        }
      }
      await expect(page.getByText(`Так! Кожному по ${per}`)).toBeVisible();
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('pz-share-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
