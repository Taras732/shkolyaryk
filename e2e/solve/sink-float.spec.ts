import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';
import { swipe } from './touch';

const FLOATS = ['качечка', 'мʼячик', 'човник', 'листочок', 'яблуко'];
const SINKS = ['камінчик', 'ключик', 'монетка', 'ложка'];

test('sink-float (preschool): рівень 1, пліт із трьох речей до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'sink-float');
  const sel = (names: string[]) => names.map((n) => `[aria-label="${n}"]`).join(',');
  const floats = page.locator(sel(FLOATS));
  const sinks = page.locator(sel(SINKS));
  await expect(floats.first()).toBeVisible();
  const logs = () => page.evaluate(() => [...document.querySelectorAll('span')].filter((s) => s.textContent === '🪵' && getComputedStyle(s).opacity === '1').length);
  expect(await logs()).toBe(0);

  // Помилка: річ, що тоне, не стає плотом — дощок не додалось, річ зникла з берега.
  const sinkCount = await sinks.count();
  expect(sinkCount, 'на рівні 1 є річ, що тоне').toBeGreaterThan(0);
  await sinks.first().click();
  await expect(sinks).toHaveCount(sinkCount - 1);
  expect(await logs()).toBe(0);

  // Перша річ — пальцем у воду (справжній дотик), решта — торканням.
  const scene = page.locator('img[src*="sea_pond"]').locator('..');
  const s = (await scene.boundingBox())!;
  const first = (await floats.first().boundingBox())!;
  await swipe(page, [{ x: first.x + first.width / 2, y: first.y + first.height / 2 }, { x: s.x + s.width * 0.5, y: s.y + s.height * 0.7 }], 8);
  await expect.poll(logs).toBe(1);
  await midShot(page, 'sink-float', info.project.name);
  for (let k = 2; k <= 3; k++) {
    await floats.first().click();
    await expect.poll(logs).toBe(k);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 12000 });
  note('sink-float', info.project.name, { done: true, wrongChecked: true });
});
