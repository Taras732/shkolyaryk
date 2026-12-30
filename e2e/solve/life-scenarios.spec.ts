import { expect, test } from '../app';
import { SCENARIOS } from '../../src/games/life-scenarios/core';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

test('life-scenarios (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'life-scenarios');
  await page.getByRole('button', { name: /Почати/ }).click();
  let wrongChecked = false, shot = false, rounds = 5;
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(/Послухати/).first().or(page.locator('body'))).toBeVisible();
    await page.waitForFunction((all) => all.some((t) => document.body.innerText.includes(t)), SCENARIOS.map((s) => s.situation));
    const body = await page.locator('body').innerText();
    const sc = SCENARIOS.find((s) => body.includes(s.situation));
    expect(sc, 'ситуацію не знайдено в банку').toBeTruthy();
    const best = sc!.actions.find((a) => a.isBest)!;
    const bad = sc!.actions.find((a) => !a.isBest)!;
    if (!wrongChecked) {
      // не найкращий вибір: наслідок, потім «Спробувати інакше» — прогрес не росте
      await expectWrongNotCounted(page, async () => {
        await page.getByRole('button', { name: bad.label, exact: true }).click();
        await expect(page.getByText(bad.consequence)).toBeVisible();
        await page.getByRole('button', { name: /Спробувати інакше/ }).click();
      });
      await expect(page.getByRole('button', { name: best.label, exact: true })).toBeVisible();
      wrongChecked = true;
    }
    await page.getByRole('button', { name: best.label, exact: true }).click();
    await expect(page.getByText(best.consequence)).toBeVisible();
    if (!shot) { await midShot(page, 'life-scenarios', info.project.name); shot = true; }
    const before = await progress(page);
    await page.getByRole('button', { name: /^Далі/ }).click();
    // банк L0 має лише 4 ситуації (а не 5): останній «Далі» веде просто на фінал
    await expect.poll(async () => (await finishButton(page).isVisible()) || (await progress(page)) !== before, { timeout: 5000 }).toBe(true);
    if (await finishButton(page).isVisible()) { rounds = i + 1; break; }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('life-scenarios', info.project.name, { done: true, wrongChecked, rounds });
});
