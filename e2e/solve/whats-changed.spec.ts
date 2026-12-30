import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`whats-changed (${cl}): рівень 1 до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'whats-changed');
    const cells = page.locator('div[style*="grid-template-columns: repeat("] > button');
    const read = () => cells.allInnerTexts();
    let wrongChecked = false, shot = false;
    for (let i = 0; i < 5; i++) {
      await expect(page.getByText('Запамʼятай!').first()).toBeVisible();
      const before = await read();
      expect(before.length).toBeGreaterThanOrEqual(4);
      await page.getByRole('button', { name: /Запам.ятав/ }).click();
      await expect(page.getByText(/Що змінилось\? Натисни/)).toBeVisible();
      await expect(cells.first()).toBeEnabled();
      const after = await read();
      const changed = after.findIndex((e, k) => e !== before[k]);
      expect(changed, 'жодна картка не змінилась').toBeGreaterThanOrEqual(0);
      if (i === 0) {
        // вихід із глухого кута: «Показати ще раз» повертає картки до початкових
        await page.getByRole('button', { name: /Показати ще раз/ }).click();
        expect(await read()).toEqual(before);
        await page.getByRole('button', { name: /Запам.ятав/ }).click();
        await expect(cells.first()).toBeEnabled();
      }
      if (!wrongChecked) {
        await expectWrongNotCounted(page, () => cells.nth((changed + 1) % after.length).click());
        wrongChecked = true;
      }
      if (!shot) { await midShot(page, 'whats-changed-' + cl, info.project.name); shot = true; }
      const p = await progress(page);
      await cells.nth(changed).click();
      if (i < 4) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(p);
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('whats-changed-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
