import { readFileSync, readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test, type ClassLevel } from './app';
import { button, help, level, open } from './puzzle-help';
import { pathLength } from '../src/games/pz-maze/core';
import { LEVELS as PATH } from '../src/games/pz-path/core';
import { minMoves } from '../src/games/pz-hanoi/core';
import { solveTubes } from './solve/tubes';

// Ніч 8: «Не виходить?» є в кожній головоломці й ніде не лягає на поле та відповіді.
const LIST: [string, ClassLevel][] = JSON.parse(readFileSync(new URL('./games.generated.json', import.meta.url), 'utf8'));
// дошкілля, 1 і 4 клас: у них ті самі ігри намальовані по-різному
const PUZZLES = LIST.filter(([id, cl]) => id.startsWith('pz-') && ['preschool', 'grade1', 'grade4'].includes(cl));
/** Ігри, які вміють показати наступний хід. */
const WITH_HINT = ['pz-lights', 'pz-hanoi', 'pz-sort'];

/** Де зараз поле і його кнопки (відносно екрана). */
const fieldBoxes = (page: Page) => page.locator('.g-body, .g-body button').evaluateAll((bs) => bs.map((b) => {
  const r = b.getBoundingClientRect();
  return [r.x, r.y, r.width, r.height].map(Math.round).join(' ');
}));

/** Рядок допомоги забирає місце внизу: жодна кнопка гри не має через це сховатись чи обрізатись (поле або сцена ріжуть вміст). */
const cutButtons = (page: Page) => page.locator('.g-body').evaluate((body) => [...body.querySelectorAll('button')].filter((b) => {
  const r = b.getBoundingClientRect();
  for (let e = b.parentElement!; ; e = e.parentElement!) {
    const c = e.getBoundingClientRect();
    if (getComputedStyle(e).overflowY !== 'visible' && (r.bottom > c.bottom + 1 || r.top < c.top - 1)) return true;
    if (e === body) return false;
  }
}).map((b) => b.getAttribute('aria-label') ?? b.textContent));

