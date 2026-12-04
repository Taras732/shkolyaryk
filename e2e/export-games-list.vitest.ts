import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gamesForClass } from '../src/games/registry';
import { CLASS_LEVELS } from '../src/games/types';

// Реєстр не завантажується в Node-процесі Playwright (потрібен Vite), тому `npm run e2e`
// спершу запускає цей файл, а e2e/games.spec.ts читає готовий список.
it('записує e2e/games.generated.json зі списком ігор за класами', () => {
  const list = CLASS_LEVELS.flatMap((cl) => gamesForClass(cl).map((g) => [g.id, cl]));
  writeFileSync(new URL('./games.generated.json', import.meta.url), JSON.stringify(list, null, 1));
  expect(list.length).toBeGreaterThan(0);
});
