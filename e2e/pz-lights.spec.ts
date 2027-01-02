import { asChild, expect, test } from './app';
import { allOff, cross, hint, press } from '../src/games/pz-lights/core';
import type { Page } from '@playwright/test';

// Ніч 8: видно, які лампи змінились, і хід можна повернути.
const lamps = (page: Page) => page.getByRole('button', { name: /^Лампа / });
const read = (page: Page) => lamps(page).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') === 'Лампа світить'));
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

async function open(page: Page, level = 3) {
  await asChild(page, 'grade1');
  await page.goto('/game/pz-lights');
  await page.locator(`button[title="Рівень ${level}"]`).click();
  await expect(page.getByText(`Можна за ${{ 1: 1, 2: 2, 3: 4 }[level]}.`)).toBeVisible();
  await expect(lamps(page)).toHaveCount(9);
}

/** Натиснути лампу й одразу на сторінці зчитати рамки: за 0,5 с вони зникають, окремий запит міг би не встигнути. */
const tapAndRead = (page: Page, i: number) => page.evaluate(async (k) => {
  const all = () => [...document.querySelectorAll<HTMLElement>('button.lamp')];
  const t0 = performance.now();
  all()[k].click();
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  while (!document.querySelector('.lamp-ring')) await frame();
  const ringed = all().flatMap((b, n) => (b.querySelector('.lamp-ring') ? [n] : []));
  const cs = getComputedStyle(document.querySelector('.lamp-ring')!);
  const look = { animation: cs.animationName, opacity: cs.opacity, shadow: cs.boxShadow };
  while (document.querySelector('.lamp-ring')) await frame();
  return { ringed, ...look, ms: performance.now() - t0 };
}, i);

/** Центр, край і кут, які не завершують гру з цього поля. */
const safe = (board: boolean[]) => [4, 1, 2].filter((i) => !allOff(press(board, i, 3)));

test('pz-lights: рамка на всьому хрестику близько 0,5 с', async ({ page }) => {
  await open(page);
  for (const i of [4, 1, 2]) {
    const before = await read(page);
    if (!safe(before).includes(i)) continue;
    const r = await tapAndRead(page, i);
    expect(r.ringed).toEqual(sorted(cross(i, 3)));
    expect(r.animation).toBe('lamp-ring');
    expect(r.ms).toBeGreaterThan(400);
    expect(r.ms).toBeLessThan(1000);
    expect(await read(page)).toEqual(press(before, i, 3));
  }
});

test('pz-lights: зі зменшеним рухом рамка є, анімації нема', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const i = safe(await read(page))[0];
  const r = await tapAndRead(page, i);
  expect(r.ringed).toEqual(sorted(cross(i, 3)));
  expect(r.animation).toBe('none');
  expect(r.opacity).toBe('1');
  expect(r.shadow).not.toBe('none');
});

test('pz-lights: вимкнена лампа теж лампочка', async ({ page }) => {
  await open(page);
  await expect(lamps(page).filter({ hasText: '💡' })).toHaveCount(9);
  const filters = await page.locator('.lamp').evaluateAll((bs) => bs.map((b) => [b.classList.contains('on'), getComputedStyle(b.querySelector('.lamp-bulb')!).filter] as const));
  for (const [on, filter] of filters) expect(filter).toBe(on ? 'none' : 'grayscale(1) brightness(0.8)');
  // та сама картинка, що й усюди в застосунку, а не системне емодзі
  await expect(page.locator('.lamp-bulb').first()).toHaveCSS('font-family', /^"?Kids Emoji/);
});

test('pz-lights: крок назад вертає те саме поле', async ({ page }, info) => {
  await open(page);
  const back = page.getByRole('button', { name: 'Крок назад' });
  const counter = page.getByText(/Натискань: \d+/);
  await expect(back).toBeDisabled();
  const fields = [await read(page)];
  for (let k = 0; k < 2; k++) {
    const i = safe(fields[k])[k]; // різні лампи, жодна не завершує гру
    await lamps(page).nth(i).tap();
    fields.push(press(fields[k], i, 3));
    await expect.poll(() => read(page)).toEqual(fields[k + 1]);
  }
  await expect(counter).toContainText('Натискань: 2');

  // обидві кнопки поруч, цілі, на екрані, не менші за 44 px
  const again = page.getByRole('button', { name: 'Почати спочатку' });
  const [x, y] = [(await back.boundingBox())!, (await again.boundingBox())!];
  expect(x.y).toBe(y.y);
  expect(x.x + x.width).toBeLessThanOrEqual(y.x);
  for (const box of [x, y]) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }

  await back.tap();
  await expect.poll(() => read(page)).toEqual(fields[1]);
  await expect(counter).toContainText('Натискань: 1');
  await back.tap();
  await expect.poll(() => read(page)).toEqual(fields[0]);
  await expect(counter).toContainText('Натискань: 0');
  await expect(back).toBeDisabled();

  // знімок із рамкою: зупиняємо її посередині, щоб не ловити пів секунди
  await page.addStyleTag({ content: '.lamp-ring { animation: none !important }' });
  await page.clock.install();
  await lamps(page).nth(safe(fields[0])[0]).tap();
  await expect(page.locator('.lamp-ring').first()).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: `docs/night/shots/pz-lights-ring-${info.project.name}.png` });
});

test('pz-lights: збережений третій рівень цілий, за ним відкривається 4×4', async ({ page }, info) => {
  await asChild(page, 'grade1');
  await page.addInitScript(() => {
    if (localStorage.getItem('shk_guest_progress')) return;
    localStorage.setItem('shk_guest_progress', JSON.stringify({ 'e2e-child': { 'pz-lights': { game_id: 'pz-lights', level: 3, stars: 3, history: {}, updated_at: '2026-01-01T00:00:00.000Z' } } }));
  });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('shk_guest_progress')!)['e2e-child']['pz-lights']);
  const win = async (n: number) => {
    for (let b = await read(page); !allOff(b); b = await read(page)) await lamps(page).nth(hint(b, n)!).tap();
    await expect(page.getByRole('button', { name: 'Ще раз' })).toBeVisible();
  };
  await page.goto('/game/pz-lights');
  await expect(page.getByText('Можна за 4.')).toBeVisible();
  await expect(lamps(page)).toHaveCount(9);
  await win(3);
  await expect.poll(saved).toMatchObject({ level: 4, stars: 3 });

  await page.getByRole('button', { name: 'Далі' }).tap();
  await expect(page.getByText('Можна за 6.')).toBeVisible();
  await expect(lamps(page)).toHaveCount(16);
  const view = page.viewportSize()!;
  for (const b of [lamps(page).first(), lamps(page).last(), page.getByRole('button', { name: 'Крок назад' })]) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  }
  await page.screenshot({ path: `docs/night/shots/pz-lights-4x4-${info.project.name}.png` });
  await win(4);
  await expect.poll(saved).toMatchObject({ level: 4, history: { difficulty: 4 } });

  // наступного разу гра одразу відкривається на 4×4
  await page.goto('/game/pz-lights');
  await expect(lamps(page)).toHaveCount(16);
});