/** Кнопки допомоги: цілі на екрані, від 44 px, нічим не накриті й самі не лежать на полі. */
async function expectClear(page: Page, count: number) {
  const bad = await page.evaluate((n) => {
    const row = document.querySelector('[role="group"][aria-label="Допомога"]')!;
    const btns = [...row.querySelectorAll('button')];
    const body = document.querySelector('.g-body')!;
    const clip = body.getBoundingClientRect();
    const out: string[] = btns.length === n ? [] : [`кнопок ${btns.length}, а не ${n}`];
    for (const b of btns) {
      const r = b.getBoundingClientRect();
      const name = b.textContent;
      if (Math.min(r.width, r.height) < 44) out.push(`${name}: менша за 44 px`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${name}: за екраном`);
      if (b.scrollWidth > b.clientWidth) out.push(`${name}: напис не вміщається`);
      if (document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== b) out.push(`${name}: накрита`);
      for (const e of body.querySelectorAll('*')) {
        const q = e.getBoundingClientRect();
        const bottom = Math.min(q.bottom, clip.bottom); // нижче краю поле прокручується, його там не видно
        if (q.width && q.height && q.left < r.right && q.right > r.left && q.top < r.bottom && bottom > r.top) {
          out.push(`${name}: лежить на «${(e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).slice(0, 20)}»`);
          break;
        }
      }
    }
    return out;
  }, count);
  expect(bad).toEqual([]);
}

test('список головоломок повний: кожна тека pz-* перевіряється нижче', () => {
  const dirs = readdirSync(new URL('../src/games', import.meta.url)).filter((d) => d.startsWith('pz-')).sort();
  expect([...new Set(PUZZLES.map(([id]) => id))].sort()).toEqual(dirs);
});

for (const [id, cl] of PUZZLES) {
  test(`«Не виходить?» у ${id}, ${cl}: є на кожному рівні, поля не чіпає`, async ({ page }, info) => {
    const top = id === 'pz-lights' ? 4 : 3;
    await open(page, id, cl, top);
    const hint = WITH_HINT.includes(id) ? 1 : 0;
    for (const lv of [4, 3, 2, 1].filter((l) => l <= top)) {
      await expect(level(page, lv)).toHaveCSS('background-color', 'rgb(240, 138, 36)');
      await page.clock.fastForward(40_000);
      await expect(help(page), 'до 45 с кнопки немає').toHaveCount(0);
      expect(await cutButtons(page), 'кнопки гри обрізано').toEqual([]);
      const before = await fieldBoxes(page);
      await page.clock.fastForward(6_000);
      await expect(help(page)).toBeVisible();
      await expectClear(page, 1);
      await help(page).tap();
      await expect(button(page, 'Інша гра')).toBeEnabled();
      await expect(button(page, 'Підказка')).toHaveCount(hint);
      await expect(button(page, 'Простіше')).toHaveCount(lv > 1 ? 1 : 0);
      await expectClear(page, 1 + hint + (lv > 1 ? 1 : 0));
      expect(await fieldBoxes(page), 'поле не зрушило').toEqual(before);
      if (lv === top) await page.screenshot({ path: `docs/night/shots/stuck-all-${id}-${cl}-${info.project.name}.png` });
      if (lv > 1) await button(page, 'Простіше').tap();
    }
    await button(page, 'Інша гра').tap();
    await expect(page).not.toHaveURL(/\/game\//);
  });
}

/** Робить ходи по одному: на `need * 2`-му кнопка є, до нього немає. Час не чіпаємо. */
async function expectAfterMoves(page: Page, need: number, move: (k: number) => Promise<void>) {
  expect(need).toBeGreaterThan(0);
  for (let k = 0; k < need * 2; k++) {
    await expect(help(page), `після ходів: ${k}`).toHaveCount(0);
    await move(k);
  }
  await expect(help(page)).toBeVisible();
}

test('ходів удвічі більше: pz-hanoi', async ({ page }) => {
  await open(page, 'pz-hanoi', 'grade1', 1);
  const peg = (i: number) => button(page, `Паличка ${i + 1}`);
  await expectAfterMoves(page, minMoves(3), async (k) => {
    await peg(k % 2).tap();
    await peg(1 - (k % 2)).tap();
    await expect(page.getByText(`Ходів: ${k + 1} `)).toBeVisible();
  });
});

for (const cl of ['preschool', 'grade1'] as const) {
  test(`ходів удвічі більше: pz-sort, ${cl}`, async ({ page }) => {
    await open(page, 'pz-sort', cl, 1);
    const tubes = button(page, 'Пробірка');
    const colors = await tubes.evaluateAll((ts) => ts.map((t) => [...t.children].map((c) => getComputedStyle(c).backgroundColor)));
    const need = solveTubes(colors.map((t) => t.map((c) => [...new Set(colors.flat())].indexOf(c))), colors[0].length)!.length;
    // туди й назад: верхні кульки першої пробірки між двома порожніми
    const empty = colors.length - 1;
    await expectAfterMoves(page, need, async (k) => {
      await tubes.nth(k === 0 ? 0 : empty - ((k + 1) % 2)).tap();
      await tubes.nth(empty - (k % 2)).tap();
    });
  });
}

test('ходів удвічі більше: pz-jugs', async ({ page }) => {
  await open(page, 'pz-jugs', 'grade1', 1);
  const text = await page.getByText(/можна за \d+/).innerText();
  await expectAfterMoves(page, Number(/можна за (\d+)/.exec(text)![1]), async (k) => {
    await button(page, k % 2 ? 'Вилити' : 'Налити').first().tap();
    await expect(page.getByText(`Ходів: ${k + 1} `)).toBeVisible();
  });
});

test('ходів удвічі більше: pz-river', async ({ page }) => {
  await open(page, 'pz-river', 'grade1', 1);
  await expectAfterMoves(page, 7, async (k) => {
    await button(page, 'коза').tap();
    await button(page, 'Пливти').tap();
    await expect(page.getByText(new RegExp(`Переправ: ${k + 1}$`))).toBeVisible();
  });
});

test('ходів удвічі більше: pz-path, рахуються всі спроби', async ({ page }) => {
  await open(page, 'pz-path', 'grade1', 1);
  const cells = page.locator('.g-body button[style*="aspect-ratio"]');
  const target = Number(/сумою (\d+)/.exec(await page.getByText(/Знайди шлях із сумою/).innerText())![1]);
  const i = (await cells.allInnerTexts()).findIndex((v) => Number(v) < target);
  await expectAfterMoves(page, PATH[1].len, async () => {
    await cells.nth(i).tap();
    await expect(page.getByText(/^\d+ = \d+$/)).toBeVisible();
    await cells.nth(i).tap(); // крок назад
    await expect(page.getByText('…')).toBeVisible();
  });
});

for (const cl of ['preschool', 'grade1'] as const) {
  test(`ходів удвічі більше: pz-maze, ${cl}`, async ({ page }) => {
    await open(page, 'pz-maze', cl, 1);
    // стіни — рамки клітинок: N, E, S, W
    const grid = page.locator('.g-body div[style*="repeat(4, 1fr)"]');
    const walls = await grid.locator(':scope > div').evaluateAll((cs) => cs.slice(0, 16).map((c) => {
      const s = getComputedStyle(c);
      const on = (w: string, col: string) => parseFloat(w) > 0 && col !== 'rgba(0, 0, 0, 0)';
      return (on(s.borderTopWidth, s.borderTopColor) ? 1 : 0) | (on(s.borderRightWidth, s.borderRightColor) ? 2 : 0)
        | (on(s.borderBottomWidth, s.borderBottomColor) ? 4 : 0) | (on(s.borderLeftWidth, s.borderLeftColor) ? 8 : 0);
    }));
    const box = (await grid.boundingBox())!;
    const tapCell = (i: number) => page.touchscreen.tap(box.x + ((i % 4) + 0.5) * (box.width / 4), box.y + (Math.floor(i / 4) + 0.5) * (box.height / 4));
    const near = walls[0] & 2 ? 4 : 1; // куди зі старту відкрито
    await expectAfterMoves(page, pathLength(walls, 4), (k) => tapCell(k % 2 ? 0 : near));
  });
}

test('pz-sort, preschool: «Крок назад» і «Почати спочатку» після ходу видно цілком', async ({ page }, info) => {
  await open(page, 'pz-sort', 'preschool', 3);
  await button(page, 'Пробірка 1').tap();
  await button(page, 'Пробірка 5').tap();
  await expect(button(page, 'Крок назад')).toBeVisible();
  await page.waitForTimeout(600); // кульки летять
  expect(await cutButtons(page)).toEqual([]);
  await page.screenshot({ path: `docs/night/shots/stuck-all-pz-sort-preschool-move-${info.project.name}.png` });
});

for (const [width, height] of [[360, 740], [375, 667]] as const) {
  test(`малий телефон ${width}×${height}, дошкілля: кнопки pz-sort і pz-share не обрізані`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'розмір задано в самому тесті');
    await page.setViewportSize({ width, height });
    await open(page, 'pz-sort', 'preschool', 3);
    for (const lv of [3, 2, 1]) {
      await level(page, lv).tap();
      const tubes = button(page, 'Пробірка');
      await expect(tubes).toHaveCount(lv === 1 ? 4 : 5);
      await tubes.first().tap();
      await tubes.last().tap();
      await expect(button(page, 'Крок назад')).toBeVisible();
      await page.waitForTimeout(600); // кульки летять
      expect(await cutButtons(page), `pz-sort, рівень ${lv}`).toEqual([]);
      for (const name of ['Крок назад', 'Почати спочатку']) {
        const box = (await button(page, name).boundingBox())!;
        expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(44);
      }
      if (lv === 3) await page.screenshot({ path: `docs/night/shots/small-phone-pz-sort-${width}.png` });
    }

    // чотири тарілки й ✓ — найтісніше поле; скільки тарілок, вирішує випадок
    await page.goto('/game/pz-share');
    const plates = button(page, 'покласти на тарілку');
    await expect(async () => {
      await level(page, 3).tap();
      await expect(plates).toHaveCount(4, { timeout: 200 });
    }).toPass({ timeout: 15_000 });
    const ok = button(page, 'готово');
    await ok.scrollIntoViewIfNeeded();
    await expect(ok, '✓ видно цілком').toBeInViewport({ ratio: 0.98 }); // прокрутка дробова: до 1 px за краєм
    if (height > 700) expect(await cutButtons(page), 'pz-share').toEqual([]);
    await page.screenshot({ path: `docs/night/shots/small-phone-pz-share-${width}.png` });
  });
}

test('нова задача — новий відлік: pz-scales', async ({ page }) => {
  await open(page, 'pz-scales', 'grade1', 1);
  await page.clock.fastForward(46_000);
  await expect(help(page)).toBeVisible();
  let left = Number(/: (\d+) кг/.exec(await page.getByText(/^Зваж /).innerText())![1]);
  for (const w of [5, 2, 1]) if (w <= left) {
    await page.getByTestId('tray').getByRole('button', { name: `${w} кг` }).tap();
    left -= w;
  }
  await expect(page.getByText('Рівно!')).toBeVisible();
  await expect(help(page), 'розвʼязано — допомога не потрібна').toHaveCount(0);
  await expect(page.getByText('Задача 2 з 3')).toBeVisible();
  await expect(help(page)).toHaveCount(0);
  await page.clock.fastForward(46_000);
  await expect(help(page)).toBeVisible();
});

test('нова задача — новий відлік: pz-share', async ({ page }) => {
  await open(page, 'pz-share', 'preschool', 1);
  await page.clock.fastForward(46_000);
  await expect(help(page)).toBeVisible();
  const plates = button(page, 'покласти на тарілку');
  const ok = page.getByText(/^Так! Кожному по/);
  for (let k = 0; !(await ok.count()); k++) {
    expect(k, 'кошик не порожніє').toBeLessThan(20);
    await plates.nth(k % (await plates.count())).tap();
  }
  await expect(help(page), 'розвʼязано — допомога не потрібна').toHaveCount(0);
  await expect(ok).toHaveCount(0);
  await expect(help(page)).toHaveCount(0);
  await page.clock.fastForward(46_000);
  await expect(help(page)).toBeVisible();
});

test('pz-heavier: після хибної відповіді допомога лишається, у новому завданні — новий відлік', async ({ page }) => {
  await open(page, 'pz-heavier', 'grade4', 1);
  const read = async () => {
    const pairs = (await page.getByText(/ важче за /).allInnerTexts()).map((t) => t.split(' важче за ').map((x) => x.trim()));
    return { best: pairs.map((p) => p[0]).find((h) => !pairs.some((p) => p[1] === h))!, worst: pairs.map((p) => p[1]).find((l) => !pairs.some((p) => p[0] === l))! };
  };
  const answer = (x: string) => page.locator('.g-body').getByRole('button', { name: x, exact: true });
  const { best, worst } = await read();
  await page.clock.fastForward(46_000);
  await answer(worst).tap();
  await expect(page.getByRole('button', { name: 'Чому так?' })).toBeVisible();
  await expect(help(page)).toBeVisible();
  await expect(answer(best)).toBeEnabled();
  await answer(best).tap();
  await expect(help(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Чому так?' })).toHaveCount(0);
  await expect(help(page)).toHaveCount(0);
  await page.clock.fastForward(46_000);
  await expect(help(page)).toBeVisible();
});

test('pz-heavier: «Простіше», поки підсвічується хибна відповідь, дає чистий рівень нижче', async ({ page }) => {
  await open(page, 'pz-heavier', 'grade4', 2);
  await page.clock.fastForward(46_000);
  const ask = await page.getByText(/Що най|Хто най/).innerText();
  const pairs = (await page.getByText(/ важче за /).allInnerTexts()).map((t) => t.split(' важче за ').map((x) => x.trim()));
  const wrong = /важч/.test(ask) ? pairs.map((p) => p[1]).find((l) => !pairs.some((p) => p[0] === l))! : pairs.map((p) => p[0]).find((h) => !pairs.some((p) => p[1] === h))!;
  await page.locator('.g-body').getByRole('button', { name: wrong, exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Чому так?' })).toBeVisible();
  await help(page).tap();
  await button(page, 'Простіше').tap();
  await expect(level(page, 1)).toHaveCSS('background-color', 'rgb(240, 138, 36)');
  await expect(page.getByRole('button', { name: 'Чому так?' })).toHaveCount(0);
  // на рівні 1 питають лише про найважчого; нове завдання чисте й живе
  await expect(page.getByText(/Що найважче\?|Хто найважчий\?/)).toBeVisible();
  for (const b of await page.locator('.g-body button:not([aria-label])').all()) await expect(b).toBeEnabled();
});
