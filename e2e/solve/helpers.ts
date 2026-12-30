import { appendFileSync, mkdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { asChild, type ClassLevel } from '../app';

const SHOTS = new URL('../../docs/night/shots/', import.meta.url);
const OUT = new URL('../../test-results/solve.jsonl', import.meta.url);

export async function openGame(page: Page, cl: ClassLevel, id: string) {
  await asChild(page, cl);
  await page.goto(`/game/${id}`);
  await expect(page.getByRole('button').nth(1)).toBeVisible();
}

/** Прогрес раунду: морквинки (дошкілля, 1 клас), зірки (2–4 клас) або «1/5» (школа). Зростає лише після правильної відповіді. */
export async function progress(page: Page): Promise<string> {
  return page.evaluate(() => {
    // рядок прогресу оболонки: рівно 5 однакових відміток (🥕 або ⭐); поодинокі ⭐ ефектів не рахуємо
    const bar = [...document.querySelectorAll('div')].find((d) => d.children.length === 5
      && [...d.children].every((c) => c.tagName === 'SPAN' && /^(🥕|⭐)$/.test(c.textContent ?? '')));
    const carrots = bar ? [...bar.children].filter((s) => getComputedStyle(s).opacity === '1').length : 0;
    const count = document.querySelector('.g-count')?.textContent ?? '';
    return `${carrots}|${count}`;
  });
}

export const finishButton = (page: Page) => page.getByRole('button', { name: /^(Ще раз|Зіграти ще раз)/ });

/** Знімок посеред завдання + перевірка: нічого не вилазить за край екрана. */
export async function midShot(page: Page, id: string, project: string) {
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: new URL(`${id}-mid-${project}.png`, SHOTS).pathname });
  const vw = page.viewportSize()!.width;
  // Лише те, що справді видно: обрізане предком з overflow (картка, прокрутка) за край не вилазить.
  const out = await page.evaluate((w) => [...document.querySelectorAll('button, img, svg')]
    .filter((e) => {
      let l = e.getBoundingClientRect().left, r = e.getBoundingClientRect().right;
      if (r - l <= 0) return false;
      for (let p = e.parentElement; p; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (/(hidden|auto|scroll|clip)/.test(cs.overflowX)) { const b = p.getBoundingClientRect(); l = Math.max(l, b.left); r = Math.min(r, b.right); }
      }
      return l < -1 || r > w + 1;
    })
    .map((e) => e.tagName + ':' + (e.getAttribute('aria-label') ?? e.textContent?.slice(0, 10))), vw);
  expect(out, 'елементи за краєм екрана').toEqual([]);
}

/** Рядок результату для docs/night/audit-2 (збирається вручну з test-results/solve.jsonl). */
export function note(id: string, project: string, data: Record<string, unknown>) {
  mkdirSync(new URL('.', OUT), { recursive: true });
  appendFileSync(OUT, JSON.stringify({ id, project, ...data }) + '\n');
}

/** Натиснути послідовність цифр на клавіатурі гри й «Перевірити». */
export async function typeDigits(page: Page, n: number) {
  // .g-choice: кнопки «Рівень 1/2/3» (лише localhost) теж мають назву-цифру
  for (const d of String(n)) await page.locator('button.g-choice').getByText(d, { exact: true }).click();
}
export async function typeNumber(page: Page, n: number) {
  await typeDigits(page, n);
  await page.getByRole('button', { name: 'Перевірити' }).click();
}

/** Зробити одну помилку (один раз) і переконатися, що прогрес не зріс; потім чекає на повернення вводу. */
export async function expectWrongNotCounted(page: Page, wrong: () => Promise<void>) {
  const before = await progress(page);
  await wrong();
  await page.waitForTimeout(2600); // підсвітка помилки до 2.3 с
  expect(await progress(page), 'неправильну відповідь зараховано').toBe(before);
}

/** Цифрова кнопка гри-сітки (судоку, магічний квадрат): без title й aria-label, щоб не плутати з клітинками і з «Рівень 1/2/3» (лише localhost). */
export const digitButton = (page: Page, d: number) =>
  page.locator('button:not([title]):not([aria-label])').filter({ hasText: new RegExp(`^${d}$`) });

/** Значення клітинки з aria-label «Клітинка r,c: v» (0 — порожня). */
export async function readCells(page: Page, n: number): Promise<number[][]> {
  const g: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const labels = await page.locator('button[aria-label^="Клітинка "]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
  for (const l of labels) {
    const m = /^Клітинка (\d+),(\d+): (\d+|порожня)$/.exec(l);
    if (m) g[+m[1] - 1][+m[2] - 1] = m[3] === 'порожня' ? 0 : +m[3];
  }
  return g;
}
