import { expect, test } from './app';

// Планшет дитини: вхід був учора (токен прострочений), інтернету або бази немає.
// Дитина має потрапити до своїх ігор, а не на екран входу. Мережу обриває guard з app.ts.
const session = (expiresIn: number, meta: Record<string, unknown>) => JSON.stringify({
  access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: meta, created_at: '2026-12-01T00:00:00Z' },
});
const kid = JSON.stringify([{ id: 'kid-e2e', nickname: 'Тест', age_group: '7-8', class_level: 'grade2', avatar_id: 'rabbit', total_stars: 7, created_at: '2026-12-01T00:00:00Z' }]);

test('прострочений вхід без інтернету: дитина одразу на своїй головній, вхід не стерто', async ({ page }) => {
  await page.addInitScript(([s, k]) => {
    localStorage.setItem('sb-placeholder-auth-token', s);
    localStorage.setItem('shk_user_u-test_profiles', k);
  }, [session(-3600, { consent_privacy_at: '2026-12-01T00:00:00Z' }), kid]);
  await page.goto('/');
  await page.waitForURL(/\/hub/, { timeout: 5_000 });
  await expect(page.getByRole('button', { name: 'Тест' })).toBeVisible();
  await page.goto('/game/compare');
  await expect(page.getByText('Завантаження…')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('sb-placeholder-auth-token'))).not.toBeNull();
  // коли відмова оновлення дійде остаточно, дитина лишається у своєму профілі
  await page.goto('/hub');
  await page.waitForTimeout(12_000);
  await expect(page).toHaveURL(/\/hub/);
  expect(await page.evaluate(() => localStorage.getItem('shk_guest_profiles'))).toBeNull();
});

test('родина з дітьми ще без згоди, інтернету немає: екран згоди не блокує гру', async ({ page }) => {
  await page.addInitScript(([s, k]) => {
    localStorage.setItem('sb-placeholder-auth-token', s);
    localStorage.setItem('shk_user_u-test_profiles', k);
    Object.defineProperty(navigator, 'onLine', { get: () => false });
  }, [session(3600, {}), kid]);
  await page.goto('/');
  await page.waitForURL(/\/hub/, { timeout: 5_000 });
});

test('старе встановлення без входу: дитина грає далі; вхід в акаунт її прогресу на пристрої не стирає', async ({ page }) => {
  const guest = {
    shk_guest_profiles: kid.replace('kid-e2e', 'guest-kid'),
    shk_guest_active_profile_id: 'guest-kid',
    shk_guest_progress: '{"guest-kid":{"compare":{"game_id":"compare","level":3,"stars":3,"history":{},"updated_at":"2026-12-01T00:00:00Z"}}}',
    'shk.tt.v2.guest-kid': '{"6x7":1}',
    'shk.homework.code': 'old-code',
  };
  await page.addInitScript((g) => { if (!localStorage.getItem('shk_guest_profiles')) for (const [k, v] of Object.entries(g)) localStorage.setItem(k, v); }, guest);
  await page.goto('/');
  await page.waitForURL(/\/hub/, { timeout: 5_000 });
  await expect(page.getByRole('button', { name: 'Тест' })).toBeVisible();
  await page.addInitScript((s) => localStorage.setItem('sb-placeholder-auth-token', s), session(3600, { consent_privacy_at: '2026-12-01T00:00:00Z' }));
  await page.goto('/');
  await page.waitForURL(/\/(parents|\?|$)/);
  await page.waitForTimeout(1500);
  const after = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])), Object.keys(guest));
  expect(after).toEqual(guest);
});
