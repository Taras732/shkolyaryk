import { describe, expect, it } from 'vitest';
import { loadFacts, type CabinetEventSource } from './cabinet-source';

const NOW = Date.now();
const log = [{ at: NOW - 1000, gameId: 'g', difficulty: 1, mistakes: 1, stars: 2, total: 5 }];

describe('loadFacts', () => {
  it('є події — беремо їх', async () => {
    const src: CabinetEventSource = { fetchChildEvents: async () => [{ name: 'task_answer', at: NOW, props: { gameId: 'a', correct: false } }] };
    const r = await loadFacts(src, 'c', NOW, () => log);
    expect(r.from).toBe('events');
    expect(r.facts[0].gameId).toBe('a');
  });
  it('подій немає — запасний журнал', async () => {
    const r = await loadFacts({ fetchChildEvents: async () => [] }, 'c', NOW, () => log);
    expect(r.from).toBe('log');
    expect(r.facts[0].gameId).toBe('g');
  });
  it('мережа впала — журнал, без винятку', async () => {
    const r = await loadFacts({ fetchChildEvents: async () => { throw new Error('offline'); } }, 'c', NOW, () => log);
    expect(r.from).toBe('log');
  });
});
