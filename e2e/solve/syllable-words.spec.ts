import { expect, test } from '../app';
import { SYL_WORDS } from '../../src/games/syllable-build/core';
import { finishButton, midShot, note, openGame, progress } from './helpers';

// Слово в «знайди картинку» лунає лише голосом: ловимо адресу файлу, який гра запускає.
const spoken = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as { __said?: string }).__said ?? '');

test('syllable-words (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __said?: string };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      const m = /\/audio\/uk\/w_(.+)\.mp3/.exec(decodeURIComponent(this.src));
      if (m) w.__said = m[1].toUpperCase();
      return play.call(this);
    };
  });
  await openGame(page, 'preschool', 'syllable-words');
  const grab = page.locator('div[style*="cursor: grab"]');
  let wrongChecked = false, shot = false;
  let joined = ''; // останнє слово з доріжки
  for (let step = 0; step < 6; step++) {
    if (step < 3) {
      await expect(grab).toBeVisible();
      const box = (await grab.boundingBox())!;
      const rail = (await grab.locator('xpath=..').boundingBox())!;
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width / 2, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 10, y, { steps: 3 });
      if (!shot) { await midShot(page, 'syllable-words', info.project.name); shot = true; }
      // тягнемо до правого краю доріжки: злиття на 85 % ходу
      await page.mouse.move(rail.x + rail.width - 40, y, { steps: 12 });
      await page.mouse.up();
      await expect(page.getByText(/^[А-ЯІЇЄҐ]{4}$/).first()).toBeVisible();
      await expect(grab).toHaveCount(0);
      joined = await spoken(page);
      // наступний крок: нова доріжка або перевірка
      await expect(grab.or(page.getByText('Знайди картинку слова'))).toBeVisible({ timeout: 6000 });
      continue;
    }
    await expect(page.getByText('Знайди картинку слова, яке я скажу!')).toBeVisible({ timeout: 6000 });
    const optionTexts = () => page.getByRole('button').allInnerTexts();
    // слово звучить за 0,3 с після входу. До того ще памʼятається слово з доріжки, і його картинка буває серед
    // варіантів як хибна. Перша перевірка ніколи не про нього (syllable-words/core.ts), тож там його не рахуємо.
    let word = SYL_WORDS[0];
    await expect.poll(async () => {
      const said = await spoken(page), texts = (await optionTexts()).join('');
      const w = SYL_WORDS.find((x) => x.word === said);
      if (w && texts.includes(w.emoji) && !(step === 3 && said === joined)) { word = w; return true; }
      return false;
    }, { timeout: 5000 }).toBe(true);
        const options = page.getByRole('button').filter({ hasText: new RegExp(SYL_WORDS.map((x) => x.emoji).join('|')) });
    const target = options.filter({ hasText: word.emoji });
    expect(await target.count(), 'правильна картинка серед варіантів').toBe(1);
    if (!wrongChecked) {
      const wrong = options.filter({ hasNotText: word.emoji }).first();
      await page.waitForTimeout(1200);
      const before = await progress(page);
      await wrong.click();
      await page.waitForTimeout(1500);
      expect(await progress(page), 'помилку зараховано').toBe(before);
      wrongChecked = true;
    }
    await target.click();
    await page.waitForTimeout(300);
    // перед наступною перевіркою слово має змінитися
    (await page.evaluate(() => { (window as unknown as { __said?: string }).__said = ''; }));
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('syllable-words', info.project.name, { done: true, wrongChecked });
});
