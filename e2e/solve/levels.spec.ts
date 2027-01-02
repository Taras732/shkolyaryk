import { mkdirSync, readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { expect, test, type ClassLevel } from '../app';
import { payloadOf, roundOf } from '../play-state';
import { cross, isDone, startState, trouble, type RiverState, type RiverTask } from '../../src/games/pz-river/core';
import { canAdd, type PathTask } from '../../src/games/pz-path/core';
import { step, type Dir } from '../../src/games/pz-maze/core';
import { move as slide, neighbours } from '../../src/games/slide-puzzle/core';
import { canConnect, isValidPair, type BoardGrid } from '../../src/games/number-tiles/generate';
import { empty, fill, pour as pourJug, solved, type JugTask } from '../../src/games/pz-jugs/core';
import { WORDS, enKey } from '../../src/games/en-topics/words';
import { LETTERS, MORE } from '../../src/games/uk-letters/letters';
import { digitButton, finishButton, midShot, note, openGame } from './helpers';
import { swipe } from './touch';
import { canPour, isSolved as tubesDone, pour, type Tubes } from './tubes';
import { at, pos, solve as solveTraffic, type Car } from './traffic-rules';

/**
 * Рівні 2 і 3 (і 1 для en-topics) ігор, які перебором не пройти. Завдання беремо зі стану гри (payload),
 * а ходимо лише так, як дитина: дотиком по тому, що на екрані. Гра «не доходить до фінішу» = тупик.
 */
type Solver = (page: Page, level: number, mid: () => Promise<void>) => Promise<void>;
const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const center = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Найкоротший шлях від стану до мети: список ходів. */
function bfs<S, M>(start: S, done: (s: S) => boolean, next: (s: S) => [S, M][], key: (s: S) => string = (s) => JSON.stringify(s)): M[] {
  const prev = new Map<string, { from: string; move: M } | null>([[key(start), null]]);
  let frontier = [start];
  while (frontier.length) {
    const wave: S[] = [];
    for (const s of frontier) {
      if (done(s)) {
        const moves: M[] = [];
        for (let k = key(s); prev.get(k); k = prev.get(k)!.from) moves.unshift(prev.get(k)!.move);
        return moves;
      }
      for (const [n, move] of next(s)) {
        if (prev.has(key(n))) continue;
        prev.set(key(n), { from: key(s), move });
        wave.push(n);
      }
    }
    frontier = wave;
  }
  throw new Error(`розв'язку немає: ${JSON.stringify(start)}`);
}

/** Чекаємо наступного завдання: номер раунду змінився або гра скінчилась. */
async function untilNext(page: Page, before: number) {
  await expect.poll(async () => (await finishButton(page).isVisible()) || (await roundOf(page)) !== before, { timeout: 12_000, message: 'правильну відповідь не зараховано' }).toBe(true);
}
/** Ігри з кількома завданнями: розв'язати кожне. */
const rounds = (one: (page: Page, p: never, mid: () => Promise<void>) => Promise<void>): Solver => async (page, _level, mid) => {
  for (let i = 0; i < 12 && !(await finishButton(page).isVisible()); i++) {
    const at = await roundOf(page);
    await one(page, await payloadOf<never>(page), mid);
    await untilNext(page, at);
  }
};
/** Що щойно прозвучало: файл `/audio/uk/<ключ>.mp3`. */
const hear = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __said: string[] };
  w.__said = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    const m = /\/audio\/uk\/(.+)\.mp3/.exec(decodeURIComponent(this.src));
    if (m) w.__said.push(m[1]);
    const en = /\/audio\/en\/(.+)\.mp3/.exec(decodeURIComponent(this.src));
    if (en) (window as unknown as { __en?: string }).__en = en[1];
    return play.call(this);
  };
});
const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said.at(-1) ?? '');
const forget = (page: Page) => page.evaluate(() => { (window as unknown as { __said: string[] }).__said = []; });

