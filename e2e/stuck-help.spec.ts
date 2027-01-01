import { asChild, expect, test } from './app';
import { LEVELS, allOff, press, solve } from '../src/games/pz-lights/core';
import type { Page } from '@playwright/test';

// Ніч 8: вихід із глухого кута в головоломках. Перевіряємо на «Лампочках»: там є і ходи, і підказка.
const help = (page: Page) => page.getByRole('button', { name: 'Не виходить?' });
const hintBtn = (page: Page) => page.getByRole('button', { name: 'Підказка' });
const easier = (page: Page) => page.getByRole('button', { name: 'Простіше' });
const other = (page: Page) => page.getByRole('button', { name: 'Інша гра' });
const lamps = (page: Page) => page.getByRole('button', { name: /^Лампа / });
const read = (page: Page) => lamps(page).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') === 'Лампа світить'));
const caption = (page: Page, level: 1 | 2 | 3) => page.getByText(`Можна за ${LEVELS[level].presses}.`);

type Row = { event_name: string; metadata: Record<string, unknown> };
const rows = (page: Page) => page.evaluate(() => (window as unknown as { __rows: Row[] }).__rows);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('shk_guest_progress') ?? '{}')['e2e-child']?.['pz-lights']);

/** Дитина, яка вже відкрила рівень `level` і має дві зірки. */
async function open(page: Page, level: 1 | 2 | 3) {
  await asChild(page, 'grade1');
  await page.addInitScript((lv) => {
    const w = window as unknown as { __rows: unknown[]; __SHK_ANALYTICS__: unknown };
    w.__rows = [];
    w.__SHK_ANALYTICS__ = { send: async (r: unknown[]) => { w.__rows.push(...r); } };
    if (localStorage.getItem('shk_guest_progress')) return;
    localStorage.setItem('shk_guest_progress', JSON.stringify({ 'e2e-child': { 'pz-lights': { game_id: 'pz-lights', level: lv, stars: 2, history: {}, updated_at: '2026-01-01T00:00:00.000Z' } } }));
  }, level);
  await page.clock.install();
  await page.goto('/game/pz-lights');
  await expect(caption(page, level)).toBeVisible();
}

/** Натиснути лампу, яка не завершує гру. */
async function wander(page: Page) {
  const b = await read(page);
  const i = b.findIndex((_, k) => !allOff(press(b, k, 3)));
  await lamps(page).nth(i).tap();
  await expect.poll(() => read(page)).toEqual(press(b, i, 3));
}

test('«Не виходить?»: зʼявляється через 45 с, поле не стрибає', async ({ page }, info) => {
  await open(page, 3);
  await page.clock.fastForward(40_000);
  await expect(help(page)).toHaveCount(0);
  const before = await lamps(page).first().boundingBox();
  await page.screenshot({ path: `docs/night/shots/stuck-help-0-before-${info.project.name}.png` });
  await page.clock.fastForward(6_000);
  await expect(help(page)).toBeVisible();
  expect(await lamps(page).first().boundingBox()).toEqual(before);
  await page.screenshot({ path: `docs/night/shots/stuck-help-1-closed-${info.project.name}.png` });

  await help(page).tap();
  await expect(other(page)).toBeEnabled();
  expect(await lamps(page).first().boundingBox()).toEqual(before);
  await page.screenshot({ path: `docs/night/shots/stuck-help-2-open-${info.project.name}.png` });

  // кнопки цілі, великі, не лежать одна на одній і не на полі
  const field = (await page.getByRole('button', { name: 'Почати спочатку' }).boundingBox())!;
  const view = page.viewportSize()!;
  let right = 0;
  for (const b of [hintBtn(page), easier(page), other(page)]) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(right);
    expect(box.y).toBeGreaterThanOrEqual(field.y + field.height);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    expect(await b.evaluate((e) => e.scrollWidth <= e.clientWidth), 'напис уміщається').toBe(true);
    right = box.x + box.width;
  }
  expect(right).toBeLessThanOrEqual(view.width);

  // дитина пішла грати далі — рядок згорнувся сам
  await wander(page);
  await expect(other(page)).toHaveCount(0);
  await expect(help(page)).toBeVisible();
});

test('«Не виходить?»: зʼявляється, коли ходів удвічі більше, і лишається після «Почати спочатку»', async ({ page }) => {
  await open(page, 2);
  for (let k = 1; k < LEVELS[2].presses * 2; k++) await wander(page);
  await expect(help(page)).toHaveCount(0);
  await wander(page);
  await expect(help(page)).toBeVisible();
  await page.getByRole('button', { name: 'Почати спочатку' }).tap();
  await expect(page.getByText('Натискань: 0')).toBeVisible();
  await expect(help(page)).toBeVisible();
});

