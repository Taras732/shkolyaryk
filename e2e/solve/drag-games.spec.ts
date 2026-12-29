import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../app';
import { midShot, openGame } from './helpers';
import { swipe } from './touch';

// Перетягування пальцем (справжні дотики CDP) і запасний спосіб — дотик.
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
