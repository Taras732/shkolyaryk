import { describe, expect, it } from 'vitest';
import { CHILD_PREFIXES, NOT_CHILD_KEYS, SHARED_KEYS } from './storage-keys';

/**
 * Сторож: новий ключ сховища, якого немає в storage-keys.ts, лишився б на пристрої після
 * видалення дитини. Упав цей тест — впишіть ключ у CHILD_PREFIXES, SHARED_KEYS або NOT_CHILD_KEYS.
 */
const all = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const files = Object.entries(all)
  .filter(([path]) => !/\.test\.tsx?$/.test(path) && path !== '/src/school/storage-keys.ts')
  .map(([path, text]) => [path, text.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')] as const);

/** Ключі з коду: `${…}` у шаблоні замінено на X. Класи CSS (className) — не ключі. */
function keysIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(['"`])(shk[._-].*?)\1/g)) {
    if (/className=\{?$/.test(text.slice(0, m.index))) continue;
    out.push(m[2].replace(/\$\{[^}]*\}/g, 'X'));
  }
  // ключ без нашого префікса: сталий рядок прямо у виклику сховища
  for (const m of text.matchAll(/(?:\.(?:get|set|remove)Item|\bstorage\.\w+(?:<[^(]*>)?)\(\s*(['"`])(.+?)\1/g)) {
    out.push(m[2].replace(/\$\{[^}]*\}/g, 'X'));
  }
  return [...new Set(out)];
}
const isKnown = (key: string) =>
  NOT_CHILD_KEYS.includes(key) ||
  SHARED_KEYS.some(([re]) => re.test(key)) ||
  CHILD_PREFIXES.some((p) => key === p || key.startsWith(`${p}X`));

/** Хто пише в сховище напряму. Дані дитини — лише через setChildItem, тут їх немає або вони перевірені окремо. */
const DIRECT = [
  '/src/utils/storage.ts',
  '/src/utils/child-storage.ts',
  '/src/stores/useProfileStore.ts', // списки дітей: лише ті, хто ще є на пристрої
  '/src/stores/useAuthStore.ts', // позначки входу
  '/src/school/family-sync.ts', // відбитки й стан синхронізації; блоки дітей — через setChildItem
  '/src/school/device-code.ts', // коди: перевіряє, що дитина є
  '/src/pages/Start.tsx', // роль дорослого
  '/src/pages/RoleSelect.tsx', // роль дорослого
];

describe('ключі сховища описані', () => {
  it('сторож бачить ключі в коді', () => {
    const found = files.flatMap(([, t]) => keysIn(t));
    expect(files.length).toBeGreaterThan(100);
    for (const k of ['shk.sparks.v1.X', 'shk.coloring.v1.X.X', 'shk.lang.X', 'shk_user_X_profiles', 'shk.codes.v1']) {
      expect(found, k).toContain(k);
    }
  });

  it('незнайомий ключ сторож помічає', () => {
    for (const code of ['const k = `shk.newgame.v1.${id}`', "localStorage.getItem('newgame')", 'storage.setJSON(`shk_user_${u}_diary`, x)']) {
      expect(keysIn(code).some((k) => !isKnown(k)), code).toBe(true);
    }
  });

  it('кожен ключ у src/ є в переліку', () => {
    const unknown = files.flatMap(([path, t]) => keysIn(t).filter((k) => !isKnown(k)).map((k) => `${path}: ${k}`));
    expect(unknown, 'допишіть ключ у src/school/storage-keys.ts').toEqual([]);
  });

  it('напряму в сховище пишуть лише відомі файли, решта — через setChildItem', () => {
    const direct = files
      .filter(([, t]) => /(local|session)Storage\s*(\.setItem|\[)|\bstorage\.set(JSON)?\(|indexedDB|document\.cookie|\bcaches\./.test(t))
      .map(([path]) => path)
      .filter((p) => !DIRECT.includes(p));
    expect(direct, 'пишіть через setChildItem (src/utils/child-storage.ts)').toEqual([]);
  });

  it('файл, що пише дані дитини, має ключ із переліку', () => {
    const bad = files
      .filter(([path, t]) => path !== '/src/utils/child-storage.ts' && /\bsetChildItem\(/.test(t) && !keysIn(t).some(isKnown))
      // family-sync бере префікси з BLOCKS, Placement — власний ключ із переліку
      .filter(([path]) => path !== '/src/school/family-sync.ts')
      .map(([path]) => path);
    expect(bad).toEqual([]);
  });
});
