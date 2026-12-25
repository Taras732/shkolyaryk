import { asChild, expect, expectNoSideScroll, test } from './app';

// Помічник без підключеного воркера: пояснення, не біла сторінка.
test('помічник: без воркера — пояснення, без помилок', async ({ page }, info) => {
  test.skip(!!process.env.PW_HOMEWORK_API, 'лише для збірки без VITE_HOMEWORK_API');
  await asChild(page, 'grade2');
  await page.goto('/homework');
  await expect(page.getByText('Що в завданні?')).toBeVisible();
  await expect(page.getByText('Помічник ще не підключений')).toBeVisible();
  await expectNoSideScroll(page);
  await page.screenshot({ path: `docs/night/shots/homework-off-${info.project.name}.png` });
});

// Лише коли збірка з адресою воркера: `npm run e2e:worker` (входить у check).
test('помічник: без входу — вимкнений з поясненням, поле коду не показується', async ({ page }, info) => {
  test.skip(!process.env.PW_HOMEWORK_API, 'потрібна збірка з VITE_HOMEWORK_API');
  await asChild(page, 'grade2');
  await page.goto('/homework');
  await expect(page.getByTestId('homework-off')).toContainText('увійти в акаунт');
  await expect(page.getByText('сімейний код')).toHaveCount(0);
  await expectNoSideScroll(page);
  await page.screenshot({ path: `docs/night/shots/homework-login-${info.project.name}.png` });
});
