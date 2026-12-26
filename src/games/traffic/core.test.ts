import { describe, expect, it } from 'vitest';
import { LEVELS, SIZE, parse, solve } from './core';

const all = Object.entries(LEVELS).flatMap(([band, list]) => list.map((layout) => [band, layout] as const));

describe('Затор: усі рівні', () => {
  it.each(all)('%s %s можна розвʼязати', (_band, layout) => {
    const rows = layout.split('/');
    expect(rows).toHaveLength(SIZE);
    for (const r of rows) expect(r).toHaveLength(SIZE);
    const cars = parse(layout);
    expect(cars[0]).toMatchObject({ id: 'R', row: 2, len: 2, horizontal: true });
    for (const c of cars) {
      // кожна машина — суцільна смуга з 2–3 клітинок
      expect([2, 3]).toContain(c.len);
      for (let k = 0; k < c.len; k++) expect(rows[c.row + (c.horizontal ? 0 : k)][c.col + (c.horizontal ? k : 0)]).toBe(c.id);
    }
    expect([...rows.join('')].filter((ch) => ch !== '.')).toHaveLength(cars.reduce((s, c) => s + c.len, 0));
    expect(solve(cars)).toBeGreaterThan(0);
  });
});
