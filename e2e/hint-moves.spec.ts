import type { Locator, Page } from '@playwright/test';
import { expect, test, type ClassLevel } from './app';
import { button, help, level, open } from './puzzle-help';
import { canPour, isSolved, pour, type Tubes } from './solve/tubes';

// Ніч 8: «Підказка» у «Вежі» й «Сортуй кольори» показує, звідки й куди; у глухому куті — крок назад.
const shot = (page: Page, name: string, project: string) => page.screenshot({ path: `docs/night/shots/hint-${name}-${project}.png` });
const finish = (page: Page) => page.getByRole('button', { name: 'Ще раз' });
const from = (page: Page) => page.locator('.tip-from');
const to = (page: Page) => page.locator('.tip-to');
const withFinger = (page: Page, spots: Locator) => spots.filter({ has: page.locator('.tip-finger') });

async function askHint(page: Page) {
  await help(page).tap();
  await button(page, 'Підказка').tap();
}

/** Палець увесь на екрані й не лежить на сусідній паличці чи пробірці. */
const fingerProblems = (page: Page) => page.evaluate(() => {
  const f = document.querySelector('.tip-finger')!;
  const r = f.getBoundingClientRect();
  const out: string[] = [];
  if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) out.push('за екраном');
  for (const b of document.querySelectorAll('.g-body button')) {
    const q = b.getBoundingClientRect();
    if (!b.contains(f) && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1) out.push(`лежить на «${b.getAttribute('aria-label') ?? b.textContent}»`);
  }
  return out;
});

/** Один хід лише за тим, що показано: торкнутись там, де палець, і ще раз, куди він перейшов. */
async function followHint(page: Page, spots: Locator, shots?: (step: 'from' | 'to') => Promise<unknown>) {
  await askHint(page);
  const source = withFinger(page, spots);
  await expect(source).toHaveCount(1);
  await expect(source.locator('.tip-from').first(), 'обведено те, що переїде').toBeVisible();
  const target = spots.filter({ has: page.locator('.tip-to') });
  await expect(target).toHaveCount(1);
  expect(await from(page).count()).toBe(await to(page).count());
  expect(await fingerProblems(page)).toEqual([]);
  await shots?.('from');
  const goal = await target.getAttribute('aria-label');
  await source.tap();
  await expect(withFinger(page, spots)).toHaveAttribute('aria-label', goal!);
  expect(await fingerProblems(page)).toEqual([]);
  await shots?.('to');
  await withFinger(page, spots).tap();
  await expect(page.locator('.tip-finger, .tip-from, .tip-to')).toHaveCount(0);
}

for (const lv of [1, 3] as const) {
  test(`pz-hanoi, рівень ${lv}: після чужих ходів — до фінішу лише за підказками`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await open(page, 'pz-hanoi', 'grade1', lv);
    const pegs = button(page, 'Паличка');
    for (const [a, b] of [[0, 1], [0, 2], [1, 0]]) { await pegs.nth(a).tap(); await pegs.nth(b).tap(); }
    await expect(page.getByText('Ходів: 3 ')).toBeVisible();
    await page.clock.fastForward(46_000);
    let used = 0;
    while (await page.getByText('Вежа на місці!').count() === 0) {
      expect(used, 'підказки ведуть по колу').toBeLessThan(32);
      await followHint(page, pegs, used === 4 ? (step) => shot(page, `hanoi-L${lv}-${step}`, info.project.name) : undefined);
      used++;
      await expect(page.getByText(`Ходів: ${3 + used} (`)).toBeVisible();
    }
    await expect(finish(page)).toBeVisible();
  });
}

test('pz-hanoi: свій хід прибирає підказку', async ({ page }) => {
  await open(page, 'pz-hanoi', 'grade1', 1);
  const pegs = button(page, 'Паличка');
  await pegs.nth(0).tap(); await pegs.nth(1).tap();
  await page.clock.fastForward(46_000);
  await askHint(page);
  const other = pegs.filter({ hasNot: page.locator('.tip-finger') });
  await other.first().tap();
  await expect(page.locator('.tip-finger')).toHaveCount(0);
});

const tubesOf = (page: Page) => button(page, 'Пробірка');
/** Що в пробірках на екрані: номери кольорів знизу вгору. */
async function readTubes(page: Page): Promise<Tubes> {
  const raw = await tubesOf(page).evaluateAll((ts) => ts.map((t) => [...t.children].filter((c) => !c.matches('.tip-to, .tip-finger')).map((c) => getComputedStyle(c).backgroundColor)));
  const palette = [...new Set(raw.flat())].sort();
  return raw.map((t) => t.map((c) => palette.indexOf(c)));
}

