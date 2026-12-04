import { asChild, expect, test, type ClassLevel } from './app';

// Кнопки відповіді в пазлах мають бути не менші за 44×44 px (план ночі 1, «однозначна помилка»).
// Знайдено на аудиті: клітинки pz-path 42 px, гирі pz-scales 40 px, «Налити/Вилити» pz-jugs 32–34 px,
// «−» у pz-share 40×32 px, «← до предмета» pz-scales на рівні 3 ≈ 23 px.
const CASES: { id: string; cl: ClassLevel; level: 1 | 3; answers: string }[] = [
  { id: 'pz-path', cl: 'grade1', level: 1, answers: 'div[style*="grid"] > button' },
  { id: 'pz-path', cl: 'grade1', level: 3, answers: 'div[style*="grid"] > button' },
  { id: 'pz-scales', cl: 'grade1', level: 1, answers: 'button:has-text("кг")' },
  { id: 'pz-scales', cl: 'grade1', level: 3, answers: 'button:has-text("кг"), button:has-text("до предмета")' },
  { id: 'pz-jugs', cl: 'grade1', level: 1, answers: 'button:has-text("Налити"), button:has-text("Вилити")' },
  { id: 'pz-share', cl: 'preschool', level: 1, answers: 'button[aria-label="забрати з тарілки"]' },
  { id: 'pz-share', cl: 'preschool', level: 3, answers: 'button[aria-label="забрати з тарілки"]' },
];

for (const { id, cl, level, answers } of CASES) {
  test(`кнопки відповіді не менші за 44 px: ${id}, рівень ${level}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    // Перемикач рівня є лише на localhost (GameShell): свіжий профіль завжди відкриває рівень 1.
    if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
    const btns = page.locator(answers);
    await expect(btns.first()).toBeVisible();
    if (id === 'pz-scales' && level === 3) await expect(page.locator('button:has-text("до предмета")').first()).toBeVisible();
    const sizes = await btns.evaluateAll((els) =>
      els.map((e) => { const r = e.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes), `найменша сторона кнопки відповіді, px: ${sizes.join(', ')}`).toBeGreaterThanOrEqual(44);
  });
}
