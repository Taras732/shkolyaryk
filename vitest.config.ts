import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      // Тести не мають ходити в справжню базу: createClient лише вимагає непорожню адресу.
      env: {
        VITE_SUPABASE_URL: 'http://placeholder.invalid',
        VITE_SUPABASE_ANON_KEY: 'placeholder',
        VITE_HOMEWORK_API: '',
      },
    },
  }),
);
