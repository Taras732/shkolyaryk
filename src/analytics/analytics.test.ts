import { beforeEach, expect, it, vi } from 'vitest';
import { memoryStorage } from '@/school/test-storage';

/** Після видалення дитини події з відкритої гри йдуть далі, але вже без її id. */
const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  vi.resetModules();
  const localStorage = memoryStorage(mem);
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', { localStorage, location: { hostname: 'x' } });
  vi.stubGlobal('navigator', { onLine: false });
});

it('подія після видалення не повертає id дитини в чергу', async () => {
  const { track } = await import('./analytics');
  const { eraseChild } = await import('@/school/erase-child-core');
  mem.set('shk_guest_profiles', '[{"id":"kid"},{"id":"sis"}]');
  const ids = () => JSON.parse(mem.get('shk.analytics.queue.v1')!).map((e: { childId: string | null }) => e.childId);
  track('session_start', {}, { childId: 'kid' });
  track('session_start', {}, { childId: 'sis' });
  expect(ids()).toEqual(['kid', 'sis']);
  eraseChild(localStorage, 'kid');
  expect(ids()).toEqual(['sis']);
  track('session_start', {}, { childId: 'kid' });
  expect(ids()).toEqual(['sis', null]);
});
