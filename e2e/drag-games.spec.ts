import type { Locator, Page } from '@playwright/test';
import { expect, test } from './app';
import { midShot, openGame } from './solve/helpers';
import { swipe } from './solve/touch';

// Перетягування пальцем (справжні дотики CDP) і запасний спосіб — дотик. Входить у check (лежить не в solve/).
test.setTimeout(90_000);

const center = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const drag = async (page: Page, from: Locator, to: Locator) => swipe(page, [await center(from), await center(to)], 8);

test('pz-scales: гирю можна перетягнути на шальку й назад, дотик теж працює', async ({ page }, info) => {
  await openGame(page, 'grade3', 'pz-scales');
  const right = page.getByTestId('pan-right');
  const tray = page.getByTestId('tray');
  const inRight = right.getByRole('button', { name: /кг/ });
  const inTray = tray.getByRole('button', { name: /кг/ });
  await expect(inTray.first()).toBeVisible();
  const total = await inTray.count();

  await drag(page, inTray.first(), right);
  await expect(inRight).toHaveCount(1);
  await expect(inTray).toHaveCount(total - 1);
  await midShot(page, 'pz-scales-drag', info.project.name);

  await drag(page, inRight.first(), tray);
  await expect(inRight).toHaveCount(0);
  await expect(inTray).toHaveCount(total);

  // скинули мимо — нічого не змінилось
  await drag(page, inTray.first(), page.getByText(/Задача 1 з/));
  await expect(inTray).toHaveCount(total);

  // запасний спосіб: дотик по гирі
  await inTray.first().click();
  await expect(inRight).toHaveCount(1);
});

test('pz-share (preschool): предмет з кошика на тарілку й назад, дотик теж працює', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pz-share');
  const basket = page.getByTestId('basket');
  const plates = page.getByRole('button', { name: 'покласти на тарілку' });
  await expect(plates.first()).toBeVisible();
  const count = (l: Locator) => l.evaluate((e) => e.querySelectorAll('span').length);
  const start = await count(basket);

  await drag(page, basket, plates.first());
  await expect.poll(() => count(plates.first())).toBe(1);
  await expect.poll(() => count(basket)).toBe(start - 1);
  await midShot(page, 'pz-share-drag', info.project.name);

  await drag(page, plates.first(), basket);
  await expect.poll(() => count(plates.first())).toBe(0);
  await expect.poll(() => count(basket)).toBe(start);

  await plates.nth(1).click();
  await expect.poll(() => count(plates.nth(1))).toBe(1);
});

test('pz-scales: гиря під пальцем тягнеться за пальцем, хоч поле гри збільшене zoom-ом', async ({ page }) => {
  await openGame(page, 'grade3', 'pz-scales');
  const weight = page.getByTestId('tray').getByRole('button', { name: /кг/ }).first();
  await expect(weight).toBeVisible();
  const from = await center(weight);
  const to = await center(page.getByTestId('pan-right'));
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await touch('touchStart', from);
  for (let k = 1; k <= 8; k++) {
    await touch('touchMove', { x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8 });
    await page.waitForTimeout(16);
  }
  const ghost = page.locator('div[aria-hidden][style*="position: fixed"]').filter({ hasText: 'кг' });
  await expect(ghost).toHaveCount(1);
  const g = (await ghost.boundingBox())!;
  await touch('touchEnd');
  await cdp.detach();
  // привид зсунутий translate(-50%,-60%): центр по x під пальцем, по y трохи вище
  expect(Math.abs(g.x + g.width / 2 - to.x), 'зсув привида по x, px').toBeLessThan(6);
  expect(Math.abs(g.y + g.height * 0.6 - to.y), 'зсув привида по y, px').toBeLessThan(6);
  await expect(ghost).toHaveCount(0);
});

test('pz-share: предмет можна перекласти з тарілки на тарілку', async ({ page }) => {
  await openGame(page, 'preschool', 'pz-share');
  const plates = page.getByRole('button', { name: 'покласти на тарілку' });
  await expect(plates.first()).toBeVisible();
  const count = (l: Locator) => l.evaluate((e) => e.querySelectorAll('span').length);
  await plates.first().click();
  await plates.first().click();
  await expect.poll(() => count(plates.first())).toBe(2);
  await drag(page, plates.first(), plates.nth(1));
  await expect.poll(() => count(plates.first())).toBe(1);
  await expect.poll(() => count(plates.nth(1))).toBe(1);
});

test('pz-scales: предмет зник посеред руху — наступне перетягування працює', async ({ page }) => {
  await openGame(page, 'grade3', 'pz-scales');
  const tray = page.getByTestId('tray');
  const right = page.getByTestId('pan-right');
  const weights = tray.getByRole('button', { name: /кг/ });
  await expect(weights.first()).toBeVisible();
  const total = await weights.count();
  const from = await center(weights.first());
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await touch('touchStart', from);
  for (let k = 1; k <= 4; k++) { await touch('touchMove', { x: from.x + k * 10, y: from.y - k * 10 }); await page.waitForTimeout(16); }
  const ghost = page.locator('div[aria-hidden][style*="position: fixed"]').filter({ hasText: 'кг' });
  await expect(ghost).toHaveCount(1);
  // предмет зникає з DOM посеред руху (як при зміні завдання); потім повертаємо вузол, щоб React не загубив його
  await weights.first().evaluate((el) => {
    const w = window as unknown as { __gone: [Node, Node | null, Node] };
    w.__gone = [el.parentNode!, el.nextSibling, el];
    el.remove();
  });
  await touch('touchEnd');
  await page.evaluate(() => {
    const [parent, next, el] = (window as unknown as { __gone: [Node, Node | null, Node] }).__gone;
    parent.insertBefore(el, next);
  });
  await cdp.detach();
  await expect(ghost).toHaveCount(0);
  await drag(page, weights.nth(1), right);
  await expect(right.getByRole('button', { name: /кг/ })).toHaveCount(1);
  await expect(weights).toHaveCount(total - 1);
});
