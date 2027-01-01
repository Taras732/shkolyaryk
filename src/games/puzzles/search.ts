/** Хід головоломки «звідки → куди»: номери паличок чи пробірок. */
export type Move = readonly [from: number, to: number];

interface Puzzle<S> {
  next: (s: S) => [Move, S][];
  /** Однакові для гри стани мають однаковий ключ. */
  key: (s: S) => string;
  done: (s: S) => boolean;
  /** Скільки ходів ще треба щонайменше: що точніше, то швидший перебір. Завищувати не можна. */
  atLeast?: (s: S) => number;
}

/**
 * Найкоротший розвʼязок перебором станів; null — звідси вже не розвʼязати.
 * Стани лежать у стосах за найменшою можливою довжиною всього розвʼязку, беремо з найменшого.
 */
export function shortest<S>(start: S, { next, key, done, atLeast = () => 0 }: Puzzle<S>): Move[] | null {
  interface Node { s: S; steps: number; move?: Move; prev?: Node }
  const stacks: Node[][] = [];
  const best = new Map<string, number>();
  const add = (node: Node) => {
    const k = key(node.s);
    if ((best.get(k) ?? Infinity) <= node.steps) return;
    best.set(k, node.steps);
    (stacks[node.steps + atLeast(node.s)] ??= []).push(node);
  };
  add({ s: start, steps: 0 });
  for (let total = 0; total < stacks.length; total++) {
    while (stacks[total]?.length) {
      const node = stacks[total].pop()!;
      if (done(node.s)) {
        const moves: Move[] = [];
        for (let n: Node | undefined = node; n?.move; n = n.prev) moves.unshift(n.move);
        return moves;
      }
      if (best.get(key(node.s))! < node.steps) continue; // сюди вже знайдено коротшу дорогу
      for (const [move, s] of next(node.s)) add({ s, steps: node.steps + 1, move, prev: node });
    }
  }
  return null;
}
