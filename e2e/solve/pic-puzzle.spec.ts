import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

test('pic-puzzle (preschool): рівень 1, пазл 2×2 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pic-puzzle');
  const tiles = page.locator('button[aria-label^="Шматок"]');
  await expect(tiles).toHaveCount(4);
  // Який шматок картинки лежить на місці pos: з background-position (0% / 100%).
  const order = async () => tiles.evaluateAll((bs) => bs.map((b) => {
    const cs = getComputedStyle(b);
    return (parseFloat(cs.backgroundPositionY) > 50 ? 2 : 0) + (parseFloat(cs.backgroundPositionX) > 50 ? 1 : 0);
  }));
  let cur = await order();
  expect([...cur].sort(), 'шматки 0..3').toEqual([0, 1, 2, 3]);
  expect(cur.some((v, i) => v !== i), 'пазл перемішано').toBe(true);

  // Помилка: обмін, що ставить шматок не на місце, гру не завершує.
  // Обираємо пару, після якої пазл точно не складений: міняємо два шматки, один з яких уже на місці, або будь-які, якщо жодного.
  const i0 = cur.findIndex((v, i) => v === i);
  const a = i0 >= 0 ? i0 : 0, b = cur.findIndex((_, i) => i !== a && cur[i] !== a && cur[a] !== i);
  const wrongPair = b >= 0 ? [a, b] : [0, 1];
  const before = [...cur];
  await tiles.nth(wrongPair[0]).click();
  await midShot(page, 'pic-puzzle', info.project.name); // вибраний шматок: рамка, не перекрито
  await tiles.nth(wrongPair[1]).click();
  cur = await order();
  const swapped = [...before];
  [swapped[wrongPair[0]], swapped[wrongPair[1]]] = [swapped[wrongPair[1]], swapped[wrongPair[0]]];
  expect(cur).toEqual(swapped);
  if (cur.some((v, i) => v !== i)) {
    await page.waitForTimeout(1200);
    await expect(finishButton(page), 'неправильну розкладку не зараховано').toBeHidden();
  }

  for (let i = 0; i < 4; i++) {
    cur = await order();
    const j = cur.indexOf(i);
    if (j === i) continue;
    await tiles.nth(i).click();
    await tiles.nth(j).click();
  }
  expect(await order()).toEqual([0, 1, 2, 3]);
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pic-puzzle', info.project.name, { done: true, wrongChecked: true });
});
