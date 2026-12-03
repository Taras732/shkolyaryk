import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config';

// Лише e2e/export-games-list.vitest.ts: пише список ігор для Playwright.
export default mergeConfig(base, defineConfig({ test: { include: ['e2e/export-games-list.vitest.ts'] } }));