const maze: Solver = async (page, _level, mid) => {
  const { n, walls, kid } = await payloadOf<{ n: number; walls: number[]; kid?: boolean }>(page);
  const path = bfs(0, (p) => p === n * n - 1, (p) => (['up', 'right', 'down', 'left'] as Dir[]).filter((d) => step(walls, n, p, d) !== p).map((d): [number, Dir] => [step(walls, n, p, d), d]));
  await mid();
  if (kid) {
    const box = (await page.locator('div[style*="touch-action: none"]').filter({ has: page.locator('img') }).boundingBox())!;
    let p = 0;
    const cells = [0, ...path.map((d) => (p = step(walls, n, p, d)))];
    await swipe(page, cells.map((i) => ({ x: box.x + ((i % n) + 0.5) * (box.width / n), y: box.y + (Math.floor(i / n) + 0.5) * (box.height / n) })), 4);
    return;
  }
  const label: Record<Dir, string> = { up: 'Вгору', down: 'Вниз', left: 'Ліворуч', right: 'Праворуч' };
  for (const d of path) await btn(page, label[d]).tap();
};

const tubes: Solver = async (page, _level, mid) => {
  const p = await payloadOf<{ tubes: Tubes; cap?: number }>(page);
  const cap = p.cap ?? 4;
  // у глибину: на рівні 3 перебір у ширину завеликий
  const seen = new Set<string>();
  const dfs = (t: Tubes): [number, number][] | null => {
    if (tubesDone(t, cap)) return [];
    const key = t.map((x) => x.join('')).sort().join('|');
    if (seen.has(key)) return null;
    seen.add(key);
    for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) {
      if (!canPour(t, i, j, cap)) continue;
      const rest = dfs(pour(t, i, j, cap));
      if (rest) return [[i, j], ...rest];
    }
    return null;
  };
  const moves = dfs(p.tubes);
  expect(moves, 'розкладку не розвʼязати').not.toBeNull();
  const tube = btn(page, /^Пробірка \d+$/);
  await mid();
  for (const [i, j] of moves!) { await tube.nth(i).tap(); await tube.nth(j).tap(); await page.waitForTimeout(60); }
};

const grid: Solver = async (page, _level, mid) => {
  const { puzzle, solution } = await payloadOf<{ puzzle: (number | null)[][]; solution: number[][] }>(page);
  await mid();
  for (const [r, row] of puzzle.entries()) for (const [c, v] of row.entries()) {
    if (v !== null) continue;
    await page.locator(`button[aria-label^="Клітинка ${r + 1},${c + 1}:"]`).tap();
    await digitButton(page, solution[r][c]).tap();
  }
};

const digits = (answer: (s: string) => string): Solver => rounds(async (page, p: { digits: string }, mid) => {
  await expect(page.locator('div[style*="font-size: 64px"]')).toBeVisible();
  const ready = btn(page, /Запам.ятав/);
  const keypad = page.locator('button.g-choice').first();
  await expect(ready.or(keypad)).toBeVisible({ timeout: 8000 });
  if (await ready.isVisible()) await ready.tap();
  await expect(btn(page, 'Перевірити')).toBeVisible();
  await mid();
  const s = Array.isArray(p.digits) ? (p.digits as unknown as number[]).join('') : String(p.digits);
  const a = answer(s);
  for (const d of a) await page.locator('button.g-choice').getByText(d, { exact: true }).tap();
  await btn(page, 'Перевірити').tap();
});

/** Штрихи цифр із самої гри: на рівнях 2–3 зразок блідий або показано лише початок. Її модуль Playwright не завантажить. */
const STROKES: Record<number, [number, number][][]> = (() => {
  const src = readFileSync('src/games/write-digits/index.tsx', 'utf8');
  const body = /STROKES[^=]*= \{([\s\S]*?)\n\};/.exec(src)![1];
  return JSON.parse(`{${body.replace(/(\d+): \[\[\[/g, '"$1": [[[').trim().replace(/,$/, '')}}`);
})();

