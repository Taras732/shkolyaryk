import { describe, expect, it } from 'vitest';
import { LEVELS, SIZE, isSolved, moveTo, parse, position, range, solve } from './core';
import * as copy from '../../../e2e/solve/traffic-rules';

// e2e/solve/traffic-rules.ts — копія правил для сценарію (Playwright не вантажить цю теку). Тут ловимо розбіжність.
const layouts = Object.values(LEVELS).flat();
const asCopy = (cars: ReturnType<typeof parse>): copy.Car[] => cars.map(({ row, col, len, horizontal }) => ({ row, col, len, horizontal }));

describe('traffic: копія правил у e2e/solve/traffic-rules.ts збігається з грою', () => {
  it('розмір поля однаковий', () => {
    expect(copy.SIZE).toBe(SIZE);
  });

  it.each(layouts)('canGo збігається з range для кожної машини: %s', (layout) => {
    const cars = parse(layout);
    const cc = asCopy(cars);
    cars.forEach((car, i) => {
      const [lo, hi] = range(cars, car.id);
      expect(copy.pos(cc[i])).toBe(position(car));
      for (let p = -1; p <= SIZE; p++) {
        // у межах діапазону гри клітинка вільна; одразу за його краєм — ні (стіна чи машина)
        if (p >= lo && p <= hi) expect(copy.canGo(cc, i, p), `p=${p}`).toBe(true);
        else if (p === lo - 1 || p === hi + 1) expect(copy.canGo(cc, i, p), `p=${p}`).toBe(false);
      }
    });
  });

  it.each(layouts)('розв’язок із копії виїжджає за правилами гри: %s', (layout) => {
    const cars = parse(layout);
    const moves = copy.solve(asCopy(cars));
    expect(moves).not.toBeNull();
    expect(solve(cars)).toBeGreaterThan(0);
    let cur = cars;
    for (const [i, d] of moves!) {
      const p = position(cur[i]) + d;
      const [lo, hi] = range(cur, cur[i].id);
      expect(p >= lo && p <= hi, `хід ${i}${d} дозволений грою`).toBe(true);
      cur = cur.map((c, j) => (j === i ? moveTo(c, p) : c));
    }
    expect(isSolved(cur)).toBe(true);
  }, 60_000); // пошук у ширину на найважчих полях довгий, особливо під навантаженням

  it.each(layouts)('isSolved копії збігається з грою на кожній позиції червоної: %s', (layout) => {
    const cars = parse(layout);
    let seenSolved = false, seenNot = false;
    for (let p = 0; p + cars[0].len <= SIZE; p++) {
      const game = [moveTo(cars[0], p), ...cars.slice(1)];
      const want = isSolved(game);
      expect(copy.isSolved(asCopy(game)), `col=${p}`).toBe(want);
      if (want) seenSolved = true; else seenNot = true;
    }
    expect(seenSolved && seenNot).toBe(true);
  });
});
