import { test, expect } from './app';

/** Двоє дітей; гра молодшої відкрита в одній вкладці, а батьки видаляють її в іншій. */
const KIDS = ['e2e-kid', 'e2e-kid-2'];

test('видалена дитина не повертається на пристрій з відкритої гри, друга ціла', async ({ page, context }, info) => {
  await context.addInitScript((ids) => {
    if (localStorage.getItem('shk_guest_profiles')) return;
    localStorage.setItem('shk_guest_profiles', JSON.stringify(ids.map((id, i) => ({
      id, nickname: `Тест ${i + 1}`, age_group: '5-6', class_level: 'preschool', avatar_id: 'rabbit', total_stars: 0, created_at: '2026-01-01T00:00:00.000Z',
    }))));
    localStorage.setItem('shk_guest_active_profile_id', ids[0]);
    for (const id of ids) localStorage.setItem(`shk.sparks.v1.${id}`, '{}');
  }, KIDS);
  const about = (id: string) => page.evaluate((kid) => {
    const whole = new RegExp(`${kid}(?![\\w-])`);
    return Object.entries(localStorage).filter(([k, v]) => whole.test(k) || whole.test(v)).map(([k]) => k);
  }, id);

  await page.goto('/game/coloring');
  const region = page.locator('svg path[stroke="#3a2a35"]').first();
  await region.click({ force: true });
  await expect.poll(() => about(KIDS[0])).toContainEqual(expect.stringContaining('shk.coloring.v1.'));

  const parents = await context.newPage();
  await parents.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await parents.goto('/parent');
  await parents.getByRole('button', { name: 'Видалити профіль' }).first().click();
  await parents.getByRole('button', { name: 'Так, видалити' }).click();
  await expect(parents.getByRole('dialog').getByRole('heading')).toHaveText('Видалено');
  await parents.getByRole('button', { name: 'Добре' }).click();
  await expect(parents.getByRole('button', { name: 'Видалити профіль' })).toHaveCount(1);
  await parents.screenshot({ path: `docs/night/shots/erase-child-${info.project.name}.png` });
  expect(await about(KIDS[0])).toEqual([]);

  // дитина ще малює у своїй вкладці й доходить до фінішу
  await region.click({ force: true });
  await page.getByRole('button', { name: /Готово/ }).click();
  await expect(page.getByRole('button', { name: /Готово/ })).toHaveCount(0);
  await page.waitForTimeout(2500); // синхронізація після гри йде з паузою 2 с
  expect(await about(KIDS[0])).toEqual([]);
  expect(await about(KIDS[1])).toEqual(expect.arrayContaining(['shk_guest_profiles', 'shk.sparks.v1.e2e-kid-2']));
});
