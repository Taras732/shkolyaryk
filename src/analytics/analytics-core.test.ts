import { describe, expect, it } from 'vitest';
import { QUEUE_KEY, MAX_QUEUE, ack, backoffMs, describeClient, installId, enqueue, flushQueue, readQueue, scrub, type KeyValueStorage } from './analytics-core';
import type { AnalyticsEvent, EventRow, EventSender } from './events';

function mem(): KeyValueStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}
const ev = (id: string, over: Partial<AnalyticsEvent> = {}): AnalyticsEvent =>
  ({ id, name: 'session_start', at: '2026-12-05T10:00:00.000Z', childId: 'c1', props: {}, ...over }) as AnalyticsEvent;
function sink() {
  const got: EventRow[] = [];
  const s: EventSender & { fail: boolean; calls: number } = {
    fail: false, calls: 0,
    async send(rows) { s.calls++; if (s.fail) throw new Error('offline'); got.push(...rows); },
  };
  return { s, got };
}

describe('черга', () => {
  it('не додає той самий id двічі', () => {
    const st = mem();
    enqueue(st, ev('a')); enqueue(st, ev('a'));
    expect(readQueue(st)).toHaveLength(1);
  });
  it('обрізає з голови', () => {
    const st = mem();
    for (let i = 0; i < MAX_QUEUE + 5; i++) enqueue(st, ev(`e${i}`));
    const q = readQueue(st);
    expect(q).toHaveLength(MAX_QUEUE);
    expect(q[0].id).toBe('e5');
  });
  it('зіпсований вміст — порожня черга', () => {
    const st = mem(); st.data[QUEUE_KEY] = '{oops';
    expect(readQueue(st)).toEqual([]);
  });
  it('ack прибирає лише названі', () => {
    const st = mem(); enqueue(st, ev('a')); enqueue(st, ev('b'));
    expect(ack(st, ['a']).map((e) => e.id)).toEqual(['b']);
  });
});

describe('відправка', () => {
  it('без входу нічого не шле, черга лишається', async () => {
    const st = mem(); const { s } = sink(); enqueue(st, ev('a'));
    const r = await flushQueue({ storage: st, sender: s, userId: null });
    expect(s.calls).toBe(0); expect(r.left).toBe(1);
  });
  it('без мережі нічого не шле', async () => {
    const st = mem(); const { s } = sink(); enqueue(st, ev('a'));
    await flushQueue({ storage: st, sender: s, userId: 'u', online: false });
    expect(s.calls).toBe(0); expect(readQueue(st)).toHaveLength(1);
  });
  it('шле пакетами й чистить чергу', async () => {
    const st = mem(); const { s, got } = sink();
    for (let i = 0; i < 7; i++) enqueue(st, ev(`e${i}`));
    const r = await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 3 });
    expect(s.calls).toBe(3); expect(r).toEqual({ sent: 7, left: 0, failed: false });
    expect(got.every((x) => x.user_id === 'u')).toBe(true);
  });
  it('збій лишає пакет у черзі, повтор не дублює', async () => {
    const st = mem(); const { s, got } = sink();
    for (let i = 0; i < 4; i++) enqueue(st, ev(`e${i}`));
    s.fail = true;
    const r1 = await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 2 });
    expect(r1.failed).toBe(true); expect(readQueue(st)).toHaveLength(4);
    s.fail = false;
    await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 2 });
    expect(got.map((x) => x.id)).toEqual(['e0', 'e1', 'e2', 'e3']);
    expect(readQueue(st)).toHaveLength(0);
  });
  it('другий пакет не дійшов: перший не шлеться знову', async () => {
    const st = mem(); const got: string[] = []; let n = 0;
    const s: EventSender = { async send(rows) { if (++n === 2) throw new Error('x'); got.push(...rows.map((r) => r.id)); } };
    for (let i = 0; i < 4; i++) enqueue(st, ev(`e${i}`));
    await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 2 });
    expect(readQueue(st).map((e) => e.id)).toEqual(['e2', 'e3']);
    await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 2 });
    expect(got).toEqual(['e0', 'e1', 'e2', 'e3']);
  });
});

describe('кілька акаунтів на одному пристрої', () => {
  it('події іншого акаунта не йдуть під поточним і лишаються в черзі; без акаунта — йдуть', async () => {
    const st = mem(); const { s, got } = sink();
    enqueue(st, ev('a1', { uid: 'A' }));
    enqueue(st, ev('n1', { uid: null }));
    enqueue(st, ev('b1', { uid: 'B' }));
    const r = await flushQueue({ storage: st, sender: s, userId: 'B' });
    expect(got.map((x) => x.id)).toEqual(['n1', 'b1']);
    expect(got.every((x) => x.user_id === 'B')).toBe(true);
    expect(r).toEqual({ sent: 2, left: 1, failed: false });
    expect(readQueue(st).map((e) => e.id)).toEqual(['a1']);
  });
});

