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

/** Сервери в памʼяті тесту. `up = false` — звʼязку немає, `hold` — база думає, доки тест не відпустить. */
async function servers(page: Page) {
  const s = { dbUp: true, workerUp: true, kids: [...rows], progress: [] as object[], calls: [] as string[], hold: Promise.resolve() };
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const answer = (r: Route, body: unknown) => r.fulfill({ status: 200, contentType: 'application/json', headers, body: JSON.stringify(body) });
  await page.route(/placeholder\.invalid/, async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
    if (path.includes('/rpc/delete')) s.calls.push(path.split('/').pop()!);
    if (!s.dbUp) return r.abort();
    if (path.endsWith('/rpc/delete_child')) {
      const { child } = r.request().postDataJSON() as { child: string };
      await s.hold;
      s.kids = s.kids.filter((k) => k.id !== child);
      return answer(r, null);
    }
    if (r.request().method() === 'GET' && path.endsWith('/profiles')) return answer(r, s.kids);
    return answer(r, r.request().method() === 'GET' && path.endsWith('/progress') ? s.progress : []);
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

const shot = (page: Page, name: string) => page.screenshot({ path: `docs/night/shots/${name}.png` });
/** Кнопки вікна: цілком на екрані й не менші за 44 px. */
async function bigButtons(page: Page) {
  for (const b of await page.getByRole('dialog').getByRole('button').all()) {
    await expect(b).toBeInViewport({ ratio: 1 });
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
}

test('видалити одну з двох: батьки бачать, що зникне й чим закінчилось; друга грає далі', async ({ page }, info) => {
  const s = await servers(page);
  let release = () => {};
  s.hold = new Promise<void>((r) => { release = r; });
  s.kids[0] = { ...rows[0], total_stars: 5 };
  s.progress = ['compare', 'counting'].map((game_id, i) => ({ profile_id: KIDS[0], game_id, level: 1, stars: 3 - i, history: {}, updated_at: '2026-12-02T00:00:00Z' }));
  await page.goto('/parent');
  const bins = page.getByRole('button', { name: 'Видалити профіль' });
  await expect(page.getByText('5 зірочок')).toBeVisible();
  await expect(bins).toHaveCount(2);
  const bin = (await bins.first().boundingBox())!;
  expect(Math.min(bin.width, bin.height)).toBeGreaterThanOrEqual(44);

  // «Ні» нічого не чіпає
  await bins.first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Тест 1');
  await expect(dialog).toContainText('зірки (5) і пройдені ігри (2)');
  await expect(dialog).toContainText('Повернути це не можна');
  await dialog.getByRole('button', { name: 'Ні' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(bins).toHaveCount(2);

  await bins.first().click();
  await page.waitForTimeout(500);
  await shot(page, `delete-child-ask-${info.project.name}`);
  await bigButtons(page);
  await expectNoSideScroll(page);
  await dialog.getByRole('button', { name: 'Так, видалити' }).dblclick();
  await expect(dialog).toContainText('Видаляємо');
  await expect.poll(() => s.calls).toContain('delete_child');
  await page.waitForTimeout(800);
  await shot(page, `delete-child-busy-${info.project.name}`);
  await expect(dialog.getByRole('button')).toBeDisabled();
  // сервер ще не підтвердив: номер дитини є лише в черзі
  expect(await about(page, KIDS[0])).toEqual(['shk.erase.queue.v1']);

  s.progress = []; // у справжній базі прогрес зникає разом з дитиною
  release();
  await expect(dialog.getByRole('heading')).toHaveText('Видалено');
  await shot(page, `delete-child-done-${info.project.name}`);
  await bigButtons(page);
  expect(s.calls.filter((c) => c === 'delete_child')).toHaveLength(1);
  expect(s.calls.filter((c) => c === '/child/delete')).toHaveLength(withWorker ? 1 : 0);
  expect(await about(page, KIDS[0])).toEqual([]);
  await dialog.getByRole('button', { name: 'Добре' }).click();
  // кабінет одразу показує дитину, що лишилась
  await expect(page.getByText('ПРОГРЕС НАВЧАННЯ')).toBeVisible();
  await shot(page, `delete-child-after-${info.project.name}`);

  await page.goto('/game/coloring');
  await page.locator('svg path[stroke="#3a2a35"]').first().click({ force: true });
  await expect.poll(() => about(page, KIDS[1])).toContainEqual(expect.stringContaining('shk.coloring.v1.'));
  await page.getByRole('button', { name: /Готово/ }).click();
  await expect.poll(() => page.evaluate((kid) => Object.keys(JSON.parse(localStorage.getItem('shk_user_u-test_progress') ?? '{}')[kid] ?? {}), KIDS[1])).toEqual(['coloring']);

  await page.goto('/parent');
  await page.reload();
  await expect(bins).toHaveCount(1);
  await expect(bins).toHaveAccessibleName(/Тест 2/);
  await page.waitForTimeout(1000); // список дітей ще раз приходить з бази
  await expect(bins).toHaveCount(1);
  expect(await about(page, KIDS[0])).toEqual([]);
});

test('сервер мовчить: вікно не тримає батьків, а коли відповів, каже «Видалено»', async ({ page }) => {
  const s = await servers(page);
  let release = () => {};
  s.hold = new Promise<void>((r) => { release = r; });
  await page.goto('/parent');
  await page.getByRole('button', { name: 'Видалити профіль' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(dialog).toContainText('решту зітремо', { timeout: 15_000 });
  await expect(dialog.getByRole('button', { name: 'Добре' })).toBeEnabled();
  release();
  await expect(dialog.getByRole('heading')).toHaveText('Видалено');
  expect(await about(page, KIDS[0])).toEqual([]);
});

test('дитину видалили без звʼязку: намір чекає й після перезавантаження, а з мережею доходить сам', async ({ page }, info) => {
  const s = await servers(page);
  await page.goto('/parent');
  await expect(page.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(2);
  s.dbUp = s.workerUp = false;
  await page.getByRole('button', { name: 'Видалити профіль' }).first().click();
  await page.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(page.getByRole('dialog')).toContainText('Видалено на цьому пристрої, решту зітремо, коли зʼявиться інтернет');
  await shot(page, `delete-child-later-${info.project.name}`);
  await bigButtons(page);
  await page.getByRole('button', { name: 'Добре' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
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

test('подвійний дотик: смітник не видаляє сам, видалення йде один раз, результат не зникає', async ({ page }) => {
  const s = await servers(page);
  await page.goto('/parent');
  const bin = page.getByRole('button', { name: 'Видалити профіль' }).first();
  const dialog = page.getByRole('dialog');
  const yes = dialog.getByRole('button', { name: 'Так, видалити' });
  const middle = async (l: typeof bin) => {
    const b = (await l.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  await bin.click();
  const at = await middle(yes);
  await dialog.getByRole('button', { name: 'Ні' }).click();
  // найгірше місце: смітник на тій самій висоті, де зʼявиться «Так, видалити»
  await bin.evaluate((b, y) => {
    const r = b.getBoundingClientRect();
    b.closest('.pd-scroll')!.scrollTop += r.top + r.height / 2 - y;
  }, at.y);
  const from = await middle(bin);
  await page.touchscreen.tap(from.x, from.y);
  await page.touchscreen.tap(from.x, from.y);
  await expect(yes).toBeVisible();
  expect(s.calls).toEqual([]);

  // два натискання, поки React ще не перемалював вікно
  await page.waitForTimeout(500);
  await yes.evaluate((b: HTMLElement) => { b.click(); b.click(); });
  // і ще один дотик навздогін: сервер відповідає миттєво, але вікно з результатом має лишитись
  await page.waitForTimeout(250);
  const ok = await middle(dialog.getByRole('button'));
  await page.touchscreen.tap(ok.x, ok.y);
  await expect(dialog.getByRole('heading')).toHaveText('Видалено');
  expect(s.calls.filter((c) => c === 'delete_child')).toHaveLength(1);
});

test('низький екран і довге імʼя: текст не вилазить, кнопки видно', async ({ page }, info) => {
  const s = await servers(page);
  s.kids[0] = { ...rows[0], nickname: 'Тестовийдужедовгийнікнеймбезпробілів 1' };
  await page.setViewportSize({ width: info.project.name === 'phone' ? 320 : 600, height: 568 });
  await page.goto('/parent');
  await page.getByRole('button', { name: /Видалити профіль «Тестовий/ }).click();
  await bigButtons(page);
  const side = await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth);
  expect(side).toBeLessThanOrEqual(0);
  await page.waitForTimeout(500);
  await shot(page, `delete-child-small-${info.project.name}`);
});

test('сторінка приватності каже, чого застосунок стерти не може', async ({ page }, info) => {
  await page.goto('/privacy');
  await expect(page.getByText('Чернетка.')).toBeVisible();
  await shot(page, `privacy-top-${info.project.name}`);
  // до кінця сторінки можна догорнути
  const last = page.getByRole('listitem').filter({ hasText: 'Резервні копії' });
  await page.mouse.move(150, 300);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600);
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('listitem').filter({ hasText: 'надіслано в Telegram' })).toBeInViewport({ ratio: 1 });
  await expectNoSideScroll(page);
  await shot(page, `privacy-${info.project.name}`);
});
