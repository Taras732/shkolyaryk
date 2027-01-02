import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextGame, noteQuickExit, quickExits } from './quick-exits';

const NOW = new Date(2027, 0, 1, 15, 0).getTime();
const DAY = 86_400_000;
const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() { return mem.size; },
  });
  mem.set('shk_guest_profiles', JSON.stringify([{ id: 'k1' }, { id: 'k2' }]));
});

describe('швидкі закриття', () => {
  it('рахуються окремо для кожної дитини й гри', () => {
    noteQuickExit('k1', 'b', NOW);
    noteQuickExit('k1', 'b', NOW);
    noteQuickExit('k1', 'c', NOW);
    noteQuickExit('k2', 'b', NOW);
    expect(quickExits('k1', NOW)).toEqual({ b: 2, c: 1 });
    expect(quickExits('k2', NOW)).toEqual({ b: 1 });
  });

  it('завтра рахунок починається спочатку', () => {
    noteQuickExit('k1', 'b', NOW);
    expect(quickExits('k1', NOW + DAY)).toEqual({});
    noteQuickExit('k1', 'b', NOW + DAY);
    expect(quickExits('k1', NOW + DAY)).toEqual({ b: 1 });
  });

  it('битий запис не ламає гру', () => {
    mem.set('shk.quit.v1.k1', '{');
    expect(quickExits('k1', NOW)).toEqual({});
  });
});

describe('«Далі»: наступна гра місця', () => {
  const list = ['a', 'b', 'c', 'd'];
  it('за списком по колу', () => {
    expect(nextGame(list, 'a', {})).toBe('b');
    expect(nextGame(list, 'd', {})).toBe('a');
  });
  it('пропускає закриту двічі, закриту раз — ні', () => {
    expect(nextGame(list, 'a', { b: 1 })).toBe('b');
    expect(nextGame(list, 'a', { b: 2 })).toBe('c');
    expect(nextGame(list, 'a', { b: 2, c: 3 })).toBe('d');
    expect(nextGame(list, 'd', { a: 2 })).toBe('b');
  });
  it('усі інші закриті — звичайна наступна, а не та сама гра', () => {
    expect(nextGame(list, 'b', { a: 2, c: 2, d: 2 })).toBe('c');
  });
  it('інших ігор немає або гра не з цього місця — undefined', () => {
    expect(nextGame(['a'], 'a', {})).toBeUndefined();
    expect(nextGame(list, 'x', {})).toBeUndefined();
  });
});