const SOLVERS: Record<string, Solver> = {
  breathing: async (_page, _level, mid) => { await mid(); },
  'pz-maze': maze,
  'pz-sort': tubes,
  sudoku: grid,
  'magic-square': grid,
  'digit-span': digits((s) => s),
  'reverse-sequence': digits((s) => [...s].reverse().join('')),
  'clock-set': rounds(async (page, p: { target: number }, mid) => {
    const clock = page.getByRole('img', { name: /^Годинник показує/ });
    const shown = async () => {
      const [h, m] = (await clock.getAttribute('aria-label'))!.replace('Годинник показує ', '').split(':').map(Number);
      return (h % 12) * 60 + m;
    };
    await mid();
    for (let k = 0; k < 12 && (await shown()) % 60 !== p.target % 60; k++) await btn(page, 'Хвилини вперед').tap();
    for (let k = 0; k < 12 && (await shown()) !== p.target; k++) await btn(page, 'Година вперед').tap();
    expect(await shown(), 'стрілками потрібного часу не поставити').toBe(p.target);
    await btn(page, 'Готово').tap();
  }),
  'memory-pairs': async (page, _level, mid) => {
    const { cards } = await payloadOf<{ cards: { pairKey: string }[] }>(page);
    const cell = page.locator('button[type="button"]:has(span:text("★"))');
    await mid();
    for (const key of new Set(cards.map((c) => c.pairKey))) {
      for (const [i, c] of cards.entries()) if (c.pairKey === key) await cell.nth(i).tap();
    }
  },
  'number-tiles': async (page, _level, mid) => {
    const { grid: g } = await payloadOf<{ grid: BoardGrid }>(page);
    await btn(page, /Почати гру/).tap();
    await mid();
    const cols = g[0].length;
    const seen = new Set<string>();
    const solve = (b: BoardGrid): [number, number][] | null => {
      const cells = b.flatMap((row, r) => row.flatMap((v, c) => (v === null ? [] : [[r, c] as [number, number]])));
      if (cells.length <= 1) return []; // непарна кількість клітинок: одна плитка може лишитись
      const key = JSON.stringify(b);
      if (seen.has(key)) return null;
      seen.add(key);
      for (const [i, a] of cells.entries()) for (const c of cells.slice(i + 1)) {
        if (!isValidPair(b[a[0]][a[1]]!, b[c[0]][c[1]]!) || !canConnect(b, a, c)) continue;
        const next = b.map((row) => [...row]);
        next[a[0]][a[1]] = null; next[c[0]][c[1]] = null;
        const rest = solve(next);
        if (rest) return [a, c, ...rest];
      }
      return null;
    };
    const plan = solve(g);
    expect(plan, 'поле не розвʼязати').not.toBeNull();
    for (const [r, c] of plan!) await page.locator('button[aria-label^="плитка"], button[aria-label="порожня клітинка"]').nth(r * cols + c).tap();
  },
  'pic-puzzle': async (page, _level, mid) => {
    const order = [...(await payloadOf<{ start: number[] }>(page)).start];
    const tile = page.locator('button[aria-label^="Шматок"]');
    await mid();
    for (let i = 0; i < order.length; i++) {
      const j = order.indexOf(i);
      if (j === i) continue;
      await tile.nth(i).tap(); await tile.nth(j).tap();
      [order[i], order[j]] = [order[j], order[i]];
    }
  },
  'slide-puzzle': async (page, _level, mid) => {
    const { n, start } = await payloadOf<{ n: number; start: number[] }>(page);
    const taps = bfs(start, (b) => b.every((v, i) => v === i), (b) => neighbours(b.indexOf(n * n - 1), n).map((p): [number[], number] => [slide(b, p, n), p]), (b) => b.join());
    await mid();
    const cells = page.locator('div[style*="aspect-ratio: 1 / 1"] > *');
    for (const [k, p] of taps.entries()) {
      await cells.nth(p).tap();
      await expect(page.getByText(`Ходів: ${k + 1}`, { exact: true })).toBeVisible();
    }
  },
  'pz-hanoi': async (page, level, mid) => {
    const { n } = await payloadOf<{ n: number }>(page);
    expect(n, 'кілець більше, ніж на рівні 1').toBe(level + 2);
    const go = (k: number, a: number, b: number, via: number): [number, number][] => (k ? [...go(k - 1, a, via, b), [a, b], ...go(k - 1, via, b, a)] : []);
    await mid();
    for (const [a, b] of go(n, 0, 2, 1)) { await btn(page, `Паличка ${a + 1}`).tap(); await btn(page, `Паличка ${b + 1}`).tap(); }
  },
  'pz-jugs': async (page, _level, mid) => {
    const t = await payloadOf<JugTask>(page);
    type Act = ['fill' | 'empty', number] | ['pour', number, number];
    const acts = bfs<number[], Act>(t.start, (s) => solved(t, s), (s) => s.flatMap((_, i): [number[], Act][] => [
      ...(t.tap ? [[fill(t, s, i), ['fill', i]], [empty(s, i), ['empty', i]]] as [number[], Act][] : []),
      ...s.map((__, j): [number[], Act] => [pourJug(t, s, i, j), ['pour', i, j]]),
    ]));
    const jug = btn(page, /^Банка \d+ л/);
    await mid();
    for (const a of acts) {
      if (a[0] === 'pour') { await jug.nth(a[1]).tap(); await jug.nth(a[2]).tap(); }
      else await btn(page, a[0] === 'fill' ? /Налити/ : 'Вилити').nth(a[1]).tap();
    }
  },
  'pz-river': async (page, _level, mid) => {
    const t = await payloadOf<RiverTask>(page);
    const ids = t.items.map((i) => i.id);
    const combos = ids.reduce<string[][]>((all, id) => [...all, ...all.filter((c) => c.length < t.seats).map((c) => [...c, id])], [[]]);
    const trips = bfs<RiverState, string[]>(startState(t), isDone, (s) => combos.flatMap((c): [RiverState, string[]][] => {
      const next = cross(t, s, c);
      return next && !trouble(t, next) ? [[next, c]] : [];
    }));
    await mid();
    for (const [k, who] of trips.entries()) {
      for (const id of who) await page.getByRole('button', { name: t.items.find((i) => i.id === id)!.name, exact: true }).tap();
      await btn(page, /Пливти/).tap();
      await expect(page.getByText(new RegExp(`Переправ: ${k + 1}( |$)`)).first()).toBeVisible();
    }
  },
  'pz-path': async (page, _level, mid) => {
    const t = await payloadOf<PathTask>(page);
    const walk = (path: number[], sum: number): number[] | null => {
      if (sum === t.target) return path;
      for (let i = 0; i < t.grid.length; i++) {
        if (sum + t.grid[i] > t.target || !canAdd(path, i, t.n)) continue;
        const r = walk([...path, i], sum + t.grid[i]);
        if (r) return r;
      }
      return null;
    };
    await mid();
    for (const i of walk([], 0)!) await page.locator('button[style*="aspect-ratio"]').nth(i).tap();
  },
  'pz-share': async (page, _level, mid) => {
    const { tasks } = await payloadOf<{ tasks: { n: number; k: number }[] }>(page);
    for (const [ti, { n, k }] of tasks.entries()) {
      const plates = btn(page, 'покласти на тарілку');
      await expect(page.getByText(/^Розклади порівну/)).toBeVisible({ timeout: 6000 });
      await expect(plates).toHaveCount(k);
      for (let p = 0; p < k; p++) for (let i = 0; i < Math.floor(n / k); i++) await plates.nth(p).tap();
      if (ti === 0) await mid();
      if (n % k) await btn(page, 'готово').tap();
      await expect(page.getByText(`Так! Кожному по ${Math.floor(n / k)}`)).toBeVisible();
      await expect(page.getByText(`Так! Кожному по ${Math.floor(n / k)}`)).toBeHidden({ timeout: 6000 });
    }
  },
  traffic: rounds(async (page, _p: never, mid) => {
    const buttons = btn(page, /^(Червона машина|Машина \d+)$/);
    await expect(page.getByText('Торкнись машини')).toBeVisible({ timeout: 8000 });
    const cars: Car[] = await buttons.evaluateAll((bs) => bs.map((b) => {
      const st = (b as HTMLElement).style, f = (v: string) => Math.round((parseFloat(v) * 6) / 100);
      return { col: f(st.left), row: f(st.top), len: Math.max(f(st.width), f(st.height)), horizontal: f(st.width) >= f(st.height) };
    }));
    await mid();
    for (const [i, d] of solveTraffic(cars)!) {
      await buttons.nth(i).tap();
      await page.getByRole('button', { name: cars[i].horizontal ? (d < 0 ? 'Ліворуч' : 'Праворуч') : d < 0 ? 'Вгору' : 'Вниз', exact: true }).tap();
      cars[i] = at(cars[i], pos(cars[i]) + d);
    }
    await expect(page.getByText('Виїхала! ⭐')).toBeVisible();
  }),
  'tap-the-dot': async (page, level, mid) => {
    await expect(btn(page, 'бджілка')).toHaveCount(level === 3 ? 1 : 0);
    await mid();
    for (let k = 0; k < 14 && !(await finishButton(page).isVisible()); k++) {
      await btn(page, 'світлячок').first().dispatchEvent('pointerdown').catch(() => undefined);
      await page.waitForTimeout(500);
    }
  },
  'write-digits': rounds(async (page, p: { digit: number }, mid) => {
    await page.waitForTimeout(300);
    await mid();
    const box = (await page.locator('svg[viewBox="0 0 100 140"]').boundingBox())!;
    for (const s of STROKES[p.digit]) await swipe(page, s.map(([x, y]) => ({ x: box.x + (x / 100) * box.width, y: box.y + (y / 140) * box.height })), 6);
  }),
  'xylophone-repeat': rounds(async (page, p: { seq: number[] }, mid) => {
    await mid();
    // друг грає: доки мелодія звучить, пластинки не натискаються
    await expect.poll(() => btn(page, 'Пластинка 1').evaluate((e) => (e as HTMLElement).style.cursor), { timeout: 15_000 }).toBe('pointer');
    for (const n of p.seq) { await btn(page, `Пластинка ${n + 1}`).tap(); await page.waitForTimeout(120); }
  }),
  'pour-kids': async (page, _level, mid) => {
    const { tasks } = await payloadOf<{ tasks: JugTask[] }>(page);
    const jug = (i: number) => btn(page, 'банка').nth(i);
    for (const t of tasks) {
      const near = (s: number[]): [number[], string][] => t.caps.flatMap((_, i): [number[], string][] => [
        ...(t.tap ? [[fill(t, s, i), `f${i}`], [empty(s, i), `e${i}`]] as [number[], string][] : []),
        ...t.caps.flatMap((__, j): [number[], string][] => (i === j || !s[i] ? [] : [[pourJug(t, s, i, j), `${i}${j}`]])),
      ]);
      for (const m of bfs(t.start, (s) => s.includes(t.target), near)) {
        if (m[0] === 'f') { await page.getByLabel('кран', { exact: true }).tap(); await jug(+m[1]).tap(); }
        else if (m[0] === 'e') { await jug(+m[1]).tap(); await btn(page, 'вилити').tap(); }
        else { await jug(+m[0]).tap(); await jug(+m[1]).tap(); }
        await page.waitForTimeout(900);
        await mid();
      }
      await page.waitForTimeout(2000); // святкування, тоді наступна задача
    }
  },
  'shop-coins': rounds(async (page, p: { price: number; money: number[] }, mid) => {
    let left = p.price;
    for (const v of [...p.money].sort((a, b) => b - a)) for (; left >= v; left -= v) await btn(page, `Покласти ${v} грн`).and(page.locator(`[aria-label="Покласти ${v} грн"]`)).tap();
    await mid();
    await btn(page, 'Готово').tap();
  }),
  'geo-lines': rounds(async (page, p: { mode: string; start?: number; length: number }, mid) => {
    await mid();
    if (p.mode === 'measure') return btn(page, `${p.length} см`).tap();
    const dots = page.locator('svg g[style*="cursor: pointer"]');
    await dots.nth(1).tap();
    await dots.nth(1 + p.length).tap();
  }),
  'column-arithmetic': rounds(async (page, p: { a: number; b: number; op: string }, mid) => {
    const answer = p.op === '+' ? p.a + p.b : p.a - p.b;
    for (const d of String(answer).split('').reverse()) await page.locator('button.g-choice').getByText(d, { exact: true }).tap(); // з одиниць
    await mid();
    await btn(page, 'Перевірити').tap();
  }),
  'geo-2': rounds(async (page, p: { mode: string; lens?: number[]; w: number; h: number }, mid) => {
    await mid();
    if (p.mode === 'polyline') return btn(page, `${p.lens!.reduce((a, b) => a + b, 0)} см`).tap();
    const dots = page.locator('svg g[style*="cursor: pointer"]'); // 7 × 5
    await dots.nth(0).tap();
    await dots.nth(p.h * 7 + p.w).tap();
  }),
  'make-problem': rounds(async (page, p: { mode: string; expr?: string; options?: string[]; a: number; op: string; b: number; slots: string[][] }, mid) => {
    const tap = (t: string) => btn(page, t).first().tap(); // для малих і для школи кнопки різні
    if (p.mode === 'build') {
      const has = (t: string, n: number) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(t);
      await tap(p.slots[0].find((t) => has(t, p.a))!);
      await mid();
      await tap(p.slots[1].find((t) => /поклал|Прилет|купи|Купи/.test(t) === (p.op === '+'))!);
      await tap(p.slots[2].find((t) => t.includes(p.op === '+' ? 'стало' : 'лишилось'))!);
      return;
    }
    await mid();
    const [a, op, b] = p.expr!.split(' ');
    await tap(p.options!.find((t) => { const [x, y] = t.match(/\d+/g)!; return x === a && y === b && t.includes(op === '+' ? 'стало' : 'лишилось'); })!);
  }),
  // відповідь дитині показують після помилки, а завдання вертається в кінець черги: так і вчимось
  'en-reading': async (page, _level, mid) => {
    const known = new Map<string, string>();
    const choices = page.locator('.g-choices button.g-choice');
    for (let k = 0; k < 60; k++) {
      await expect(finishButton(page).or(choices.first())).toBeVisible({ timeout: 8000 });
      if (await finishButton(page).isVisible()) return;
      await mid();
      const ask = (await page.locator('.g-card').first().innerText()).trim();
      const labels = (await choices.allInnerTexts()).map((t) => t.trim());
      const listen = labels.every((l) => /^[a-z]+$/i.test(l)); // слово звучить, на кнопках — слова
      const heard = listen ? await page.evaluate(() => (window as unknown as { __en?: string }).__en) : undefined;
      const want = listen ? labels.find((l) => l.toLowerCase() === heard) : known.get(ask);
      await choices.nth(want === undefined ? 0 : Math.max(0, labels.indexOf(want))).tap();
      const next = btn(page, /^Далі →/);
      await page.waitForTimeout(300);
      if (await next.isVisible()) {
        const shown = (await page.locator('body').innerText()).split('\n').map((t) => t.trim());
        known.set(ask, labels.find((l) => l && shown.some((t) => t.includes(' — ') && t.split(' — ').pop() === l)) ?? '');
        await next.tap();
      } else {
        known.set(ask, labels[want === undefined ? 0 : Math.max(0, labels.indexOf(want))]);
        await page.waitForTimeout(1100);
      }
    }
  },
  'pz-scales': async (page, _level, mid) => {
    const { tasks } = await payloadOf<{ tasks: { weight: number; weights: number[]; twoSided: boolean }[] }>(page);
    for (const [k, t] of tasks.entries()) {
      const pick = (i: number, left: number): number[] | null => (i === t.weights.length ? (left === 0 ? [] : null)
        : (t.twoSided ? [0, 1, -1] : [0, 1]).reduce<number[] | null>((hit, side) => hit ?? ((r) => r && [side, ...r])(pick(i + 1, left - side * t.weights[i])), null));
      await expect(page.getByText(`Задача ${k + 1} з`)).toBeVisible({ timeout: 6000 });
      for (const [i, side] of pick(0, t.weight)!.entries()) {
        const box = page.getByTestId('tray').locator('> div').filter({ has: btn(page, new RegExp(`^${t.weights[i]} кг$`)) });
        if (side === 1) await box.getByRole('button').first().tap();
        if (side === -1) await box.getByRole('button', { name: 'до предмета' }).tap();
        await page.waitForTimeout(150);
        await mid();
      }
      await expect(page.getByText('⚖️ Рівно!')).toBeVisible();
      await page.waitForTimeout(1500);
    }
  },
  'sorting-game': rounds(async (page, p: { kind?: string; items: { id: string; label: string }[]; correctOrder: string[] }, mid) => {
    for (const [k, id] of p.correctOrder.entries()) {
      if (p.kind) await btn(page, `Предмет ${id}`).tap();
      else await page.locator('.pk-card button, .g-body button').filter({ hasText: p.items.find((i) => i.id === id)!.label }).first().tap();
      await page.waitForTimeout(350);
      if (k === 0) await mid();
    }
  }),
  'sink-float': async (page, _level, mid) => {
    const floats = page.locator(['качечка', 'мʼячик', 'човник', 'листочок', 'яблуко'].map((n) => `[aria-label="${n}"]`).join(','));
    await expect(floats.first()).toBeVisible();
    await mid();
    for (let k = 0; k < 3; k++) { await floats.first().click(); await page.waitForTimeout(1000); }
  },
  'syllable-words': async (page, _level, mid) => {
    const grab = page.locator('div[style*="cursor: grab"]');
    const WORD = 'Знайди картинку слова, яке я скажу!';
    for (let i = 0; i < 3; i++) {
      await expect(grab).toBeVisible({ timeout: 6000 });
      if (i === 0) await mid();
      await swipe(page, [await center(grab), await center(grab.locator('xpath=following-sibling::div[1]'))]);
      await expect(grab).toHaveCount(0);
    }
    await expect(page.getByText(WORD)).toBeVisible({ timeout: 6000 });
    const options = page.locator('button:not([aria-label]):not([title])').filter({ hasText: /^\p{Extended_Pictographic}/u });
    for (let k = 0; k < 20 && !(await finishButton(page).isVisible()); k++) {
      await options.nth(k % Math.max(1, await options.count())).click({ timeout: 4000 }).catch(() => undefined);
      await page.waitForTimeout(1350);
    }
  },
  'en-topics': async (page, _level, mid) => {
    const byKey = new Map(WORDS.map((w) => [enKey(w), w]));
    let first = true;
    for (let k = 0; k < 40 && !(await finishButton(page).isVisible()); k++) {
      const go = btn(page, /Пограємо!|^Далі →/);
      if (await go.isVisible()) { await forget(page); await go.tap(); continue; }
      await expect.poll(async () => byKey.has(await said(page)), { timeout: 10_000, message: 'слово не прозвучало' }).toBe(true);
      const w = byKey.get(await said(page))!;
      const answer = page.locator('.g-body button').filter({ hasText: w.emoji }).last();
      await expect(answer, `картинки «${w.en}» немає серед варіантів`).toBeVisible();
      if (first) {
        // раз помиляємось: показують правильну картинку, а слово повертається наприкінці
        first = false;
        await mid();
        await page.locator('.g-body button').filter({ hasText: /^\p{Extended_Pictographic}/u }).filter({ hasNotText: w.emoji }).last().tap();
        await forget(page);
        await page.waitForTimeout(2500);
        continue;
      }
      await forget(page);
      await answer.tap();
      await page.waitForTimeout(250);
      await forget(page); // після відповіді слово звучить ще раз — це не нове питання
      await page.waitForTimeout(1000);
    }
  },
  'uk-letters': async (page, _level, mid) => {
    const letterOf = new Map<string, string>(LETTERS.map((l) => [l.emoji, l.ch]));
    for (const [ch, words] of Object.entries(MORE)) for (const [, emoji] of words) letterOf.set(emoji, ch);
    const big = page.locator('span[style*="font-size: 96px"]');
    const opts = page.locator('.g-body button:not([aria-label])');
    let shot = false;
    for (let k = 0; k < 60 && !(await finishButton(page).isVisible()); k++) {
      const go = btn(page, /Пограємо!|^Далі →/);
      if (await go.isVisible()) { await forget(page); await go.tap(); continue; }
      const text = await page.locator('.g-body').innerText();
      let good: (label: string) => boolean;
      if (text.includes('яку я скажу')) {
        const letters = async () => (await opts.allInnerTexts()).map((t) => t.trim());
        await expect.poll(async () => { const s = /^n_(.)$/.exec(await said(page)); return !!s && (await letters()).includes(s[1]); }, { timeout: 8000 }).toBe(true);
        const ch = /^n_(.)$/.exec(await said(page))![1];
        good = (l) => l === ch;
      } else {
        const shown = (await big.innerText({ timeout: 3000 }).catch(() => '')).trim();
        if (!shown) { await page.waitForTimeout(200); continue; }
        good = text.includes('З якої букви') ? (l) => l === letterOf.get(shown) : text.includes('з цієї букви') ? (l) => letterOf.get(l) === shown : (l) => l === shown;
      }
      const i = (await opts.allInnerTexts()).findIndex((t) => good(t.trim()));
      expect(i, `правильної відповіді немає серед варіантів: ${text}`).toBeGreaterThanOrEqual(0);
      if (!shot) { shot = true; await mid(); }
      await forget(page);
      await opts.nth(i).tap();
      await page.waitForTimeout(1150);
    }
  },
};

