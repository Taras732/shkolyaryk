import type { Page } from '@playwright/test';
import { asChild, expect, test } from './app';
import { WORDS_BY_LEN } from '../src/games/syllable-build/core';
import { WORDS } from '../src/games/en-topics/words';

// «Склади слово» і «Build the Word»: після другої помилки на тій самій букві видно потрібну плитку.
const UK = Object.values(WORDS_BY_LEN).flat().map((w) => [w.emoji, w.word]);
const EN = WORDS.filter((w) => w.en.length >= 3 && w.en.length <= 5).map((w) => [w.emoji, w.en]);

const tiles = (page: Page) => page.locator('.g-body button:not([aria-label])');
const tipped = (page: Page) => tiles(page).filter({ has: page.locator('.tip-finger') });
const letter = (page: Page, ch: string) => page.locator('.g-body').getByRole('button', { name: ch, exact: true });

for (const [id, words, block] of [['syllable-build', UK, 'sb'], ['en-build', EN, 'enb']] as const) {
  for (const len of [3, 5]) {
    test(`${id}, ${len} букв: підсвітка потрібної плитки після другої помилки`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: len === 5 ? 'reduce' : 'no-preference' });
      await asChild(page, 'preschool');
      await page.addInitScript(([b, n]) => localStorage.setItem(`shk.${b}.v1.e2e-child`, JSON.stringify({ len: Number(n), clean: 0 })), [block, String(len)]);
      await page.goto(`/game/${id}`);
      await expect(tiles(page).first()).toBeVisible();
      // мак намальовано без емодзі: його впізнаємо за самими плитками
      const picture = (await page.locator('.pk-card').innerText()).trim();
      const all = (await tiles(page).allInnerTexts()).map((t) => t.trim());
      const fits = (w: string) => w.length === len && [...w].every((c) => all.filter((t) => t === c).length >= [...w].filter((x) => x === c).length);
      const word = words.find(([emoji, w]) => (emoji === picture || !picture) && fits(w))![1];
      const wrong = (k: number) => letter(page, all.find((t) => t !== word[k] && ![...word].slice(0, k).includes(t))!).first();

      await wrong(0).tap();
      await expect(tipped(page)).toHaveCount(0);
      await wrong(0).tap();
      await expect(tipped(page)).toHaveCount(1);
      await expect(tipped(page)).toContainText(word[0]);
      // не лише колір: рамка й палець; зі зменшеним рухом палець стоїть
      await expect(tipped(page)).toHaveCSS('outline-style', 'solid');
      await expect(page.locator('.tip-finger')).toHaveCSS('animation-name', len === 5 ? 'none' : 'tip-finger');
      const finger = (await page.locator('.tip-finger').boundingBox())!;
      expect(finger.y + finger.height, 'палець на екрані').toBeLessThanOrEqual(page.viewportSize()!.height);

      // буква стала на місце — підсвітки немає, і на наступній рахуємо спочатку
      await tipped(page).tap();
      await expect(tipped(page)).toHaveCount(0);
      await wrong(1).tap();
      await expect(tipped(page)).toHaveCount(0);
      await wrong(1).tap();
      await expect(tipped(page)).toContainText(word[1]);
    });
  }
}
