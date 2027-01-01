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

// Після відповіді воркера: «Дай підказку», «Послухати» і «＋» не менші за 44 px.
test('помічник: кнопки підказки і списку слів не менші за 44 px', async ({ page }, info) => {
  test.skip(!process.env.PW_HOMEWORK_API, 'потрібна збірка з VITE_HOMEWORK_API');
  const now = Math.floor(Date.now() / 1000);
  const session = JSON.stringify({
    access_token: 'tok-e2e', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: true }, created_at: '2026-12-01T00:00:00Z' },
  });
  await page.route(/w\.invalid/, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      readable: true,
      task: 'Прочитай слова',
      steps: ['Подивись на малюнок', 'Прочитай слово вголос'],
      words: [{ en: 'quokka', ua: 'квока', emoji: '🐹' }, { en: 'cat', ua: 'кіт', emoji: '🐱' }],
    }),
  }));
  await page.addInitScript((s) => {
    localStorage.setItem('sb-placeholder-auth-token', s);
    localStorage.setItem('shk_user_u-test_profiles', JSON.stringify([{ id: 'kid-e2e', nickname: 'Тест', age_group: '7-8', class_level: 'grade2', avatar_id: 'a1', total_stars: 0 }]));
  }, session);
  await page.goto('/homework');
  // 1×1 PNG замість фото
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Слова на сторінці')).toBeVisible();
  const listen = page.getByRole('button', { name: 'Послухати quokka' });
  const add = page.getByRole('button', { name: 'Додати quokka у словник' });
  await expect(listen).toBeVisible();
  await expect(add).toBeVisible();
  const atLeast44 = async (b: typeof listen) => {
    const box = await b.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(43.5);
    expect(box!.height).toBeGreaterThanOrEqual(43.5);
  };
  await atLeast44(listen);
  await atLeast44(add);
  // та сама кнопка до і після першої підказки
  await page.screenshot({ path: `docs/night/shots/homework-hint-${info.project.name}.png`, fullPage: true });
  await atLeast44(page.getByRole('button', { name: 'Дай підказку' }));
  await page.getByRole('button', { name: 'Дай підказку' }).click();
  await expect(page.getByText('Подивись на малюнок')).toBeVisible();
  await atLeast44(page.getByRole('button', { name: 'Ще підказку' }));
  await expectNoSideScroll(page);
  await page.screenshot({ path: `docs/night/shots/homework-words-${info.project.name}.png`, fullPage: true });
});