const BOTH: ClassLevel[] = ['preschool', 'grade1'];
const PLAN: [id: string, classes: ClassLevel[], levels: number[]][] = [
  ['breathing', ['preschool'], [2, 3]],
  ['clock-set', BOTH, [2, 3]],
  ['column-arithmetic', ['grade2', 'grade3'], [2, 3]],
  ['digit-span', BOTH, [2, 3]],
  ['en-topics', ['preschool'], [1, 2, 3]],
  ['en-reading', ['grade1'], [2, 3]],
  ['geo-2', ['grade2'], [2, 3]],
  ['geo-lines', ['grade1'], [2, 3]],
  ['magic-square', ['grade3'], [2, 3]],
  ['make-problem', ['grade1'], [2, 3]],
  ['memory-pairs', BOTH, [2, 3]],
  ['number-tiles', ['grade1', 'grade2'], [2, 3]],
  ['pic-puzzle', ['preschool'], [2, 3]],
  ['pour-kids', ['preschool'], [2, 3]],
  ['pz-hanoi', ['grade1'], [2, 3]],
  ['pz-jugs', ['grade1'], [2, 3]],
  ['pz-maze', BOTH, [2, 3]],
  ['pz-path', ['grade1'], [2, 3]],
  ['pz-river', ['grade1'], [2, 3]],
  ['pz-scales', ['grade1'], [2, 3]],
  ['pz-share', BOTH, [2, 3]],
  ['pz-sort', BOTH, [2, 3]],
  ['reverse-sequence', BOTH, [2, 3]],
  ['shop-coins', BOTH, [2, 3]],
  ['sink-float', ['preschool'], [2, 3]],
  ['slide-puzzle', ['preschool'], [2, 3]],
  ['sorting-game', BOTH, [2, 3]],
  ['sudoku', ['grade1'], [2, 3]],
  ['syllable-words', ['preschool'], [2, 3]],
  ['tap-the-dot', ['preschool'], [2, 3]],
  ['traffic', BOTH, [2, 3]],
  ['uk-letters', BOTH, [2, 3]],
  ['write-digits', ['grade1'], [2, 3]],
  ['xylophone-repeat', ['preschool'], [2, 3]],
];