for (const [cl, lv] of [['preschool', 3], ['grade1', 3], ['grade4', 1]] as [ClassLevel, 1 | 3][]) {
  test(`pz-sort, ${cl}, рівень ${lv}: до фінішу лише за підказками`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await open(page, 'pz-sort', cl, lv);
    await page.clock.fastForward(46_000);
    const cap = (await readTubes(page))[0].length;
    for (let used = 0; !isSolved(await readTubes(page), cap); used++) {
      expect(used, 'підказки ведуть по колу').toBeLessThan(25);
      await followHint(page, tubesOf(page), used === 4 ? async (step) => {
        await page.waitForTimeout(500); // кульки піднялись
        await shot(page, `sort-${cl}-L${lv}-${step}`, info.project.name);
      } : undefined);
    }
    await expect(finish(page)).toBeVisible();
  });
}

const key = (t: Tubes) => t.map((x) => x.join('')).sort().join('|');
const nexts = (t: Tubes, cap: number) => t.flatMap((_, a) => t.flatMap((__, b) => (canPour(t, a, b, cap) ? [{ move: [a, b] as const, t: pour(t, a, b, cap) }] : [])));
/** Найближчий до початку глухий кут: ходи до нього; null — на цьому полі глухих кутів немає. */
function pathToDeadEnd(start: Tubes, cap: number) {
  const live = new Set<string>();
  const solvable = (t: Tubes) => {
    const seen = new Set<string>();
    const stack = [t];
    while (stack.length) {
      const s = stack.pop()!;
      if (isSolved(s, cap) || live.has(key(s))) { live.add(key(t)); return true; }
      if (seen.has(key(s))) continue;
      seen.add(key(s));
      stack.push(...nexts(s, cap).map((n) => n.t));
    }
    return false;
  };
  const seen = new Set([key(start)]);
  const queue: { t: Tubes; path: (readonly [number, number])[] }[] = [{ t: start, path: [] }];
  for (const { t, path } of queue) {
    if (!solvable(t)) return path;
    for (const n of nexts(t, cap)) if (!seen.has(key(n.t))) { seen.add(key(n.t)); queue.push({ t: n.t, path: [...path, n.move] }); }
  }
  return null;
}

/** Рівень 3, де глухий кут є (майже кожне поле; якщо ні — беремо нове). Повертає ходи до нього. */
async function openWithDeadEnd(page: Page) {
  await open(page, 'pz-sort', 'grade1', 3);
  for (let k = 0; k < 10; k++) {
    await expect(tubesOf(page)).toHaveCount(7);
    const path = pathToDeadEnd(await readTubes(page), 4);
    if (path) return path;
    await level(page, 2).tap();
    await expect(tubesOf(page)).toHaveCount(6);
    await level(page, 3).tap();
  }
  throw new Error('десять полів поспіль без глухого кута');
}

test('pz-sort, глухий кут: замість ходу — «Крок назад», і палець тримається, доки не зʼявиться хід', async ({ page }, info) => {
  const path = await openWithDeadEnd(page);
  const tubes = tubesOf(page);
  const start = await readTubes(page);
  const back = button(page, 'Крок назад');
  await expect(back).toBeDisabled();
  for (const [a, b] of path) { await tubes.nth(a).tap(); await tubes.nth(b).tap(); }
  await expect(page.getByText(`Ходів: ${path.length}`)).toBeVisible();
  // ще один хід углиб, якщо він є: тоді назад треба двічі
  const dead = await readTubes(page);
  const deeper = nexts(dead, 4).find((n) => key(n.t) !== key(dead));
  if (deeper) { await tubes.nth(deeper.move[0]).tap(); await tubes.nth(deeper.move[1]).tap(); }

  await page.clock.fastForward(46_000);
  await askHint(page);
  const advice = page.getByText('Звідси вже не розкласти');
  await expect(advice).toBeVisible();
  await expect(back.locator('.tip-finger')).toHaveCount(1);
  await expect(page.locator('.tip-from, .tip-to')).toHaveCount(0);
  await shot(page, 'sort-dead-end', info.project.name);
  if (deeper) {
    await back.tap();
    expect(await readTubes(page)).toEqual(dead);
    await expect(back.locator('.tip-finger'), 'ще глухий кут').toHaveCount(1);
  }
  await back.tap();
  await expect(page.locator('.tip-finger')).toHaveCount(0);
  await expect(advice).toHaveCount(0);
  await followHint(page, tubes); // звідси знову є хід

  await button(page, 'Почати спочатку').tap();
  await expect(page.getByText('Ходів: 0')).toBeVisible();
  expect(await readTubes(page)).toEqual(start);
  await expect(back).toBeDisabled();
});

test('pz-sort: «Почати спочатку» теж виводить із глухого кута, порада зникає', async ({ page }) => {
  const path = await openWithDeadEnd(page);
  const tubes = tubesOf(page);
  for (const [a, b] of path) { await tubes.nth(a).tap(); await tubes.nth(b).tap(); }
  await page.clock.fastForward(46_000);
  await askHint(page);
  await button(page, 'Почати спочатку').tap();
  await expect(page.getByText('Звідси вже не розкласти')).toHaveCount(0);
  await expect(page.locator('.tip-finger')).toHaveCount(0);
});
