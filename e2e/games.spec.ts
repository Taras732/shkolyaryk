import { readFileSync } from 'node:fs';
import { asChild, expect, expectNoSideScroll, test, type ClassLevel } from './app';

// Список береться з реєстру (його пише e2e/export-games-list.vitest.ts перед e2e):
// нова гра потрапляє сюди сама.
const LIST: [string, ClassLevel][] = JSON.parse(
  readFileSync(new URL('./games.generated.json', import.meta.url), 'utf8'),
);

const GAME_BUTTON = 'button:visible:not([aria-label="Вийти"]):not([aria-label="Назад"])'
  + ':not([aria-label="Карта екранів"]):not([title^="Рівень"])';
// Ігри без жодної кнопки (дихання йде саме): для них досить кнопок оболонки.
const NO_BUTTONS = new Set(['breathing']);

test('список ігор не порожній', () => {
  expect(LIST.length).toBeGreaterThan(0);
});

for (const [id, cl] of LIST) {
  test(`гра відкривається: ${id}, ${cl}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    // Кнопки оболонки (вихід, назад, рівні) і DEV є завжди: потрібна хоч одна кнопка самої гри.
    await expect(page.locator(NO_BUTTONS.has(id) ? 'button:visible' : GAME_BUTTON).first()).toBeVisible();
    await expect(page.getByText('Завантаження…')).toHaveCount(0);
    await expect(page.getByText('Такої гри немає.')).toHaveCount(0);
    await expectNoSideScroll(page);
  });
}