test.describe.configure({ mode: 'parallel', timeout: 120_000 });
// LEVELS_ALL=1 — і решта класів, де є та сама гра (поле те саме, тож щоразу їх не ганяємо).
const pairs: [string, ClassLevel][] = JSON.parse(readFileSync('e2e/games.generated.json', 'utf8'));
const classesOf = (id: string, main: ClassLevel[]) =>
  process.env.LEVELS_ALL ? pairs.filter(([g, cl]) => g === id && !main.includes(cl)).map(([, cl]) => cl) : main;
for (const [id, classes, levels] of PLAN) for (const cl of classesOf(id, classes)) for (const level of levels) {
  test(`${id} (${cl}): рівень ${level} до фінішу`, async ({ page }, info) => {
    await hear(page);
    await openGame(page, cl, id);
    await page.getByTitle(`Рівень ${level}`).tap();
    await forget(page);
    await page.waitForTimeout(300);
    let shot = false;
    await SOLVERS[id](page, level, async () => {
      if (shot) return;
      shot = true;
      mkdirSync('docs/night/shots', { recursive: true });
      await page.waitForTimeout(500);
      await midShot(page, `${id}-${cl}-L${level}`, info.project.name);
    });
    await expect(finishButton(page), 'гра не дійшла до фінішу').toBeVisible({ timeout: id === 'breathing' ? 60_000 : 12_000 });
    note(`${id}-${cl}`, info.project.name, { done: true, level });
  });
}
