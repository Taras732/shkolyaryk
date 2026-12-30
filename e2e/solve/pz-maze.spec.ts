import { expect, test, type Page } from '../app';
import { step, type Dir } from '../../src/games/pz-maze/core';
import { finishButton, midShot, note, openGame } from './helpers';
import { swipe } from './touch';

/** Найкоротший шлях за стінами (BFS): послідовність напрямків від 0 до виходу. */
function route(walls: number[], n: number): Dir[] {
  const prev = new Map<number, { from: number; dir: Dir } | null>([[0, null]]);
  const q = [0];
  while (q.length && !prev.has(n * n - 1)) {
    const p = q.shift()!;
    for (const d of ['up', 'right', 'down', 'left'] as Dir[]) {
      const nx = step(walls, n, p, d);
      if (nx !== p && !prev.has(nx)) { prev.set(nx, { from: p, dir: d }); q.push(nx); }
    }
  }
  const out: Dir[] = [];
  for (let k = n * n - 1; prev.get(k); k = prev.get(k)!.from) out.unshift(prev.get(k)!.dir);
  return out;
}

/** Стіни з розмітки: у школі це суцільна межа клітинки, у дошкіллі — живопліт (непрозора межа). */
async function readWalls(page: Page, cells: ReturnType<Page['locator']>) {
  return cells.evaluateAll((els) => els.map((e) => {
    const cs = getComputedStyle(e);
    const on = (side: 'Top' | 'Right' | 'Bottom' | 'Left') => {
      const w = parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`));
      const col = cs.getPropertyValue(`border-${side.toLowerCase()}-color`);
      return w > 0 && cs.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none' && col !== 'rgba(0, 0, 0, 0)' ? 1 : 0;
    };
    return on('Top') * 1 + on('Right') * 2 + on('Bottom') * 4 + on('Left') * 8;
  }));
}

test('pz-maze (grade1): рівень 1, шкільний лабіринт кнопками до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-maze');
  const cells = page.locator('div[style*="aspect-ratio: 1 / 1"][style*="border-top"], div[style*="aspect-ratio: 1"][style*="border"]');
  const n = Math.round(Math.sqrt(await cells.count()));
  expect(n).toBe(4);
  const walls = await readWalls(page, cells);
  const path = route(walls, n);
  expect(path.length).toBeGreaterThanOrEqual(2 * (n - 1));
  const label: Record<Dir, string> = { up: 'Вгору', down: 'Вниз', left: 'Ліворуч', right: 'Праворуч' };
  // Стіна не пускає: ідемо в напрямку зі стіною — герой лишається на місці.
  const hero = () => page.evaluate(() => [...document.querySelectorAll('div[style*="aspect-ratio"]')].findIndex((c) => /[🐭🐰🐝🐶🐿]/u.test(c.textContent ?? '')));
  const blocked = (['up', 'left', 'down', 'right'] as Dir[]).find((d) => step(walls, n, 0, d) === 0)!;
  const h0 = await hero();
  await page.getByRole('button', { name: label[blocked] }).click();
  expect(await hero(), 'герой пройшов крізь стіну').toBe(h0);
  for (const [k, d] of path.entries()) {
    await page.getByRole('button', { name: label[d] }).click();
    if (k === Math.floor(path.length / 2)) await midShot(page, 'pz-maze-grade1', info.project.name);
  }
  await expect(page.getByText(/Смакота/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-maze-grade1', info.project.name, { done: true, wrongChecked: true, steps: path.length });
});

test('pz-maze (preschool): рівень 1, героя ведуть пальцем до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'pz-maze');
  const board = page.locator('div[style*="touch-action: none"]').filter({ has: page.locator('img') });
  await expect(board).toBeVisible();
  const cells = board.locator(':scope > div:not([style*="position: absolute"])');
  const n = Math.round(Math.sqrt(await cells.count()));
  expect(n).toBe(4);
  const walls = await readWalls(page, cells);
  const path = route(walls, n);
  const box = (await board.boundingBox())!;
  const center = (i: number) => ({ x: box.x + ((i % n) + 0.5) * (box.width / n), y: box.y + (Math.floor(i / n) + 0.5) * (box.height / n) });
  // клітинки шляху в порядку проходу
  const cellsOnPath = [0];
  for (const d of path) cellsOnPath.push(step(walls, n, cellsOnPath[cellsOnPath.length - 1], d));
  // Палець починає з клітинки героя й іде центрами клітинок шляху.
  const half = Math.floor(cellsOnPath.length / 2);
  await swipe(page, cellsOnPath.slice(0, half + 1).map(center), 4);
  await midShot(page, 'pz-maze-preschool', info.project.name);
  await swipe(page, cellsOnPath.slice(half).map(center), 4);
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-maze-preschool', info.project.name, { done: true, wrongChecked: false, steps: path.length });
});

