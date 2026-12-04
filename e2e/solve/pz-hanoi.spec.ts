import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

/** Найкоротший розв'язок: послідовність (з якої, на яку) паличок. */
function hanoi(n: number, from: number, to: number, via: number): [number, number][] {
  return n === 0 ? [] : [...hanoi(n - 1, from, via, to), [from, to], ...hanoi(n - 1, via, to, from)];
}

test('pz-hanoi (grade1): рівень 1, 3 кільця до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-hanoi');
  const peg = (i: number) => page.getByRole('button', { name: `Паличка ${i + 1}` });
  const status = page.getByText(/^Торкнись палички/);

  // Помилка: велике кільце на мале не кладеться, хід не зараховується.
  await peg(0).click(); await peg(2).click();           // кільце 1 → права
  await expect(status).toContainText('Ходів: 1 ');
  await peg(0).click(); await peg(2).click();           // кільце 2 на кільце 1: не можна
  await expect(page.getByText('Велике кільце на мале класти не можна')).toBeVisible();
  await expect(status).toContainText('Ходів: 1 ');
  await page.getByRole('button', { name: /Почати спочатку/ }).click();
  await expect(status).toContainText('Ходів: 0 ');

  const moves = hanoi(3, 0, 2, 1);
  expect(moves).toHaveLength(7);
  for (const [k, [a, b]] of moves.entries()) {
    await peg(a).click(); await peg(b).click();
    await expect(status).toContainText(`Ходів: ${k + 1} `);
    if (k === 2) await midShot(page, 'pz-hanoi', info.project.name);
  }
  await expect(page.getByText(/Вежа на місці/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-hanoi', info.project.name, { done: true, wrongChecked: true, moves: 7 });
});
