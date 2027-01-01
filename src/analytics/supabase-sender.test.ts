import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventRow } from './events';

/** Які відмови бази остаточні. Текст і код відмови звірено зі справжнім Postgres у src/db/delete-child.test.ts. */
const h = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  calls: [] as string[][],
  answer: (() => null) as (rows: EventRow[]) => { code?: string; message: string } | null,
}));
vi.mock('@/utils/supabase', () => ({
  supabase: {
    from: () => ({ upsert: async (rows: EventRow[]) => { h.calls.push(rows.map((r) => r.id)); return { error: h.answer(rows) }; } }),
    auth: { getSession: async () => ({ data: { session: h.session }, error: null }) },
  },
}));

import { supabaseSender } from './supabase-sender';
import { enqueue, flushQueue, readQueue } from './analytics-core';
import { memoryStorage } from '@/school/test-storage';

const RLS = { code: '42501', message: 'new row violates row-level security policy for table "analytics_events"' };
const row = (id: string, child: string | null = 'kid', user = 'acc'): EventRow =>
  ({ id, user_id: user, child_profile_id: child, event_name: 'game_start', metadata: {}, created_at: '2027-01-01T10:00:00.000Z' });
const sendError = () => supabaseSender.send([row('e')]).then(() => null, (e: unknown) => e as Error & { permanent?: boolean });

beforeEach(() => {
  h.session = { user: { id: 'acc' } };
  h.calls = [];
  h.answer = () => null;
});

describe('відмова бази', () => {
  it('дитини вже немає, вхід чинний: остаточна', async () => {
    h.answer = () => RLS;
    expect((await sendError())?.permanent).toBe(true);
  });
  it('така сама відмова без входу або під іншим акаунтом: подія ще дійде', async () => {
    h.answer = () => RLS;
    h.session = null;
    expect(await sendError()).toMatchObject({ message: RLS.message });
    expect((await sendError())?.permanent).toBeUndefined();
    h.session = { user: { id: 'other' } };
    expect((await sendError())?.permanent).toBeUndefined();
  });
  it('немає права на таблицю чи функцію: це збій налаштування, подію не викидаємо', async () => {
    h.answer = () => ({ code: '42501', message: 'permission denied for function is_own_child' });
    expect((await sendError())?.permanent).toBeUndefined();
  });
  it('невірні дані — остаточна, обрив мережі — ні', async () => {
    h.answer = () => ({ code: '23503', message: 'fk' });
    expect((await sendError())?.permanent).toBe(true);
    h.answer = () => ({ message: 'Failed to fetch' });
    expect((await sendError())?.permanent).toBeUndefined();
  });
});

it('пізня подія видаленої дитини не зациклює чергу: решта доходить, повтору немає', async () => {
  const st = memoryStorage();
  for (const [id, childId] of [['1', 'sis'], ['2', 'gone'], ['3', null], ['4', 'gone'], ['5', 'sis']] as const) {
    enqueue(st, { id, name: 'session_start', at: '2027-01-01T10:00:00.000Z', childId, uid: 'acc', props: {} });
  }
  const saved: string[] = [];
  h.answer = (rows) => {
    if (rows.some((r) => r.child_profile_id === 'gone')) return RLS;
    saved.push(...rows.map((r) => r.id));
    return null;
  };
  expect(await flushQueue({ storage: st, sender: supabaseSender, userId: 'acc' })).toEqual({ sent: 3, left: 0, failed: false, dropped: 2 });
  expect(saved).toEqual(['1', '3', '5']);
  expect(readQueue(st)).toEqual([]);
  const before = h.calls.length;
  await flushQueue({ storage: st, sender: supabaseSender, userId: 'acc' });
  expect(h.calls).toHaveLength(before);
});
