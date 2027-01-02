import { defineConfig } from '@playwright/test';

// PW_PORT — ще один прогін поруч: свій порт і своя збірка (напр. solve на 4174, поки йде e2e на 4173).
const PORT = Number(process.env.PW_PORT) || 4173;
const DIST = PORT === 4173 ? 'dist-e2e' : `dist-e2e-${PORT}`;

// Перевіряємо зібраний застосунок, а не dev-сервер: саме його бачать діти.
export default defineConfig({
  testDir: 'e2e',
  testIgnore: ['solve/**'], // сценарії розв'язувачів: `npm run e2e:solve`
  outputDir: PORT === 4173 ? 'test-results' : `test-results-${PORT}`,
  timeout: 30_000,
  workers: 3,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'uk-UA', serviceWorkers: 'block' },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: `npx vite build --outDir ${DIST} && npx vite preview --outDir ${DIST} --port ${PORT} --strictPort`,
    port: PORT,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: 'http://placeholder.invalid',
      VITE_SUPABASE_ANON_KEY: 'placeholder',
      VITE_HOMEWORK_API: process.env.PW_HOMEWORK_API ?? '',
    },
  },
});
