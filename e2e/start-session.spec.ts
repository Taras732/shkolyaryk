import { test, expect } from '@playwright/test';

const session = (meta: Record<string, unknown>) => {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: meta, created_at: '2026-12-01T00:00:00Z' },
  });
};

test('вхід збережено, згоди нема — крок згоди', async ({ page }, info) => {
  await page.addInitScript((s) => localStorage.setItem('sb-placeholder-auth-token', s), session({}));
  await page.goto('/');
  await expect(page.getByText('Перед початком')).toBeVisible();
  await page.screenshot({ path: `docs/night/shots/start-consent-${info.project.name}.png` });
});

test('вхід збережено, згода є, дітей нема — до батьків', async ({ page }, info) => {
  await page.addInitScript((s) => localStorage.setItem('sb-placeholder-auth-token', s), session({ consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: false }));
  await page.goto('/');
  await expect(page).toHaveURL(/\/parents/);
  await page.screenshot({ path: `docs/night/shots/start-parents-${info.project.name}.png` });
});
