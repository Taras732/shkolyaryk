import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Сценарії e2e/solve/*: окремий запуск `npm run e2e:solve`, у `npm run check` не входять.
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: 'solve/**/*.spec.ts',
});
