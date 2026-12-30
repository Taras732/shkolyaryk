import { expect, test } from '../app';
import { LETTERS } from '../../src/games/en-reading/data';
import { finishButton, midShot, note, openGame } from './helpers';

// Рівень 1: лише «звук» — буква → картинка слова, що з неї починається.
const EMOJI_OF = new Map(LETTERS.map((l) => [l.letter, l.emoji]));

test('en-reading (grade1): рівень 1 до фінішу', async ({ page }, info) => {
  test.setTimeout(90_000);
  await openGame(page, 'grade1', 'en-reading');
  const choices = page.locator('.g-choices button.g-choice');
  const counter = page.getByText(/^\d+ \/ \d+$/);
  let wrongChecked = false, shot = false, total0 = 0;
  for (let guard = 0; guard < 30; guard++) {
    await expect(finishButton(page).or(choices.first())).toBeVisible({ timeout: 8000 });
    if (await finishButton(page).isVisible()) break;
    await expect(page.getByText('Що починається з цієї букви?')).toBeVisible();
    const letter = (await page.locator('div[style*="font-size: 110px"]').innerText()).trim();
    const want = EMOJI_OF.get(letter);
    expect(want, `невідома буква ${letter}`).toBeTruthy();
    const labels = await choices.allInnerTexts();
    expect(labels, 'правильної картинки немає серед варіантів').toContain(want);
    if (!shot) { await midShot(page, 'en-reading', info.project.name); shot = true; total0 = +(await counter.innerText()).split(' / ')[1]; }
    if (!wrongChecked) {
      await choices.nth(labels.findIndex((l) => l !== want)).click();
      await expect(page.getByRole('button', { name: /^Далі →/ })).toBeVisible();
      await expect(page.getByText(`${letter} —`)).toBeVisible(); // показано правильну відповідь
      await page.getByRole('button', { name: /^Далі →/ }).click();
      wrongChecked = true;
      continue;
    }
    await choices.nth(labels.indexOf(want!)).click();
    await page.waitForTimeout(1300); // CORRECT_MS 1000, далі наступне питання або фінал
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('en-reading', info.project.name, { done: true, wrongChecked, total0 });
});
