import { expect, expectNoSideScroll, test } from './app';

// Supabase тут підмінено: застосунок ходить на http://placeholder.invalid, назовні нічого не йде.
const AUTH = '**/placeholder.invalid/auth/v1/**';

test('вхід без гостя: кнопок «Без акаунта» і «Спробувати без реєстрації» немає', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Продовжити з Google' })).toBeVisible();
  await expect(page.getByText('Зареєструватися')).toBeVisible();
  await expect(page.getByText('Без акаунта')).toHaveCount(0);
  await expect(page.getByText('Спробувати без реєстрації')).toHaveCount(0);
  await expectNoSideScroll(page);
  await page.screenshot({ path: info.outputPath('auth-hello.png') });
});

test('старий /auth веде на вхід поштою', async ({ page }) => {
  await page.goto('/auth');
  await expect(page.getByPlaceholder('Пошта')).toBeVisible();
  await expect(page.getByText('Продовжити як Гість')).toHaveCount(0);
});

test('реєстрація: без згоди з політикою кнопка вимкнена, лист → «Перевірте пошту»', async ({ page }, info) => {
  let body: { data?: Record<string, unknown> } = {};
  await page.route(AUTH, async (route) => {
    const req = route.request();
    if (req.url().includes('/signup')) {
      body = req.postDataJSON();
      return route.fulfill({ json: { id: 'u1', email: 'parent@example.com', identities: [{ id: 'i1' }], user_metadata: body.data } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto('/?sheet=signup');
  await page.getByPlaceholder('Пошта').fill('parent@example.com');
  await page.getByPlaceholder(/Пароль/).fill('secret12');
  const create = page.getByRole('button', { name: 'Створити акаунт' });
  await expect(create).toBeDisabled();
  const privacy = page.getByRole('checkbox').nth(0);
  const photo = page.getByRole('checkbox').nth(1);
  await expect(photo).not.toBeChecked(); // згода на фото — окрема й за замовчуванням вимкнена
  await expectNoSideScroll(page);
  await page.screenshot({ path: info.outputPath('auth-signup.png') });
  await privacy.check();
  await expect(create).toBeEnabled();
  await create.click();
  await expect(page.getByText('Перевірте пошту')).toBeVisible();
  await expect(page.getByText('parent@example.com')).toBeVisible();
  expect(body.data?.consent_photo_ai).toBe(false);
  expect(typeof body.data?.consent_privacy_at).toBe('string');
  await expectNoSideScroll(page);
  await page.screenshot({ path: info.outputPath('auth-check-mail.png') });
});

test('реєстрація: пошта вже зайнята — зрозумілий текст', async ({ page }) => {
  await page.route(AUTH, (route) => route.fulfill({ json: { id: 'u1', email: 'x@example.com', identities: [] } }));
  await page.goto('/?sheet=signup');
  await page.getByPlaceholder('Пошта').fill('x@example.com');
  await page.getByPlaceholder(/Пароль/).fill('secret12');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('button', { name: 'Створити акаунт' }).click();
  await expect(page.getByText('Такий акаунт уже є')).toBeVisible();
});

test('вхід: неправильний пароль — текст українською', async ({ page }, info) => {
  await page.route(AUTH, (route) => route.fulfill({ status: 400, json: { code: 'invalid_credentials', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' } }));
  await page.goto('/?sheet=mail');
  await page.getByPlaceholder('Пошта').fill('parent@example.com');
  await page.getByPlaceholder(/Пароль/).fill('wrong-pass');
  await page.getByRole('button', { name: 'Увійти', exact: true }).click();
  await expect(page.getByText('Пошта або пароль не підходять')).toBeVisible();
  await page.screenshot({ path: info.outputPath('auth-bad-password.png') });
});

test('забули пароль: запит листа', async ({ page }, info) => {
  let hit = false;
  await page.route(AUTH, (route) => {
    if (route.request().url().includes('/recover')) hit = true;
    return route.fulfill({ json: {} });
  });
  await page.goto('/?sheet=mail');
  await page.getByRole('button', { name: 'Забули пароль?' }).click();
  await page.getByPlaceholder('Пошта').fill('parent@example.com');
  await page.getByRole('button', { name: 'Надіслати лист' }).click();
  await expect(page.getByText('ми надіслали лист із посиланням')).toBeVisible();
  expect(hit).toBe(true);
  await page.screenshot({ path: info.outputPath('auth-forgot.png') });
});

test('новий пароль без дійсного посилання: пояснення, не біла сторінка', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page.getByText('Посилання застаріло')).toBeVisible();
  await page.getByRole('button', { name: 'До входу' }).click();
  await expect(page.getByPlaceholder('Пошта')).toBeVisible();
});

test('політика приватності відкривається', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Політика приватності' })).toBeVisible();
});

const signedIn = () => {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: false }, created_at: '2026-12-01T00:00:00Z' },
  });
};

test('профіль дитини: групи малята, дошкільнята, 1–4 клас; малята зберігаються як under_4', async ({ page }, info) => {
  // дитину додає лише акаунт батьків (нових гостей не створюємо)
  await page.addInitScript((s) => localStorage.setItem('sb-placeholder-auth-token', s), signedIn());
  await page.goto('/?add=1');
  await expect(page.getByRole('button', { name: 'малята' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'дошкіл.' })).toBeVisible();
  for (const n of ['1', '2', '3', '4']) await expect(page.getByRole('button', { name: new RegExp(`^${n}\\s*клас`) })).toBeVisible();
  await page.getByPlaceholder('Імʼя дитини').fill('Нік');
  await page.getByRole('button', { name: 'малята' }).click();
  await expectNoSideScroll(page);
  await page.waitForTimeout(400); // дати плитці дозмінити колір
  await page.screenshot({ path: info.outputPath('auth-child-group.png') });
  await page.getByRole('button', { name: 'Готово' }).click();
  await page.waitForURL(/\/parents/); // ?add=1: після «Готово» повертаємось у «Батькам»
  const kids = await page.evaluate(() => JSON.parse(localStorage.getItem('shk_user_u-test_profiles') || '[]'));
  expect(kids[0].age_group).toBe('under_4');
  expect(kids[0].class_level).toBe('preschool');
});

test('без входу дитину не додати: ?add=1 веде на вхід, гостя нема', async ({ page }, info) => {
  await page.goto('/?add=1');
  await expect(page.getByPlaceholder('Імʼя дитини')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('shk_guest_profiles'))).toBeNull();
  await page.screenshot({ path: `docs/night/shots/add-child-no-login-${info.project.name}.png` });
});
