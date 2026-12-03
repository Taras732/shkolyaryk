import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gamesForClass } from '../src/games/registry';

const CLASSES = ['preschool', 'grade1', 'grade2', 'grade3', 'grade4'] as const;

// Реєстр не завантажується в Node-процесі Playwright (потрібен Vite), тому `npm run e2e`
// спершу запускає цей файл, а e2e/games.spec.ts читає готовий список.
it('записує e2e/games.generated.json зі списком ігор за класами', () => {
  const list = CLASSES.flatMap((cl) => gamesForClass(cl).map((g) => [g.id, cl]));
  writeFileSync(new URL('./games.generated.json', import.meta.url), JSON.stringify(list, null, 1));
  expect(list.length).toBeGreaterThan(0);
});
