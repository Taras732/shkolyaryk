import { defineConfig } from '@playwright/test';

const PORT = 4173;

// Перевіряємо зібраний застосунок, а не dev-сервер: саме його бачать діти.
export default defineConfig({
  testDir: 'e2e',
  testIgnore: ['solve/**'], // сценарії розв'язувачів: `npm run e2e:solve`
  outputDir: 'test-results',
  timeout: 30_000,
  workers: 3,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'uk-UA', serviceWorkers: 'block' },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    port: PORT,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: 'http://placeholder.invalid',
      VITE_SUPABASE_ANON_KEY: 'placeholder',
      VITE_HOMEWORK_API: process.env.PW_HOMEWORK_API ?? '',
    },
  },
});
