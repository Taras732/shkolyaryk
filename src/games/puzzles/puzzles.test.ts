import { describe, it, expect } from 'vitest';
import { TASKS as JUGS, minMoves as jugMoves, pour as jugPour } from '../pz-jugs/core';
import { CAP, LEVELS as SORT, generate as sortGen, isSolvable, isSolved as sortSolved, pour as sortPour } from '../pz-sort/core';
import { balance, makeTasks as scaleTasks, reachable } from '../pz-scales/core';
import { isFair, makeTasks as shareTasks } from '../pz-share/core';
import { canMove, isSolved as hanoiSolved, move as hanoiMove, start as hanoiStart } from '../pz-hanoi/core';
import { LEVELS as LIGHTS, allOff, cross as lampCross, generate as lightsGen, hint as lampHint, play, press, solve as lampSolve } from '../pz-lights/core';
import { SIZE as MAZE, generate as mazeGen, pathLength } from '../pz-maze/core';
import { makeRound as heavierRound } from '../pz-heavier/generate';
import { canAdd, generate as pathGen, neighbours } from '../pz-path/core';
import { TASKS as RIVER, cross, minCrossings, startState, trouble } from '../pz-river/core';

const D = [1, 2, 3] as const;

describe('Переливайка', () => {
  it('кожна задача розв\'язна, і рівні не легшають', () => {
    for (const d of D) for (const t of JUGS[d]) expect(jugMoves(t), JSON.stringify(t)).toBeGreaterThan(0);
    const worst = (d: 1 | 2 | 3) => Math.max(...JUGS[d].map(jugMoves));
    expect(worst(1)).toBeLessThanOrEqual(worst(2));
  });
  it('переливання не переповнює банку й не створює воду', () => {
    const t = JUGS[2][0];
    expect(jugPour(t, [0, 5], 1, 0)).toEqual([3, 2]);
  });
});

describe('Сортуй кольори', () => {
  it('розкладка розв\'язна, не складена, кожного кольору рівно CAP', () => {
    for (const d of D) {
      for (let k = 0; k < 5; k++) {
        const t = sortGen(d);
        expect(sortSolved(t)).toBe(false);
        expect(isSolvable(t)).toBe(true);
        const counts = t.flat().reduce<Record<number, number>>((m, c) => ((m[c] = (m[c] ?? 0) + 1), m), {});
        expect(Object.values(counts).every((v) => v === CAP)).toBe(true);
        expect(t.length).toBe(SORT[d].colors + SORT[d].empty);
      }
    }
  });
  it('лити можна лише на такий самий колір або в порожню', () => {
    expect(sortPour([[0, 1], [0]], 0, 1)).toEqual([[0, 1], [0]]);
    expect(sortPour([[0, 1], [1]], 0, 1)).toEqual([[0], [1, 1]]);
  });
});

describe('Терези', () => {
  it('вагу завжди можна врівноважити; на 3 рівні — лише з гирями на обох шальках', () => {
    for (const d of D) {
      for (const t of scaleTasks(d)) {
        expect(reachable(t.weights, t.weight, t.twoSided)).toBe(true);
        if (d === 3) expect(reachable(t.weights, t.weight, false)).toBe(false);
      }
    }
  });
  it('баланс: гирі справа мінус предмет', () => {
    const t = { item: { emoji: '🍉', name: 'кавун', acc: 'кавун' }, weight: 7, weights: [1, 2, 5], twoSided: false };
    expect(balance(t, [0, 1, 1])).toBe(0);
  });
});

describe('Розклади порівну', () => {
  it('на 1–2 рівнях ділиться націло, на 3 — з остачею', () => {
    for (const t of shareTasks(1)) expect(t.n % t.k).toBe(0);
    for (const t of shareTasks(3)) expect(t.n % t.k).toBeGreaterThan(0);
  });
  it('порівну — коли тарілки рівні і в коробці менше, ніж тарілок', () => {
    expect(isFair([4, 4, 4], 0)).toBe(true);
    expect(isFair([4, 4, 4], 2)).toBe(true);
    expect(isFair([4, 4, 4], 3)).toBe(false);
    expect(isFair([5, 4, 4], 0)).toBe(false);
  });
});

