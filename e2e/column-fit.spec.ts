import { asChild, expect, test, type ClassLevel } from './app';

// Ніч 7: на телефоні кнопка «Перевірити» в «Стовпчику» була нижче краю екрана.
for (const cl of ['grade2', 'grade3', 'grade4'] as ClassLevel[]) {
  for (const level of [1, 2, 3]) {
    test(`column-arithmetic: «Перевірити» на екрані без прокрутки, ${cl}, рівень ${level}`, async ({ page }, info) => {
      await asChild(page, cl);
      await page.goto('/game/column-arithmetic');
      if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
      const check = page.getByRole('button', { name: 'Перевірити' });
      await expect(check).toBeVisible();
      const suffix = process.env.SHOT_SUFFIX ?? 'after';
      await page.screenshot({ path: `docs/night/shots/column-fit-${cl}-L${level}-${info.project.name}-${suffix}.png` });
      const vh = page.viewportSize()!.height;
      const bottom = () => check.evaluate((e) => e.getBoundingClientRect().bottom);
      expect(await bottom(), 'низ кнопки до відповіді, px').toBeLessThanOrEqual(vh);
      // клавіші не менші за 44 px
      const keys = await page.locator('button.g-choice').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      expect(keys, 'клавіш 0–9 і «Стерти»').toHaveLength(11);
      expect(Math.min(...keys), 'найнижча клавіша, px').toBeGreaterThanOrEqual(44);
      // найдовша відповідь + підказка «Правильно: …»; дев'ятки бувають і правильною відповіддю (27 + 72), тоді пишемо вісімки
      const [, a, op, b] = (await page.locator('.g-body').textContent())!.match(/(\d+)([+−])(\d+)/)!;
      const wrong = /^9+$/.test(String(op === '+' ? +a + +b : +a - +b)) ? '8' : '9';
      for (let i = 0; i < 6; i++) await page.locator('button.g-choice').getByText(wrong, { exact: true }).click();
      await page.screenshot({ path: `docs/night/shots/column-fit-${cl}-L${level}-${info.project.name}-${suffix}-wrong.png` });
      await check.click();
      const hint = page.getByText(/^Правильно: /);
      await expect(hint).toBeVisible();
      expect(await bottom(), 'низ кнопки з підказкою, px').toBeLessThanOrEqual(vh);
    });
  }
}
