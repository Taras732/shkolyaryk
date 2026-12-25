import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../app';
import { finishButton, midShot, openGame } from './helpers';
import { swipe } from './touch';
import { canPour, isSolved, pour, type Tubes } from '../../src/games/pz-sort/core';

// Дошкільні ігри, де треба вести пальцем або розкладати: бот playthrough їх пройти не вміє.
test.setTimeout(90_000);

const center = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const finished = (page: Page) => finishButton(page).isVisible();

test('syllable-words (preschool): дотягнути склади пальцем і дійти до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'syllable-words');
  const slide = page.getByText('Натисни склади, а потім дотягни один до одного!');
  const hand = page.getByText('👆', { exact: true });
  for (let i = 0; i < 3; i++) {
    await expect(slide).toBeVisible();
    await expect(hand).toBeVisible({ timeout: 6000 });
    const left = page.locator('div[style*="cursor: grab"]');
    const right = left.locator('xpath=following-sibling::div[1]');
    if (i === 0) await midShot(page, 'syllable-words', info.project.name);
    await swipe(page, [await center(left), await center(right)]);
    await expect(hand).toBeHidden();
  }
  await expect(page.getByText('Знайди картинку слова, яке я скажу!')).toBeVisible({ timeout: 6000 });
  // слово лише звучить: перебираємо картинки, хибна повертає вибір
  const options = page.locator('button:not([aria-label]):not([title])').filter({ hasText: /^\p{Extended_Pictographic}/u });
  for (let k = 0; k < 14 && !(await finished(page)); k++) {
    await options.nth(k % 3).click({ timeout: 4000 }).catch(() => undefined);
    await page.waitForTimeout(1400);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
});

test('sink-float (preschool): перетягнути речі у воду й доплисти', async ({ page }, info) => {
  await openGame(page, 'preschool', 'sink-float');
  const things = page.locator('div[aria-label][style*="cursor: grab"]');
  await expect(things).toHaveCount(5);
  await midShot(page, 'sink-float', info.project.name);
  const pond = page.locator('img[src="/count/sea_pond.webp"]');
  // 1 рівень: 4 речі плавають, 1 тоне — отже чотирьох вистачить завжди
  for (let i = 0; i < 4; i++) {
    const before = await things.count();
    const planks = await page.getByText('🪵').evaluateAll((els) => els.filter((e) => e.tagName === 'SPAN' && getComputedStyle(e).opacity === '1').length);
    if (planks >= 3) break;
    const to = await center(pond);
    await swipe(page, [await center(things.first()), { x: to.x, y: to.y + 40 }]);
    await expect(things).toHaveCount(before - 1);
    await page.waitForTimeout(300);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 12_000 });
});

test('pz-maze (preschool): провести героя пальцем', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pz-maze');
  await midShot(page, 'pz-maze', info.project.name);
  for (let r = 0; r < 5 && !(await finished(page)); r++) {
    const board = page.locator('div[style*="touch-action: none"][style*="aspect-ratio"]');
    await expect(board).toBeVisible();
    const cells = await board.evaluate((el) => [...el.children]
      .filter((c) => (c as HTMLElement).style.margin === '-3px')
      .map((c) => {
        const s = getComputedStyle(c), b = c.getBoundingClientRect();
        const wall = (v: string) => !/, 0\)$|transparent/.test(v);
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, up: wall(s.borderTopColor), right: wall(s.borderRightColor), down: wall(s.borderBottomColor), left: wall(s.borderLeftColor) };
      }));
    const n = Math.sqrt(cells.length);
    const from = new Map<number, number>([[0, -1]]);
    const queue = [0];
    while (queue.length) {
      const p = queue.shift()!;
      const c = cells[p];
      for (const [q, wall] of [[p - n, c.up], [p + 1, c.right], [p + n, c.down], [p - 1, c.left]] as [number, boolean][])
        if (!wall && !from.has(q)) { from.set(q, p); queue.push(q); }
    }
    const path: number[] = [];
    for (let p = n * n - 1; p !== -1; p = from.get(p)!) path.unshift(p);
    await swipe(page, path.map((p) => cells[p]), 3);
    await page.waitForTimeout(2500);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
});

test('pz-share (preschool): помилка не застрягає, порівну доводить до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pz-share');
  const plates = page.getByRole('button', { name: 'покласти на тарілку' });
  await expect(plates.first()).toBeVisible();
  await midShot(page, 'pz-share', info.project.name);
  // усе на одну тарілку: «не однаково», далі забираємо й ділимо чесно
  while (!(await page.getByText('порожньо').isVisible())) await plates.first().click();
  await expect(page.getByText('Не однаково! Переклади')).toBeVisible();
  const minus = page.getByRole('button', { name: 'забрати з тарілки' }).first();
  while (await minus.isEnabled()) await minus.click();
  for (let k = 0; k < 80 && !(await finished(page)); k++) {
    if (await page.getByText(/^Так! Кожному/).isVisible()) { await page.waitForTimeout(400); continue; }
    const amounts = await plates.evaluateAll((ps) => ps.map((p) => p.querySelectorAll('span').length));
    if (!amounts.length) { await page.waitForTimeout(400); continue; }
    await plates.nth(amounts.indexOf(Math.min(...amounts))).click({ timeout: 2000 }).catch(() => undefined);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
});

test('pz-sort (preschool): розкласти кульки за кольором', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pz-sort');
  const tubes = page.getByRole('button', { name: /^Пробірка \d+$/ });
  await expect(tubes.first()).toBeVisible();
  await midShot(page, 'pz-sort', info.project.name);
  for (let r = 0; r < 5 && !(await finished(page)); r++) {
    const raw = await tubes.evaluateAll((ts) => ts.map((t) => [...t.querySelectorAll('span')].map((s) => /, (rgb\([^)]*\))$/.exec(getComputedStyle(s).background)?.[1] ?? getComputedStyle(s).backgroundColor)));
    if (!raw.length) { await page.waitForTimeout(500); continue; }
    const colors = [...new Set(raw.flat())];
    const start: Tubes = raw.map((t) => t.map((c) => colors.indexOf(c)));
    const cap = Math.max(...start.map((t) => t.length));
    const queue: { t: Tubes; moves: [number, number][] }[] = [{ t: start, moves: [] }];
    const seen = new Set([JSON.stringify(start)]);
    let moves: [number, number][] | null = null;
    while (queue.length) {
      const s = queue.shift()!;
      if (isSolved(s.t, cap)) { moves = s.moves; break; }
      for (let i = 0; i < s.t.length; i++) for (let j = 0; j < s.t.length; j++) {
        if (!canPour(s.t, i, j, cap)) continue;
        const t = pour(s.t, i, j, cap), key = JSON.stringify(t);
        if (!seen.has(key)) { seen.add(key); queue.push({ t, moves: [...s.moves, [i, j]] }); }
      }
    }
    expect(moves, `розкладку не розвʼязати: ${JSON.stringify(start)}`).not.toBeNull();
    for (const [i, j] of moves!) { await tubes.nth(i).click(); await tubes.nth(j).click(); }
    await page.waitForTimeout(3000);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
});
