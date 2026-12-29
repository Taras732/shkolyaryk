import { readFileSync } from 'node:fs';
import { asChild, expect, test, type ClassLevel } from './app';

// Ніч 5: у «Скільки тут?» (5 кружечків) і «Світлофорі» (4 кнопки) ряд відповідей виходив за край
// телефона 390 px; сторінка при цьому не прокручувалась, тож expectNoSideScroll мовчав.
// Перевіряємо кожну кнопку гри на старті: вона цілком в межах екрана по ширині.
const LIST: [string, ClassLevel][] = JSON.parse(
  readFileSync(new URL('./games.generated.json', import.meta.url), 'utf8'),
);

for (const [id, cl] of LIST) {
  test(`кнопки в межах екрана по ширині: ${id}, ${cl}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    await expect(page.getByText('Завантаження…')).toHaveCount(0);
    await page.waitForTimeout(600);
    const out = await page.evaluate(() => {
      const W = window.innerWidth;
      return [...document.querySelectorAll('button')]
        .map((b) => ({ b, r: b.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.left < -1 || r.right > W + 1))
        .map(({ b, r }) => `${b.getAttribute('aria-label') ?? b.textContent?.slice(0, 12)} [${Math.round(r.left)}..${Math.round(r.right)}] з ${W}`);
    });
    expect(out, 'кнопки за краєм екрана').toEqual([]);
  });
}

// «Скільки тут?»: предмети в картці не обрізані краєм картки (дитина рахує всі, а не «скільки видно»).
for (const level of [1, 2, 3]) {
  test(`лічба: усі предмети цілком у картці, рівень ${level}`, async ({ page }) => {
    await asChild(page, 'preschool');
    await page.goto('/game/counting');
    if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
    const imgs = page.locator('img[src^="/count/"]');
    await expect(imgs.first()).toBeVisible();
    await page.waitForTimeout(500);
    const bad = await imgs.evaluateAll((els) => els.map((e) => {
      const card = e.closest('.pk-card') ?? e.parentElement!.parentElement!.parentElement!;
      const a = e.getBoundingClientRect(), c = card.getBoundingClientRect();
      return a.left < c.left - 1 || a.right > c.right + 1 ? `${Math.round(a.left)}..${Math.round(a.right)} у картці ${Math.round(c.left)}..${Math.round(c.right)}` : '';
    }).filter(Boolean));
    expect(bad, 'предмети за краєм картки').toEqual([]);
  });
}

// Ігри зі вступом: перша перевірка бачить лише вступ. Тиснемо «старт» і дивимось поле:
// клітинки й кнопки цілком на екрані по ширині й не обрізані карткою (на телефоні куб і плитки вилазили за край).
const INTRO: [string, ClassLevel, RegExp][] = [
  ['cube-net', 'grade3', /Спробувати/],
  ['number-tiles', 'grade1', /Почати гру/],
  ['gears', 'grade1', /Спробувати/],
  ['command-machine', 'grade1', /Спробувати/],
  ['life-scenarios', 'grade1', /Почати/],
];
for (const [id, cl, start] of INTRO) {
  for (const level of [1, 3]) {
    test(`поле після вступу в межах екрана: ${id}, рівень ${level}`, async ({ page }) => {
      await asChild(page, cl);
      await page.goto(`/game/${id}`);
      if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
      await page.getByRole('button', { name: start }).click();
      await page.waitForTimeout(600);
      const out = await page.evaluate(() => {
        const W = window.innerWidth;
        const body = document.querySelector('.g-body');
        if (!body) return ['немає .g-body'];
        return [...body.querySelectorAll('button, span, img')]
          .map((e) => ({ e, r: e.getBoundingClientRect() }))
          .map(({ e, r }) => {
            // межа — екран, а в картці питання — сама картка (вона обрізає вміст)
            const c = e.closest('.pk-card')?.getBoundingClientRect();
            return { e, r, L: c ? Math.max(0, c.left) : 0, R: c ? Math.min(W, c.right) : W };
          })
          .filter(({ e, r, L, R }) => r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).pointerEvents !== 'none' && (r.left < L - 1 || r.right > R + 1))
          .map(({ e, r, L, R }) => `${e.tagName} «${(e.textContent ?? '').slice(0, 10)}» [${Math.round(r.left)}..${Math.round(r.right)}] у ${Math.round(L)}..${Math.round(R)}`);
      });
      expect(out, 'елементи поля за краєм екрана').toEqual([]);
    });
  }
}
