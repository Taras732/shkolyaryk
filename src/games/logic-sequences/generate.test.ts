import { describe, expect, it } from 'vitest';
import game, { generate, optionsFor } from './index';
import type { Difficulty, ProfileLevel } from '../types';

const RUNS = 300;

/** Ряди однієї гри разом зі схованим числом. */
const rows = (d: Difficulty, level: ProfileLevel, seed: number): number[][] =>
  generate(d, level, undefined, seed).rounds.map((r) => r.payload.sequence);

const isDoubling = (s: number[]) => s.slice(1).every((v, i) => v === s[i] * 2);
const diffs = (s: number[]) => s.slice(1).map((v, i) => v - s[i]);
/** Крок ряду, якщо він сталий; інакше null. */
const stepOf = (s: number[]) => (new Set(diffs(s)).size === 1 ? s[1] - s[0] : null);

describe('logic-sequences', () => {
  it.each([
    [1, 'L0'], [2, 'L0'], [3, 'L0'], [1, 'L3'], [2, 'L3'], [3, 'L3'],
  ] as const)('level %i %s: no sequence twice in a game, no same answer twice in a row', (d, level) => {
    for (let k = 0; k < RUNS; k++) {
      const { rounds } = game.generate(d, level);
      const keys = rounds.map((r) => (r.payload as { sequence: number[] }).sequence.join(','));
      expect(new Set(keys).size).toBe(rounds.length);
      for (let i = 1; i < rounds.length; i++) expect(rounds[i].answer).not.toBe(rounds[i - 1].answer);
    }
  });

  it.each([1, 2, 3] as const)('школа, рівень %i: за гру не більше 2 рядів на подвоєння', (d) => {
    for (let seed = 1; seed <= RUNS; seed++) {
      expect(rows(d, 'L3', seed).filter(isDoubling).length, `зерно ${seed}`).toBeLessThanOrEqual(2);
    }
  });

  it('школа, рівні 2 і 3: у кожній грі є кожен вид ряду', () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      for (const d of [2, 3] as const) {
        const r = rows(d, 'L3', seed);
        expect(r.some(isDoubling), `подвоєння: рівень ${d}, зерно ${seed}`).toBe(true);
        expect(r.some((s) => stepOf(s) !== null), `сталий крок: рівень ${d}, зерно ${seed}`).toBe(true);
      }
      expect(rows(3, 'L3', seed).some((s) => stepOf(s) === null && !isDoubling(s)), `крок росте: зерно ${seed}`).toBe(true);
    }
  });

  it.each([1, 2, 3] as const)('дошкілля, рівень %i: у кожній грі є «+1», «−1» і «+2», інших кроків немає', (d) => {
    for (let seed = 1; seed <= RUNS; seed++) {
      const steps = rows(d, 'L0', seed).map(stepOf);
      expect(new Set(steps), `зерно ${seed}`).toEqual(new Set([1, -1, 2]));
      for (const s of [1, -1, 2]) expect(steps.filter((x) => x === s).length).toBeLessThanOrEqual(2);
    }
  });

  it('дошкілля: у межах 10 увесь рівень 1, а «−1» і «+2» — на всіх рівнях', () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      for (const d of [1, 2, 3] as const) {
        for (const s of rows(d, 'L0', seed)) {
          expect(Math.min(...s)).toBeGreaterThanOrEqual(0);
          if (d === 1 || stepOf(s) !== 1) expect(Math.max(...s), `рівень ${d}: ${s}`).toBeLessThanOrEqual(10);
        }
      }
    }
  });

  it('порядок видів перемішаний: гра не завжди починається з того самого', () => {
    const first = new Set(Array.from({ length: 50 }, (_, i) => stepOf(rows(1, 'L0', i + 1)[0])));
    expect(first).toEqual(new Set([1, -1, 2]));
  });

  it('дошкілля: варіанти відповіді не більші за межу рівня (рівень 1 — до 10)', () => {
    for (let seed = 1; seed <= RUNS; seed++) for (const [d, top] of [[1, 10], [2, 15], [3, 20]] as const) {
      for (const r of generate(d, 'L0', 'preschool', seed).rounds) {
        const o = optionsFor(r.payload);
        expect(Math.max(...o), `рівень ${d}: ${o}`).toBeLessThanOrEqual(top);
        expect(new Set(o).size).toBe(4);
        expect(o).toContain(r.answer);
      }
    }
  });

  it('1–2 клас: усі числа до 100 на кожному рівні, 3–4 клас — більші теж трапляються', () => {
    const most = (cls: 'grade1' | 'grade2' | 'grade3') => {
      let m = 0;
      for (let seed = 1; seed <= RUNS; seed++) for (const d of [1, 2, 3] as const) {
        for (const r of generate(d, 'L3', cls, seed).rounds) m = Math.max(m, ...r.payload.sequence, ...optionsFor(r.payload));
      }
      return m;
    };
    expect(most('grade1')).toBeLessThanOrEqual(100);
    expect(most('grade2')).toBeLessThanOrEqual(100);
    expect(most('grade3')).toBeGreaterThan(100);
  });
});
