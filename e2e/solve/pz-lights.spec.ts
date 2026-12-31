import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';
import { press } from '../../src/games/pz-lights/core';

/** Перебір усіх 2^(n·n) наборів натискань (3×3: 512): кожне натискання двічі = нічого. */
function solve(board: boolean[], n: number): number[] {
  const cells = n * n;
  for (let mask = 0; mask < 1 << cells; mask++) {
    let b = board;
    const idx: number[] = [];
    for (let i = 0; i < cells; i++) if (mask & (1 << i)) { b = press(b, i, n); idx.push(i); }
    if (b.every((v) => !v)) return idx;
  }
  throw new Error('нема розв\'язку');
}

test('pz-lights (grade1): рівень 1, вимкнути всі лампи до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-lights');
  const lamps = page.getByRole('button', { name: /^Лампа / });
  await expect(lamps).toHaveCount(9);
  const read = async () => (await lamps.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') === 'Лампа світить')));
  const start = await read();
  expect(start.some(Boolean)).toBe(true);
  await expect(page.getByText('Натисни лампу — зміняться вона і сусідки')).toBeVisible();
  expect(solve(start, 3), 'рівень 1 гаситься одним натисканням').toHaveLength(1);
  const counter = page.getByText(/Натискань: \d+/);

  // «Помилки» в грі немає. Перевіряємо хибний хід і скидання: натискання міняє поле, «Почати спочатку» вертає його.
  const wrongIdx = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => !solve(start, 3).includes(i))
    ?? 0;
  await lamps.nth(wrongIdx).click();
  await expect(counter).toContainText('Натискань: 1');
  expect(await read()).toEqual(press(start, wrongIdx, 3));
  await midShot(page, 'pz-lights', info.project.name); // тут, бо одне правильне натискання вже завершує рівень 1
  await page.getByRole('button', { name: /Почати спочатку/ }).click();
  await expect(counter).toContainText('Натискань: 0');
  expect(await read()).toEqual(start);

  const plan = solve(start, 3);
  for (const i of plan) await lamps.nth(i).click();
  await expect(page.getByText(/Темно! Усі вимкнено/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-lights', info.project.name, { done: true, wrongChecked: 'reset', presses: plan.length });
});