test('«Підказка»: доводить до фінішу, зірки повні', async ({ page }, info) => {
  await open(page, 3);
  await page.clock.fastForward(46_000);
  let used = 0;
  while (!allOff(await read(page))) {
    expect(used, 'підказки ведуть по колу').toBeLessThan(LEVELS[3].presses);
    await help(page).tap();
    await hintBtn(page).tap();
    const tip = lamps(page).filter({ has: page.locator('.tip-finger') });
    await expect(tip).toHaveCount(1);
    await expect(help(page)).toBeVisible();
    if (!used) await page.screenshot({ path: `docs/night/shots/stuck-help-3-hint-${info.project.name}.png` });
    await tip.tap();
    await expect(page.locator('.tip-finger')).toHaveCount(0);
    used++;
  }
  // фініш: допомога вже не потрібна
  await expect(help(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ще раз' })).toBeVisible();
  expect(await saved(page)).toMatchObject({ stars: 3, level: 3, history: { mistakes: 0, difficulty: 3 } });
  await expect.poll(async () => (await rows(page)).filter((r) => r.event_name === 'hint_used').length).toBe(used);
});

test('«Простіше»: рівень нижче, прогрес цілий; на першому рівні її немає', async ({ page }) => {
  await open(page, 3);
  const was = await saved(page);
  for (const level of [2, 1] as const) {
    await page.clock.fastForward(46_000);
    await help(page).tap();
    await easier(page).tap();
    await expect(caption(page, level)).toBeVisible();
    await expect(page.getByText('Натискань: 0')).toBeVisible();
    await expect(help(page), 'новий рівень — новий відлік').toHaveCount(0);
    expect(await saved(page)).toEqual(was);
  }
  await page.clock.fastForward(46_000);
  await help(page).tap();
  await expect(other(page)).toBeVisible();
  await expect(easier(page)).toHaveCount(0);

  // пройшла легший — відкритий третій рівень нікуди не дівся
  for (const i of solve(await read(page), 3)!) await lamps(page).nth(i).tap();
  await expect(page.getByRole('button', { name: 'Ще раз' })).toBeVisible();
  expect(await saved(page)).toMatchObject({ level: 3, stars: 3 });
});

test('«Простіше» після рівнів, відкритих щойно: третій рівень лишається, новим його не рахуємо', async ({ page }) => {
  await open(page, 1);
  const win = async () => {
    for (const i of solve(await read(page), 3)!) await lamps(page).nth(i).tap();
    await expect(page.getByRole('button', { name: 'Ще раз' })).toBeVisible();
  };
  for (const level of [2, 3] as const) {
    await win();
    await page.getByRole('button', { name: 'Далі' }).tap();
    await expect(caption(page, level)).toBeVisible();
  }
  for (const level of [2, 1] as const) {
    await page.clock.fastForward(46_000);
    await help(page).tap();
    await easier(page).tap();
    await expect(caption(page, level)).toBeVisible();
  }
  await win();
  expect(await saved(page)).toMatchObject({ level: 3, stars: 3 });
  await page.clock.fastForward(60_000);
  const named = async (name: string) => (await rows(page)).filter((r) => r.event_name === name);
  await expect.poll(async () => (await named('game_finish')).length).toBe(3);
  expect((await named('level_up')).map((r) => r.metadata.level)).toEqual([2, 3]);
});

test('«Простіше»: подвійний дотик до «Не виходить?» не скидає поле', async ({ page }) => {
  await open(page, 3);
  await page.clock.fastForward(46_000);
  await wander(page);
  const b = await read(page);
  const box = (await help(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...at);
  await page.touchscreen.tap(...at);
  await expect(easier(page)).toBeEnabled();
  await expect(caption(page, 3)).toBeVisible();
  expect(await read(page)).toEqual(b);
});

test('«Інша гра»: другий дотик нічого не відкриває в меню, далі меню живе', async ({ page }) => {
  await open(page, 3);
  await page.clock.fastForward(46_000);
  await help(page).tap();
  await expect(other(page)).toBeEnabled();
  const box = (await other(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  // рахуємо кліки, що дійшли до сторінки: що саме лежить під пальцем, залежить від ширини
  await page.evaluate(() => {
    const w = window as unknown as { __clicks: number };
    w.__clicks = 0;
    document.addEventListener('click', () => { w.__clicks++; });
  });
  const clicks = () => page.evaluate(() => (window as unknown as { __clicks: number }).__clicks);
  await page.touchscreen.tap(...at);
  await expect(page).not.toHaveURL(/\/game\//);
  const was = await clicks();
  const menu = page.url();
  await page.touchscreen.tap(...at);
  expect(await clicks(), 'другий дотик не дійшов').toBe(was);
  expect(page.url()).toBe(menu);
  await page.clock.fastForward(1_000);
  await page.touchscreen.tap(...at);
  await expect.poll(clicks, 'меню знову слухає').toBeGreaterThan(was);
});

test('«Інша гра»: вихід без зірок і без помилки', async ({ page }) => {
  await open(page, 3);
  const was = await saved(page);
  await page.clock.fastForward(46_000);
  await wander(page);
  await help(page).tap();
  await other(page).tap();
  await expect(page).not.toHaveURL(/\/game\//);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await saved(page)).toEqual(was);
  await page.clock.fastForward(60_000);
  await expect.poll(async () => (await rows(page)).map((r) => r.event_name)).toContain('game_abandon');
  const names = (await rows(page)).map((r) => r.event_name);
  expect(names).not.toContain('task_answer');
  expect(names).not.toContain('game_finish');
});
