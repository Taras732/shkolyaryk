import type { Page } from '@playwright/test';
import { asChild, expect, type ClassLevel } from './app';

// Спільне для перевірок допомоги «Не виходить?» у головоломках.
export const help = (page: Page) => page.getByRole('button', { name: 'Не виходить?' });
export const button = (page: Page, name: string) => page.getByRole('button', { name });
export const level = (page: Page, n: number) => page.locator(`button[title="Рівень ${n}"]`);

export async function open(page: Page, id: string, cl: ClassLevel, lv: 1 | 2 | 3 | 4) {
  await asChild(page, cl);
  await page.clock.install();
  await page.goto(`/game/${id}`);
  await level(page, lv).tap();
  await expect(level(page, lv)).toHaveCSS('background-color', 'rgb(240, 138, 36)');
}
