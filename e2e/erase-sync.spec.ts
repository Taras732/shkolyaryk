import type { Page, Route } from '@playwright/test';
import { test, expect, expectNoSideScroll } from './app';

/**
 * Видалення під акаунтом: що робить застосунок, коли сервер не відповідає. База (а в `npm run e2e:worker` ще й
 * воркер) підмінені, назовні нічого не йде.
 */
const KIDS = ['7d0c2f0e-1111-4a4a-8b8b-000000000001', '7d0c2f0e-1111-4a4a-8b8b-000000000002'];
const rows = KIDS.map((id, i) => ({
  id, parent_id: 'u-test', nickname: `Тест ${i + 1}`, age_group: '7-8', class_level: 'grade2', avatar_id: 'rabbit', total_stars: 0, created_at: `2026-12-0${i + 1}T00:00:00Z`,
}));
const withWorker = !!process.env.PW_HOMEWORK_API;

const signedIn = () => {
  const now = Math.floor(Date.now() / 1000);
  return JSON.stringify({
    access_token: 'tok-e2e', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: 'u-test', aud: 'authenticated', role: 'authenticated', email: 'parent@example.test', app_metadata: {}, user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: false }, created_at: '2026-12-01T00:00:00Z' },
  });
};

/** Сервери в памʼяті тесту. `up = false` — звʼязку немає. */
async function servers(page: Page) {
  const s = { dbUp: true, workerUp: true, kids: [...rows], calls: [] as string[] };
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const answer = (r: Route, body: unknown) => r.fulfill({ status: 200, contentType: 'application/json', headers, body: JSON.stringify(body) });
  await page.route(/placeholder\.invalid/, async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
    if (path.includes('/rpc/delete')) s.calls.push(path.split('/').pop()!);
    if (!s.dbUp) return r.abort();
    if (path.endsWith('/rpc/delete_child')) {
      const { child } = r.request().postDataJSON() as { child: string };
      s.kids = s.kids.filter((k) => k.id !== child);
      return answer(r, null);
    }
    return answer(r, path.endsWith('/profiles') && r.request().method() === 'GET' ? s.kids : []);
  });
  await page.route(/w\.invalid/, async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
    if (path.endsWith('/delete')) s.calls.push(path.replace('/explain', ''));
    return s.workerUp ? answer(r, { ok: true, profiles: [], states: {} }) : r.abort();
  });
  await page.addInitScript(([session, kids]) => {
    if (localStorage.getItem('shk_user_u-test_profiles')) return;
    localStorage.setItem('sb-placeholder-auth-token', session);
    localStorage.setItem('shk_user_u-test_profiles', kids);
    for (const k of JSON.parse(kids) as { id: string }[]) localStorage.setItem(`shk.sparks.v1.${k.id}`, '{}');
  }, [signedIn(), JSON.stringify(rows)]);
  return s;
}
const about = (page: Page, id: string) =>
  page.evaluate((kid) => Object.entries(localStorage).filter(([k, v]) => k.includes(kid) || v.includes(kid)).map(([k]) => k), id);

test('дитину видалили без звʼязку: намір чекає й після перезавантаження, а з мережею доходить сам', async ({ page }) => {
  const s = await servers(page);
  await page.goto('/parent');
  await expect(page.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(2);
  s.dbUp = s.workerUp = false;
  await page.getByRole('button', { name: 'Видалити профіль' }).first().click();
  await page.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(page.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(1);
  await expect.poll(() => s.calls).toContain('delete_child');
  expect(await about(page, KIDS[0])).toEqual(['shk.erase.queue.v1']);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(1);
  expect(await about(page, KIDS[0])).toEqual(['shk.erase.queue.v1']);

  s.dbUp = s.workerUp = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => about(page, KIDS[0]), { timeout: 10_000 }).toEqual([]);
  expect(s.kids.map((k) => k.id)).toEqual([KIDS[1]]);
  if (withWorker) expect(s.calls).toContain('/child/delete');
  expect(await about(page, KIDS[1])).toContain(`shk.sparks.v1.${KIDS[1]}`);
});

test('акаунт: сервер не відповів — видно чому, акаунт і діти лишаються', async ({ page }, info) => {
  const s = await servers(page);
  await page.goto('/parent');
  await expect(page.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(2);
  if (withWorker) s.workerUp = false;
  else s.dbUp = false;
  await page.getByRole('button', { name: 'Видалити мій акаунт' }).click();
  await page.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(page.getByRole('alert')).toHaveText('Не вдалося видалити все. Перевірте інтернет і спробуйте ще раз');
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `docs/night/shots/erase-account-failed-${info.project.name}.png` });
  // з воркером до бази справа не дійшла: інакше повторити видалення було б уже нікому
  expect(s.calls).toEqual(withWorker ? ['/account/delete'] : ['delete_user_account']);
  expect(await about(page, KIDS[0])).toContain('shk_user_u-test_profiles');
  await expectNoSideScroll(page);

  s.dbUp = s.workerUp = true;
  await page.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect([...(await about(page, KIDS[0])), ...(await about(page, KIDS[1])), ...(await about(page, 'u-test'))]).toEqual([]);
});