describe('приватність', () => {
  it('обрізає довгі тексти: повідомлення до 300, стек до 1500', () => {
    const out = scrub({ message: 'м'.repeat(5000), stack: 's'.repeat(5000) });
    expect(out.message).toHaveLength(300);
    expect(out.stack).toHaveLength(1500);
  });
  it('прибирає пошту й імена', () => {
    const out = scrub({ message: 'помилка для a.b@mail.com', nickname: 'Оля', name: 'x', nested: { email: 'a@b.cc', ok: 1 } });
    expect(JSON.stringify(out)).not.toMatch(/@|Оля/);
    expect(out).toMatchObject({ message: 'помилка для [email]', nested: { ok: 1 } });
  });
  it('enqueue чистить props', () => {
    const st = mem(); enqueue(st, ev('a', { name: 'error', props: { kind: 'js', message: 'x@y.com' } } as Partial<AnalyticsEvent>));
    expect(JSON.stringify(readQueue(st))).not.toContain('x@y.com');
  });
});

describe('дрібниці', () => {
  it('backoff росте й обмежений', () => {
    expect(backoffMs(1)).toBe(2000); expect(backoffMs(3)).toBe(8000); expect(backoffMs(50)).toBe(300_000);
  });
  it('описує клієнта', () => {
    expect(describeClient('Mozilla/5.0 (Linux; Android 14; Pixel) Mobile', false)).toEqual({ device: 'phone', os: 'android', surface: 'browser' });
    expect(describeClient('Mozilla/5.0 (iPad; CPU OS 17 like Mac OS X)', true)).toMatchObject({ device: 'tablet', os: 'ios', surface: 'pwa' });
  });
  it('пакет відхилено назавжди: поганий рядок викинуто, решта дійшла', async () => {
    const st = mem(); const got: string[] = [];
    const s: EventSender = {
      async send(rows) {
        if (rows.some((r) => r.id === 'e1')) throw Object.assign(new Error('23502'), { permanent: true });
        got.push(...rows.map((r) => r.id));
      },
    };
    for (let i = 0; i < 4; i++) enqueue(st, ev(`e${i}`));
    const r = await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 2 });
    expect(got).toEqual(['e0', 'e2', 'e3']);
    expect(r).toEqual({ sent: 3, left: 0, failed: false, dropped: 1 });
    expect(readQueue(st)).toHaveLength(0);
  });
  it('звичайний збій під час поодинокої відправки лишає решту в черзі', async () => {
    const st = mem(); let n = 0;
    const s: EventSender = {
      async send(rows) {
        n++;
        if (rows.length > 1) throw Object.assign(new Error('bad'), { permanent: true });
        if (n === 3) throw new Error('network');
      },
    };
    for (let i = 0; i < 3; i++) enqueue(st, ev(`e${i}`));
    const r = await flushQueue({ storage: st, sender: s, userId: 'u', batchSize: 3 });
    expect(r.failed).toBe(true);
    expect(readQueue(st).map((e) => e.id)).toEqual(['e1', 'e2']);
  });
});

describe('дитина, якої ще немає в базі', () => {
  it('її події чекають, решта йде; профіль дійшов — ідуть і вони', async () => {
    const st = mem(); const { s, got } = sink();
    const waiting = new Set(['new']);
    enqueue(st, ev('a', { childId: 'new' })); enqueue(st, ev('b')); enqueue(st, ev('c', { childId: null }));
    const go = () => flushQueue({ storage: st, sender: s, userId: 'u', waiting: () => waiting });
    expect(await go()).toEqual({ sent: 2, left: 1, failed: false });
    expect(got.map((r) => r.id)).toEqual(['b', 'c']);
    waiting.clear();
    expect(await go()).toEqual({ sent: 1, left: 0, failed: false });
    expect(got.map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });
  it('дитину створили, поки йшла відправка: її подія теж чекає', async () => {
    const st = mem(); const waiting = new Set<string>(); const got: string[] = [];
    enqueue(st, ev('a'));
    const s: EventSender = {
      async send(rows) {
        got.push(...rows.map((r) => r.id));
        if (got.length === 1) { waiting.add('new'); enqueue(st, ev('b', { childId: 'new' })); }
      },
    };
    await flushQueue({ storage: st, sender: s, userId: 'u', waiting: () => waiting });
    expect(got).toEqual(['a']);
    expect(readQueue(st).map((e) => e.id)).toEqual(['b']);
  });
});

describe('installId', () => {
  it('створює номер установки один раз і далі повертає той самий', () => {
    const m = new Map<string, string>();
    const st: KeyValueStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
    expect(installId(st)).toBe(installId(st));
    expect(m.size).toBe(1);
  });
});
