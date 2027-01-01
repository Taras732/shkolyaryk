import type { Page } from '@playwright/test';
import { asChild, expect, test } from './app';
import { allOff, hint } from '../src/games/pz-lights/core';

// «Далі» не веде в гру, яку дитина сьогодні вже двічі закрила в перші 5 секунд.
test.describe.configure({ timeout: 60_000 });

const lamps = (page: Page) => page.getByRole('button', { name: /^Лампа / });
const read = (page: Page) => lamps(page).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') === 'Лампа світить'));

/** Пройти «Вимкни всі лампи» до найвищого рівня, поки «Далі» не поведе в іншу гру. Повертає її id. */
async function playAndGoNext(page: Page): Promise<string> {
  await page.goto('/game/pz-lights?from=forest');
  for (;;) {
    await expect(lamps(page).first()).toBeVisible();
    for (let b = await read(page); !allOff(b); b = await read(page)) await lamps(page).nth(hint(b, Math.sqrt(b.length))!).tap();
    await page.getByRole('button', { name: 'Далі' }).tap();
    await expect(page.getByRole('button', { name: 'Далі' })).toHaveCount(0);
    const id = /\/game\/([^?]+)/.exec(page.url())![1];
    if (id !== 'pz-lights') return id;
  }
}
const close = async (page: Page) => {
  await page.getByRole('button', { name: 'Назад' }).tap();
  await expect(page.getByRole('button', { name: 'Додому' })).toBeVisible();
};
const menu = async (page: Page) => {
  await expect(page.getByText('Вимкни всі лампи')).toBeAttached();
  return (await page.locator('button').allInnerTexts()).sort();
};

test('«Далі» пропускає гру, двічі закриту одразу; у меню вона лишається', async ({ page }) => {
  await asChild(page, 'grade1');
  await page.goto('/place/forest');
  const before = await menu(page);
  const first = await playAndGoNext(page);
  await close(page);
  expect(await playAndGoNext(page), 'закрита один раз — ще пропонуємо').toBe(first);
  await close(page);
  const second = await playAndGoNext(page);
  expect(second).not.toBe(first);

  await close(page);
  expect(await menu(page)).toEqual(before);
});

test('«Далі» не пропускає гру, у якій дитина побула довше за 5 секунд', async ({ page }) => {
  await asChild(page, 'grade1');
  const first = await playAndGoNext(page);
  for (let k = 0; k < 2; k++) {
    await page.goto(`/game/${first}?from=forest`);
    await expect(page.getByRole('button', { name: 'Назад' })).toBeVisible();
    await page.waitForTimeout(5_200);
    await close(page);
  }
  expect(await playAndGoNext(page)).toBe(first);
});
