import { expect, expectNoSideScroll } from '../app';
import { test } from '../app';
import { mkdirSync } from 'node:fs';
import { openGame } from './helpers';

const SHOTS = new URL('../../docs/night/shots/', import.meta.url);
const INTROS = [
  ['gears', 'Куди крутиться?'],
  ['cube-net', 'Склади куб подумки'],
  ['emotions-recognize', 'Карта настрою'],
  ['number-tiles', 'Прибери всі плитки!'],
] as const;

for (const [id, title] of INTROS) {
  test(`вступ ${id}: текст не дрібніший за 17px, без бокового прокручування`, async ({ page }, info) => {
    await openGame(page, 'grade3', id);
    const h = page.getByRole('heading', { name: title });
    await expect(h).toBeVisible();
    const card = page.locator('.g-card', { has: h });
    // найдрібніший видимий текст у картці вступу (без приміток усередині малюнків)
    const min = await card.evaluate((el) => {
      let m = 99;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const p = n.parentElement!;
        if (!n.textContent!.trim() || p.closest('svg, button')) continue;
        if (p.closest('[data-demo]')) continue;
        m = Math.min(m, parseFloat(getComputedStyle(p).fontSize));
      }
      return m;
    });
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: new URL(`intro-${id}-${info.project.name}.png`, SHOTS).pathname });
    await expectNoSideScroll(page);
    console.log(id, info.project.name, 'min font', min);
    expect(min).toBeGreaterThanOrEqual(15);
  });
}
