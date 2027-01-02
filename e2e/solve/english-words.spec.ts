import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

for (const level of [1, 2, 3]) test(`english-words (grade1): рівень ${level} до фінішу`, async ({ page }, info) => {
  test.setTimeout(90_000);
  // Рівень 1 — лише «послухай»: слово чути, а не видно. Ловимо озвучку: файл /audio/en/<слово>.mp3 або голос браузера.
  await page.addInitScript(() => {
    const w = window as unknown as { __said?: string };
    const slugOf = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      const m = /\/audio\/en\/(.+)\.mp3/.exec(decodeURIComponent(this.src));
      if (m) w.__said = m[1];
      return play.call(this);
    };
    if ('speechSynthesis' in window) {
      const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { w.__said = slugOf(u.text); speak(u); };
    }
  });
  await openGame(page, 'grade1', 'english-words');
  if (level > 1) await page.getByTitle(`Рівень ${level}`).click();
  const said = () => page.evaluate(() => (window as unknown as { __said?: string }).__said ?? '');
  const clearSaid = () => page.evaluate(() => { (window as unknown as { __said?: string }).__said = ''; });

  // 1. тема з новими словами → знайомство: запамʼятовуємо слово ↔ картинка ↔ переклад
  await page.getByRole('button', { name: /нових: \d+/ }).first().click();
  const emojiOf = new Map<string, string>(), uaOf = new Map<string, string>();
  for (let i = 0; i < 20; i++) {
    await expect(page.getByText(/^Нове слово \d+ \/ \d+$/)).toBeVisible();
    const card = page.locator('.g-card');
    const emoji = (await card.locator('div[style*="font-size: 84px"]').innerText()).trim();
    const en = (await card.locator('div[style*="font-size: 40px"]').innerText()).trim();
    const ua = (await card.locator('div[style*="font-size: 18px"]').innerText()).trim();
    emojiOf.set(slug(en), emoji); uaOf.set(slug(en), ua);
    const last = page.getByRole('button', { name: /Перевір себе/ });
    if (await last.isVisible()) { await last.click(); break; }
    await page.getByRole('button', { name: /^Далі →/ }).click();
  }
  expect(emojiOf.size, 'жодного слова на знайомстві').toBeGreaterThan(1);

  // 2. перевірка
  const choices = page.locator('.g-choices button.g-choice');
  let wrongChecked = false, shot = false, questions = 0;
  for (let guard = 0; guard < 30; guard++) {
    await expect(finishButton(page).or(choices.first())).toBeVisible({ timeout: 8000 });
    if (await finishButton(page).isVisible()) break;
    const body = await page.locator('body').innerText();
    let targetText: string; // що написано на правильній кнопці
    if (body.includes('Послухай і обери картинку')) {
      await expect.poll(async () => emojiOf.has(await said()), { timeout: 6000 }).toBe(true);
      targetText = emojiOf.get(await said())!;
    } else {
      const en = slug(await page.locator('.g-card div[style*="font-size: 40px"]').innerText());
      targetText = body.includes('Що це означає?') ? uaOf.get(en)! : emojiOf.get(en)!;
    }
    const labels = (await choices.allInnerTexts()).map((t) => t.trim());
    expect(labels, 'правильної відповіді немає серед варіантів').toContain(targetText);
    if (!shot) { await midShot(page, level > 1 ? `english-words-L${level}` : 'english-words', info.project.name); shot = true; }
    questions++;
    await clearSaid();
    if (!wrongChecked) {
      await choices.nth(labels.findIndex((l) => l !== targetText)).click();
      await page.getByRole('button', { name: /^Зрозуміло →/ }).click(); // показано правильну відповідь
      wrongChecked = true;
    } else {
      await choices.nth(labels.indexOf(targetText)).click();
      await page.waitForTimeout(1200); // CORRECT_MS 900
    }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('english-words', info.project.name, { done: true, level, wrongChecked, questions });
});