describe('Ханойська вежа', () => {
  it('розв\'язується класичним алгоритмом за 2^n−1 ходів', () => {
    const solve = (n: number, a: number, b: number, c: number, out: [number, number][]) => {
      if (n === 0) return;
      solve(n - 1, a, c, b, out);
      out.push([a, c]);
      solve(n - 1, b, a, c, out);
    };
    for (const n of [3, 4, 5]) {
      const moves: [number, number][] = [];
      solve(n, 0, 1, 2, moves);
      let p = hanoiStart(n);
      for (const [f, t] of moves) {
        expect(canMove(p, f, t)).toBe(true);
        p = hanoiMove(p, f, t);
      }
      expect(hanoiSolved(p, n)).toBe(true);
      expect(moves.length).toBe(2 ** n - 1);
    }
  });
  it('велике на мале — не можна', () => {
    const p = hanoiMove(hanoiStart(3), 0, 1);
    expect(canMove(p, 0, 1)).toBe(false);
  });
});

describe('Вимкни всі лампи', () => {
  /** Повний перебір наборів натискань 3×3 (512): найменша кількість, що гасить поле. */
  const fewest = (board: boolean[]) => {
    let best = Infinity;
    for (let mask = 0; mask < 512; mask++) {
      const set = board.map((_, i) => i).filter((i) => mask & (1 << i));
      if (set.length < best && allOff(set.reduce((b, i) => press(b, i, 3), board))) best = set.length;
    }
    return best;
  };

  it('вхід мʼякий: усі рівні 3×3, натискань 1 → 2 → 4', () => {
    expect(LIGHTS).toEqual({ 1: { n: 3, presses: 1 }, 2: { n: 3, presses: 2 }, 3: { n: 3, presses: 4 } });
  });
  it.each(D)('рівень %i: кожне можливе поле не порожнє й гаситься не більше ніж за обіцяні натискання', (d) => {
    const { presses } = LIGHTS[d];
    // усі набори з `presses` різних ламп: генератор отримує їх по черзі замість випадку
    const sets = Array.from({ length: 512 }, (_, mask) => Array.from({ length: 9 }, (_, i) => i).filter((i) => mask & (1 << i))).filter((set) => set.length === presses);
    for (const set of sets) {
      const queue = [...set];
      const g = lightsGen(d, () => (queue.shift()! + 0.5) / 9);
      expect(g.board).toHaveLength(9);
      expect(g.presses).toBe(presses);
      expect(allOff(g.board)).toBe(false);
      expect(fewest(g.board), `натискання ${set}`).toBeLessThanOrEqual(presses);
    }
  });

  /** Поле рівня після кількох випадкових ходів дитини: з такого вона й просить підказку. */
  const midGame = (d: 1 | 2 | 3) => {
    const { n, board } = lightsGen(d);
    const moves = Array.from({ length: Math.floor(Math.random() * 7) }, () => Math.floor(Math.random() * n * n));
    return { n, start: board, board: play(board, moves, n) };
  };
  it.each(D)('рівень %i: solve гасить випадкове поле, і коротшого набору нема', (d) => {
    for (let k = 0; k < 40; k++) {
      const { n, start, board } = midGame(d);
      for (const b of [start, board]) {
        const set = lampSolve(b, n)!;
        expect(allOff(play(b, set, n)), `поле ${b}`).toBe(true);
        expect(set, `поле ${b}`).toHaveLength(fewest(b));
      }
      expect(lampSolve(start, n)!.length).toBeLessThanOrEqual(LIGHTS[d].presses);
    }
  });
  it('solve: темне поле — нічого не тиснути; нерозвʼязне 4×4 — null; з кількох розвʼязків бере найкоротший', () => {
    expect(lampSolve(Array(9).fill(false), 3)).toEqual([]);
    const dark = Array(16).fill(false) as boolean[];
    expect(lampSolve(press(dark, 5, 4), 4)).toEqual([5]);
    // на 4×4 різні набори дають те саме поле: усі 16 ламп можна замінити щонайбільше сімома
    const all = play(dark, dark.map((_, i) => i), 4);
    const set = lampSolve(all, 4)!;
    expect(allOff(play(all, set, 4))).toBe(true);
    expect(set.length).toBeLessThanOrEqual(7);
    expect(lampSolve(dark.map((_, i) => i === 0), 4)).toBeNull();
  });
  it.each(D)('рівень %i: підказка рахує від поточного поля, і кожна на крок ближче до темряви', (d) => {
    for (let k = 0; k < 40; k++) {
      const { n, board } = midGame(d);
      let b = board;
      for (let left = fewest(board); left > 0; left--) {
        b = press(b, lampHint(b, n)!, n);
        expect(fewest(b), `поле ${board}`).toBe(left - 1);
      }
      expect(allOff(b)).toBe(true);
      expect(lampHint(b, n)).toBeNull();
    }
  });
});

