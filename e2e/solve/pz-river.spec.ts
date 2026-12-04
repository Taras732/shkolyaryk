import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

test('pz-river (grade1): рівень 1, вовк, коза, капуста до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'pz-river');
  const item = (name: string) => page.getByRole('button', { name, exact: true });
  const sail = page.getByRole('button', { name: /Пливти/ });
  const trips = (n: number) => expect(page.getByText(new RegExp(`Переправ: ${n}( |$)`)).first()).toBeVisible();
  await trips(0);

  // Помилка: вовк їде сам — коза з капустою лишаються без фермера, переправу не зараховано.
  await item('вовк').click();
  await sail.click();
  await expect(page.getByText(/^Ой! /)).toBeVisible();
  await trips(0);
  await item('висадити: вовк').click();

  // Правильно: коза →, сам ←, вовк →, коза ←, капуста →, сам ←, коза →.
  const plan: (string | null)[] = ['коза', null, 'вовк', 'коза', 'капуста', null, 'коза'];
  for (const [k, who] of plan.entries()) {
    if (who) await item(who).click();
    await sail.click();
    await trips(k + 1);
    if (k === 0) await midShot(page, 'pz-river', info.project.name);
  }
  await expect(page.getByText(/Усі на тому березі/)).toBeVisible();
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('pz-river', info.project.name, { done: true, wrongChecked: true, trips: 7 });
});
