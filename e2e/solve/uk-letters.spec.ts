import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { LETTERS, MORE } from '../../src/games/uk-letters/letters';
import { finishButton, midShot, note, openGame, progress } from './helpers';

// emoji → буква (опорні слова й додаткові слова з MORE)
const LETTER_OF = new Map<string, string>();
for (const l of LETTERS) LETTER_OF.set(l.emoji, l.ch);
for (const [ch, words] of Object.entries(MORE)) for (const [, emoji] of words) LETTER_OF.set(emoji, ch);

const TASKS = {
  letter: 'З якої букви починається?',
  picture: 'Що починається з цієї букви?',
  same: 'Знайти таку саму букву',
  heard: 'Знайди букву, яку я скажу!',
} as const;

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`uk-letters (${cl}): рівень 1 до фінішу`, async ({ page }, info) => {
    test.setTimeout(120_000);
    // «Знайди букву, яку я скажу»: ціль лише чути, тож ловимо файл n_<буква>
    await page.addInitScript(() => {
      const w = window as unknown as { __said?: string };
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        const m = /\/audio\/uk\/n_(.+)\.mp3/.exec(decodeURIComponent(this.src));
        if (m) w.__said = m[1];
        return play.call(this);
      };
    });
    await openGame(page, cl, 'uk-letters');
    const finish = finishButton(page);
    const big = page.locator('span[style*="font-size: 96px"]');
    const letterButtons = page.getByRole('button').filter({ hasText: /^[А-ЯІЇЄҐ]$/ });
    const emojiButtons = page.getByRole('button').filter({ hasText: new RegExp([...LETTER_OF.keys()].join('|')) });
    const phase = () => page.getByText(/Пограємо!|^Далі →|З якої букви|Що починається з цієї|Знайди таку саму|Знайди букву, яку/).first();
    let wrongChecked = false, shot = false, answered = 0, maxStars = 0;
    const stars = async () => { await page.waitForTimeout(400); return +(await progress(page)).split('|')[0]; };
    for (let guard = 0; guard < 60; guard++) {
      await expect(finish.or(phase())).toBeVisible({ timeout: 8000 });
      if (await finish.isVisible()) break;
      const intro = page.getByRole('button', { name: /Пограємо!/ });
      if (await intro.isVisible()) { maxStars = 0; await intro.click(); continue; } // нова сесія питань — відлік з нуля
      const next = page.getByRole('button', { name: /^Далі →/ });
      if (await next.isVisible()) { maxStars = 0; await next.click(); continue; }

      const body = await page.locator('body').innerText();
      let target: string; // буква, яку треба вибрати
      let pick: () => Promise<void>, wrongPick: () => Promise<void>;
      if (body.includes(TASKS.letter)) {
        const emoji = await big.innerText();
        target = LETTER_OF.get(emoji.trim())!;
        expect(target, `невідома картинка ${emoji}`).toBeTruthy();
        pick = () => letterButtons.filter({ hasText: new RegExp(`^${target}$`) }).click();
        wrongPick = () => letterButtons.filter({ hasNotText: new RegExp(`^${target}$`) }).first().click();
      } else if (body.includes(TASKS.picture)) {
        target = (await big.innerText()).trim();
        const isTarget = (e: string) => LETTER_OF.get(e) === target;
        const texts = await emojiButtons.allInnerTexts();
        const good = texts.findIndex((t) => isTarget(t.trim()));
        expect(good, `серед ${texts} немає картинки на ${target}`).toBeGreaterThanOrEqual(0);
        pick = () => emojiButtons.nth(good).click();
        wrongPick = () => emojiButtons.nth(good === 0 ? 1 : 0).click();
      } else if (body.includes('Знайти таку саму') || body.includes('Знайди таку саму')) {
        target = (await big.innerText()).trim();
        pick = () => letterButtons.filter({ hasText: new RegExp(`^${target}$`) }).click();
        wrongPick = () => letterButtons.filter({ hasNotText: new RegExp(`^${target}$`) }).first().click();
      } else {
        // на слух: чекаємо, поки прозвучить назва букви, що є серед варіантів
        const said = async () => page.evaluate(() => (window as unknown as { __said?: string }).__said ?? '');
        const have = async () => (await letterButtons.allInnerTexts()).map((t) => t.trim());
        await expect.poll(async () => (await have()).includes(await said()), { timeout: 8000 }).toBe(true);
        target = await said();
        pick = () => letterButtons.filter({ hasText: new RegExp(`^${target}$`) }).click();
        wrongPick = () => letterButtons.filter({ hasNotText: new RegExp(`^${target}$`) }).first().click();
      }
      {
        const now = await stars();
        // нова сесія питань (перевірка → практика без екрана між ними) — відлік з нуля.
        // Сесія скінчилась лише після останнього питання, а там уже ≥ 3 морквинки; падіння з меншого — помилка
        if (now === 0 && maxStars >= 3) maxStars = 0;
        expect(now, 'морквинок поменшало').toBeGreaterThanOrEqual(maxStars);
        maxStars = Math.max(maxStars, now);
      }
      if (!shot) { await midShot(page, 'uk-letters-' + cl, info.project.name); shot = true; }
      if (!wrongChecked && maxStars >= 4) { // помилка посеред сесії, коли зірки вже є
        await wrongPick();
        expect(await stars(), 'після помилки морквинок поменшало').toBeGreaterThanOrEqual(maxStars);
        // помилка: показується правильна відповідь, гра не завершується, питання повертається
        await page.waitForTimeout(2600);
        expect(await finish.isVisible(), 'помилка завершила гру').toBe(false);
        wrongChecked = true;
        await page.evaluate(() => { (window as unknown as { __said?: string }).__said = ''; });
        continue;
      }
      await pick();
      answered++;
      await page.waitForTimeout(1100); // CORRECT_MS 900
      await page.evaluate(() => { (window as unknown as { __said?: string }).__said = ''; });
    }
    await expect(finish).toBeVisible({ timeout: 8000 });
    expect(wrongChecked, 'помилку не було зроблено').toBe(true);
    note('uk-letters-' + cl, info.project.name, { done: true, wrongChecked, answered });
  });
}
