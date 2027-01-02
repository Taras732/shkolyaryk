import { describe, expect, it } from 'vitest';
import colorsFind, { pickDistractors, type ColorId } from './index';

const ALL: ColorId[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'brown', 'black', 'white', 'gray', 'cyan', 'lime', 'navy'];
const BLUES = ['blue', 'cyan', 'navy'];

describe('colors-find: відтінки синього', () => {
  it('у варіантах завдання — не більше одного з синій / блакитний / темно-синій', () => {
    for (let k = 0; k < 200; k++) for (const t of ALL) {
      const opts = [t, ...pickDistractors(t, ALL, 3, true)];
      expect(opts.filter((c) => BLUES.includes(c)).length).toBeLessThanOrEqual(1);
      expect(opts).toHaveLength(4);
    }
  });
  it('generate рівня 3: те саме на справжніх раундах', () => {
    for (let k = 0; k < 100; k++) for (const r of colorsFind.generate(3, 'L0').rounds) {
      const names = r.payload.options.map((o: { name: string }) => o.name);
      expect(names.filter((n: string) => /синій|блакитний/i.test(n)).length).toBeLessThanOrEqual(1);
    }
  });
});
