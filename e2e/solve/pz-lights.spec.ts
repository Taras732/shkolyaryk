import type { Page } from '@playwright/test';
import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';
import { allOff, hint, LEVELS, press, solve } from '../../src/games/pz-lights/core';

const lampsOf = (page: Page) => page.getByRole('button', { name: /^Лампа / });
const readLamps = (page: Page) => lampsOf(page).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') === 'Лампа світить'));

test('pz-lights (grade1): рівень 1, вимкнути всі лампи до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-lights');
  const lamps = lampsOf(page);
  await expect(lamps).toHaveCount(9);
  const read = () => readLamps(page);
  const start = await read();
  expect(start.some(Boolean)).toBe(true);
  await expect(page.getByText('Натисни лампу — зміняться вона і сусідки')).toBeVisible();
  expect(solve(start, 3), 'рівень 1 гаситься одним натисканням').toHaveLength(1);
  const counter = page.getByText(/Натискань: \d+/);

  // «Помилки» в грі немає. Перевіряємо хибний хід і скидання: натискання міняє поле, «Почати спочатку» вертає його.
  const wrongIdx = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => !solve(start, 3)!.includes(i))!;
  await lamps.nth(wrongIdx).click();
  await expect(counter).toContainText('Натискань: 1');
  expect(await read()).toEqual(press(start, wrongIdx, 3));
  await midShot(page, 'pz-lights', info.project.name); // тут, бо одне правильне натискання вже завершує рівень 1
  await page.getByRole('button', { name: /Почати спочатку/ }).click();
  await expect(counter).toContainText('Натискань: 0');
  expect(await read()).toEqual(start);

  const plan = solve(start, 3)!;
  for (const i of plan) await lamps.nth(i).click();
  await expect(page.getByText(/Темно! Усі вимкнено/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-lights', info.project.name, { done: true, wrongChecked: 'reset', presses: plan.length });
});

for (const level of [1, 2, 3, 4] as const) {
  test(`pz-lights (grade1): рівень ${level}, до фінішу лише за підказками, навіть після чужого ходу`, async ({ page }, info) => {
    await openGame(page, 'grade1', 'pz-lights');
    await page.locator(`button[title="Рівень ${level}"]`).click();
    const { n, presses } = LEVELS[level];
    await expect(page.getByText(`Можна за ${presses}.`)).toBeVisible();
    await expect(lampsOf(page)).toHaveCount(n * n);
    const tap = async (i: number) => {
      const before = await readLamps(page);
      await lampsOf(page).nth(i).tap();
      await expect.poll(() => readLamps(page)).toEqual(press(before, i, n));
    };

    // хід не з розвʼязку: далі підказка мусить виходити з того, що на екрані, а не зі старту
    const start = await readLamps(page);
    const stray = start.findIndex((_, i) => !solve(start, n)!.includes(i));
    await tap(stray);

    let used = 0;
    for (let b = await readLamps(page); !allOff(b); b = await readLamps(page)) {
      expect(used, 'підказки ведуть по колу').toBeLessThan(presses + 1); // +1: повернути чужий хід
      await tap(hint(b, n)!);
      used++;
    }
    await expect(page.getByText(/Темно! Усі вимкнено/)).toBeVisible();
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('pz-lights', info.project.name, { done: true, level, hints: used });
  });
}
