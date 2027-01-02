import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`shop-coins (${cl}): рівень 1, набрати рівно ціну до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'shop-coins');
    const done = page.getByRole('button', { name: 'Готово' });
    let wrongChecked = false, shot = false;
    for (let r = 0; r < 4; r++) {
      const ask = page.getByText(/Ціна — \d+/);
      await expect(ask).toBeVisible({ timeout: 6000 });
      const price = Number(/Ціна — (\d+)/.exec(await ask.innerText())![1]);
      const nominals = (await page.getByRole('button', { name: /^Покласти \d+ грн$/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')!)))
        .map((l) => Number(/\d+/.exec(l)![0])).sort((a, b) => b - a);
      // жадібно: найбільші номінали першими (номінали гри кратні, тож це точно)
      let left = price;
      for (const v of nominals) while (left >= v) { await page.getByRole('button', { name: `Покласти ${v} грн`, exact: true }).click(); left -= v; }
      expect(left).toBe(0);
      await expect(page.locator('[aria-live=polite]')).toContainText(`${price} `);
      if (!shot) { await midShot(page, 'shop-coins-' + cl, info.project.name); shot = true; }
      if (!wrongChecked) {
        // Помилка: зайва гривня — «Забагато», раунд не зараховано; прибрати її і здати правильно.
        await expectWrongNotCounted(page, async () => {
          await page.getByRole('button', { name: 'Покласти 1 грн', exact: true }).click();
          await done.click();
          await expect(page.getByText('Забагато — забери щось із прилавка')).toBeVisible();
        });
        await page.getByRole('button', { name: 'Забрати 1 грн' }).last().click();
        wrongChecked = true;
      }
      const before = await progress(page);
      await done.click();
      if (r < 3) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('shop-coins-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