describe('Вимкни всі лампи: зміна й крок назад', () => {
  const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
  it('хрестик: центр — 5 ламп, край — 4, кут — 3', () => {
    expect(sorted(lampCross(4, 3))).toEqual([1, 3, 4, 5, 7]);
    expect(sorted(lampCross(1, 3))).toEqual([0, 1, 2, 4]);
    expect(sorted(lampCross(2, 3))).toEqual([1, 2, 5]);
  });
  it('натискання міняє саме лампи хрестика: і ті, що світили, і ті, що ні', () => {
    for (const d of D) {
      const { n, board } = lightsGen(d);
      board.forEach((_, i) => {
        const after = press(board, i, n);
        expect(board.map((_, k) => k).filter((k) => after[k] !== board[k])).toEqual(sorted(lampCross(i, n)));
      });
    }
  });
  it('без останнього ходу поле таке, як було до нього; без ходів — стартове', () => {
    const { n, board } = lightsGen(3);
    const moves = [4, 0, 4, 8, 1];
    for (let k = moves.length; k > 0; k--) {
      const before = play(board, moves.slice(0, k - 1), n);
      expect(play(board, moves.slice(0, k), n)).toEqual(press(before, moves[k - 1], n));
    }
    expect(play(board, [], n)).toEqual(board);
  });
});

describe('Лабіринт', () => {
  it('вихід досяжний; на більших рівнях шлях довший', () => {
    for (const d of D) {
      const n = MAZE[d];
      expect(pathLength(mazeGen(n), n)).toBeGreaterThanOrEqual(2 * (n - 1));
    }
  });
});

describe('Хто важчий?', () => {
  it('відповідь — серед варіантів і випливає зі зважувань', () => {
    for (const d of D) {
      for (let k = 0; k < 20; k++) {
        const { payload, answer } = heavierRound(d);
        expect(payload.options).toContain(answer);
        const heavies = new Set(payload.weighings.map((w) => w.heavy));
        const lights = new Set(payload.weighings.map((w) => w.light));
        if (payload.ask === 'heaviest') expect(heavies.has(answer) && !lights.has(answer)).toBe(true);
        else expect(lights.has(answer) && !heavies.has(answer)).toBe(true);
      }
    }
  });
});

describe('Шлях до числа', () => {
  it('є шлях потрібної довжини з потрібною сумою', () => {
    for (const d of D) {
      const t = pathGen(d);
      const find = (path: number[], sum: number): boolean => {
        if (sum === t.target && path.length === t.len) return true;
        if (sum >= t.target || path.length >= t.len) return false;
        const next = path.length ? neighbours(path[path.length - 1], t.n) : t.grid.map((_, i) => i);
        return next.some((i) => canAdd(path, i, t.n) && find([...path, i], sum + t.grid[i]));
      };
      expect(find([], 0)).toBe(true);
    }
  });
});

describe('Переправа', () => {
  it('кожну переправу можна пройти; класика — за 7 переправ', () => {
    for (const d of D) expect(minCrossings(RIVER[d]), `рівень ${d}`).toBeGreaterThan(0);
    expect(minCrossings(RIVER[1])).toBe(7);
  });
  it('везти вовка першим — коза з капустою лишаються самі', () => {
    const t = RIVER[1];
    expect(trouble(t, cross(t, startState(t), ['wolf'])!)).toEqual(['goat', 'cabbage']);
  });
});
