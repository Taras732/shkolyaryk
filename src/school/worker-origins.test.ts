import { expect, it } from 'vitest';

const toml = Object.values(import.meta.glob<string>('/worker/homework/wrangler.toml', { query: '?raw', import: 'default', eager: true }))[0];

it('воркер впускає сайт і застосунок на Android (Capacitor ходить з https://localhost)', () => {
  const allowed = /^ALLOWED_ORIGINS = "(.*)"$/m.exec(toml)![1].split(',');
  expect(allowed).toEqual(expect.arrayContaining(['https://shkolyaryk.kuznya.studio', 'https://localhost']));
});
