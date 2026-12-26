import { expect, expectNoSideScroll, test } from './app';

// Лише зі збіркою, що знає адресу воркера: `npm run e2e:worker`.
// Воркер підміняємо в браузері: перевіряємо, що йде токен акаунта, а не сімейний код.
const signedIn = () => {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    access_token: 'tok-e2e', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: false }, created_at: '2026-12-01T00:00:00Z' },
  });
};

async function passGate(page: import('@playwright/test').Page) {
  const q = await page.getByText(/^\d+ [×+] \d+ = \?$/).innerText();
  const [a, op, b] = q.replace(' = ?', '').split(' ');
  await page.getByPlaceholder('Введіть число').fill(String(op === '×' ? +a * +b : +a + +b));
  await page.getByPlaceholder('Введіть число').press('Enter');
}

test('для батьків: з входом запити воркера йдуть з токеном, без сімейного коду', async ({ page }) => {
  test.skip(!process.env.PW_HOMEWORK_API, 'потрібна збірка з VITE_HOMEWORK_API');
  const seen: Record<string, string>[] = [];
  const paths: string[] = [];
  await page.route(/w\.invalid/, async (route) => {
    seen.push(route.request().headers());
    paths.push(new URL(route.request().url()).pathname);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: '<b>Звіт</b>', profiles: [], states: {} }) });
  });
  await page.addInitScript((s) => {
    localStorage.setItem('sb-placeholder-auth-token', s);
    localStorage.setItem('shk.homework.code', 'old-code'); // код лише вмикає спільний прогрес, на сервер не йде
    // у акаунта є дитина: без дітей синхронізації нема що слати
    localStorage.setItem('shk_user_u-test_profiles', JSON.stringify([{ id: 'kid-e2e', nickname: 'Тест', age_group: '7-8', avatar_id: 'a1', total_stars: 0 }]));
  }, signedIn());
  await page.goto('/family');
  // синхронізація на старті: сесія зʼявляється не одразу, але /sync має піти без жодних дій
  await expect.poll(() => paths.some((p) => p.endsWith('/sync'))).toBe(true);
  await passGate(page);
  await expect(page.getByText('Вечірній звіт у Telegram')).toBeVisible();
  await page.getByRole('button', { name: 'Показати, що прийде сьогодні' }).click();
  await expect(page.getByText('Звіт', { exact: true })).toBeVisible();
  expect(seen.length).toBeGreaterThan(0);
  for (const h of seen) {
    expect(h.authorization).toBe('Bearer tok-e2e');
    expect(h['x-family-code']).toBeUndefined();
  }
  await expectNoSideScroll(page);
});

test('для батьків: без входу — прохання увійти, запитів до воркера немає', async ({ page }) => {
  test.skip(!process.env.PW_HOMEWORK_API, 'потрібна збірка з VITE_HOMEWORK_API');
  let calls = 0;
  await page.route(/w\.invalid/, async (route) => { calls++; await route.abort(); });
  await page.addInitScript(() => localStorage.setItem('shk.homework.code', 'old-code'));
  await page.goto('/family');
  await passGate(page);
  await expect(page.getByText('Увійдіть в акаунт, щоб прогрес')).toBeVisible();
  expect(calls).toBe(0);
  await expectNoSideScroll(page);
});
