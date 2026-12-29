import { expect } from '@playwright/test';
import { asChild, expectNoSideScroll, test } from './app';

// Старі екрани: без горизонтального прокручування, знімки на обох ширинах.
// SHOT_SUFFIX=before дає знімки «було», типово — «стало».
const SUFFIX = process.env.SHOT_SUFFIX ?? 'after';
const ROUTES = ['after-school', 'day', 'homework', 'placement', 'parents', 'parent', 'family'];

for (const r of ROUTES) {
  test(`старий екран /${r}: без бокового скролу`, async ({ page }, info) => {
    await asChild(page, 'grade2');
    await page.goto(`/${r}`);
    await page.waitForTimeout(600);
    await expectNoSideScroll(page);
    await page.screenshot({ path: `docs/night/shots/old-${r}-${info.project.name}-${SUFFIX}.png`, fullPage: true });
  });
}

// Діагностика за прямою адресою: профіль підтягується, видно вступ і запитання (не «оберіть учня»).
test('діагностика /placement: вступ і запитання за прямою адресою', async ({ page }, info) => {
  await asChild(page, 'grade2');
  await page.goto('/placement');
  await expect(page.getByText('Визначимо твій рівень!')).toBeVisible();
  await expectNoSideScroll(page);
  await page.screenshot({ path: `docs/night/shots/old-placement-intro-${info.project.name}-${SUFFIX}.png`, fullPage: true });
  await page.getByRole('button', { name: /Почати/ }).click();
  await expect(page.getByText('Обери правильну відповідь')).toBeVisible();
  await expectNoSideScroll(page);
  await page.screenshot({ path: `docs/night/shots/old-placement-question-${info.project.name}-${SUFFIX}.png`, fullPage: true });
});
