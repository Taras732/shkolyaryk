import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

type Act = { kind: 'fill' | 'empty'; i: number } | { kind: 'pour'; from: number; to: number };

/** BFS по станах банок: найкоротша послідовність дій (як у грі з краном). */
function solve(caps: number[], target: number): Act[] {
  const key = (s: number[]) => s.join();
  const prev = new Map<string, { from: string; act: Act } | null>([[key(caps.map(() => 0)), null]]);
  let frontier = [caps.map(() => 0)];
  let hit: number[] | undefined;
  while (frontier.length && !hit) {
    const next: number[][] = [];
    for (const s of frontier) {
      const opts: [number[], Act][] = [];
      caps.forEach((c, i) => {
        opts.push([s.map((v, k) => (k === i ? c : v)), { kind: 'fill', i }]);
        opts.push([s.map((v, k) => (k === i ? 0 : v)), { kind: 'empty', i }]);
        caps.forEach((_, j) => {
          if (i === j) return;
          const a = Math.min(s[i], caps[j] - s[j]);
          opts.push([s.map((v, k) => (k === i ? v - a : k === j ? v + a : v)), { kind: 'pour', from: i, to: j }]);
        });
      });
      for (const [ns, act] of opts) {
        if (prev.has(key(ns))) continue;
        prev.set(key(ns), { from: key(s), act });
        next.push(ns);
        if (ns.includes(target)) { hit = ns; break; }
      }
      if (hit) break;
    }
    frontier = next;
  }
  const acts: Act[] = [];
  for (let k = key(hit!); prev.get(k); k = prev.get(k)!.from) acts.unshift(prev.get(k)!.act);
  return acts;
}

test('pz-jugs (grade1): рівень 1, відміряти потрібні літри до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-jugs');
  const jugs = page.getByRole('button', { name: /^Банка \d+ л/ });
  await expect(jugs).toHaveCount(2);
  const caps = (await jugs.evaluateAll((bs) => bs.map((b) => Number(b.getAttribute('aria-label')!.match(/Банка (\d+)/)![1]))));
  const target = Number((await page.getByText(/^Відміряй рівно \d+ л$/).innerText()).match(/\d+/)![0]);
  const status = page.getByText(/^Торкнись банки/);
  const fillBtn = page.getByRole('button', { name: /Налити/ });
  const emptyBtn = page.getByRole('button', { name: 'Вилити' });
  const amounts = async () => jugs.evaluateAll((bs) => bs.map((b) => Number(b.getAttribute('aria-label')!.match(/у ній (\d+)/)![1])));

  // Помилка: налили банку, але потрібного об'єму ще нема: гру не завершено; «Почати спочатку» повертає нулі.
  await fillBtn.first().click();
  expect(await amounts()).toEqual([caps[0], 0]);
  await expect(status).toContainText('Ходів: 1 ');
  expect(caps[0]).not.toBe(target);
  await expect(page.getByText(/^Є \d+ л!/)).toHaveCount(0);
  await page.getByRole('button', { name: /Почати спочатку/ }).click();
  expect(await amounts()).toEqual([0, 0]);
  await expect(status).toContainText('Ходів: 0 ');

  const acts = solve(caps, target);
  const best = Number((await status.innerText()).match(/можна за (\d+)/)![1]);
  expect(acts.length, 'розв\'язок не довший за підказку «можна за N»').toBe(best);
  for (const [k, a] of acts.entries()) {
    if (a.kind === 'fill') await fillBtn.nth(a.i).click();
    else if (a.kind === 'empty') await emptyBtn.nth(a.i).click();
    else { await jugs.nth(a.from).click(); await jugs.nth(a.to).click(); }
    if (k < acts.length - 1) await expect(status).toContainText(`Ходів: ${k + 1} `);
    if (k === 0) await midShot(page, 'pz-jugs', info.project.name);
  }
  expect((await amounts()).includes(target)).toBe(true);
  await expect(page.getByText(/^Є \d+ л!/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-jugs', info.project.name, { done: true, wrongChecked: true, moves: acts.length, caps, target });
});
