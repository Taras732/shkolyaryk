import { mergeConfig } from 'vitest/config';
import base from './vitest.config';

// Лише e2e/export-games-list.vitest.ts: пише список ігор для Playwright.
// include задаємо після злиття: mergeConfig склеює масиви, і тоді вдруге пішли б усі тести src.
const config = mergeConfig(base, {});
config.test = { ...config.test, include: ['e2e/export-games-list.vitest.ts'] };
export default config;
