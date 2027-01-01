import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './test-storage';

/** Прогрес дитини не губиться при синхронізації: гра під час запиту, застаріла відповідь, чужі профілі. */
const API = 'https://w.test';
const mem = new Map<string, string>();
type Body = { states: Record<string, Record<string, { data: string; at: number }>> };

async function load(account: string) {
  vi.stubEnv('VITE_HOMEWORK_API', API);
  vi.resetModules();
  const { useAuthStore } = await import('@/stores/useAuthStore');
  const { useProfileStore } = await import('@/stores/useProfileStore');
  const sync = await import('./family-sync');
  const run = await import('./family-sync-run');
  useAuthStore.setState({ user: { id: account } as never, session: { access_token: 't', user: { id: account } } as never });
  return { useProfileStore, sync, run };
}
const reply = (states: Body['states']) => new Response(JSON.stringify({ profiles: [], states }), { status: 200 });

beforeEach(() => {
  mem.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('синхронізація не губить прогрес', () => {
  it('гру завершено, поки йшов запит: новий прогрес лишається й іде наступним запитом', async () => {
    const { sync } = await load('acc-a');
    mem.set('shk.tt.v2.k1', 'before');
    const bodies: Body[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Body;
      bodies.push(body);
      if (bodies.length === 1) mem.set('shk.tt.v2.k1', 'after-game');
      return reply(body.states);
    }));
    await sync.syncFamily(false, ['k1']);
    expect(mem.get('shk.tt.v2.k1')).toBe('after-game');
    await sync.syncFamily(false, ['k1']);
    expect(bodies[1].states.k1.tables.data).toBe('after-game');
  });

  it('сервер віддав старіше, ніж пристрій уже синхронізував: локальне не затирається, іде ще раз', async () => {
    const { sync } = await load('acc-a');
    mem.set('shk.tt.v2.k1', 'fresh');
    const bodies: Body[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Body;
      bodies.push(body);
      return bodies.length === 2 ? reply({ k1: { tables: { data: 'stale', at: 5 } } }) : reply(body.states);
    }));
    await sync.syncFamily(false, ['k1']);
    await sync.syncFamily(false, ['k1']);
    expect(mem.get('shk.tt.v2.k1')).toBe('fresh');
    await sync.syncFamily(false, ['k1']);
    expect(bodies[2].states.k1.tables.data).toBe('fresh');
  });

  it('новіше з іншого пристрою, як і раніше, приходить', async () => {
    const { sync } = await load('acc-a');
    mem.set('shk.tt.v2.k1', 'mine');
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) =>
      ++n === 1 ? reply((JSON.parse(String(init.body)) as Body).states) : reply({ k1: { tables: { data: 'other-device', at: Date.now() + 1000 } } })));
    await sync.syncFamily(false, ['k1']);
    expect(await sync.syncFamily(false, ['k1'])).toBe(true);
    expect(mem.get('shk.tt.v2.k1')).toBe('other-device');
  });

  it('під акаунтом старий документ не затирає невідправлений прогрес гостьової дитини на цьому пристрої', async () => {
    const { sync } = await load('acc-a');
    mem.set('shk.tt.v2.g1', 'guest-newer');
    mem.set('shk_guest_progress', '{"g1":{"compare":{"level":3}}}');
    vi.stubGlobal('fetch', vi.fn(async () => reply({ g1: { tables: { data: 'legacy-old', at: 5 }, progress: { data: '{"compare":{"level":1}}', at: 5 } } })));
    await sync.syncFamily(false, ['k1']);
    expect(mem.get('shk.tt.v2.g1')).toBe('guest-newer');
    expect(JSON.parse(mem.get('shk_guest_progress')!).g1.compare.level).toBe(3);
  });
});

describe('чужі діти не йдуть у документ акаунта', () => {
  it('у памʼяті лишились діти іншого акаунта: шлемо лише дітей того, хто увійшов', async () => {
    const { useProfileStore, run } = await load('acc-b');
    mem.set('shk.tt.v2.kid-a', 'progress-A');
    mem.set('shk.tt.v2.kid-b', 'progress-B');
    mem.set('shk_user_acc-b_profiles', JSON.stringify([{ id: 'kid-b', nickname: 'Б' }]));
    const a = { id: 'kid-a', nickname: 'А', parent_id: 'acc-a' } as never;
    useProfileStore.setState({ profiles: [a], activeProfile: a });
    let sent: Body | null = null;
    vi.stubGlobal('fetch', vi.fn(async (u: string, init: RequestInit) => {
      if (!String(u).startsWith(API)) throw new TypeError('offline');
      sent = JSON.parse(String(init.body)) as Body;
      return reply(sent.states);
    }));
    await run.runFamilySync();
    expect(Object.keys(sent!.states)).toEqual(['kid-b']);
    expect(useProfileStore.getState().activeProfile?.id).toBe('kid-b');
  });
});

describe('діти, яких немає в списку на пристрої', () => {
  it('видалену, поки йшов запит, відповідь не повертає: ні блоків, ні відбитків', async () => {
    vi.stubGlobal('localStorage', memoryStorage(mem));
    const { sync } = await load('acc-a');
    mem.set('shk_user_acc-a_profiles', '[{"id":"k1"},{"id":"k2"}]');
    mem.set('shk.tt.v2.k1', 'a');
    mem.set('shk.tt.v2.k2', 'b');
    const { eraseChild } = await import('./erase-child-core');
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      eraseChild(localStorage, 'k1');
      return reply((JSON.parse(String(init.body)) as Body).states);
    }));
    await sync.syncFamily(false, ['k1', 'k2']);
    expect([...mem].filter(([k, v]) => k.includes('k1') || v.includes('k1'))).toEqual([]);
    expect(JSON.parse(mem.get('shk.sync.meta.v1:acc-a')!)).toHaveProperty('k2');
  });

  it('нова з іншого пристрою: список перечитується, і її прогрес приходить у ту саму синхронізацію', async () => {
    vi.stubGlobal('localStorage', memoryStorage(mem));
    const { run, useProfileStore } = await load('acc-a');
    mem.set('shk_user_acc-a_profiles', '[{"id":"k1"}]');
    useProfileStore.setState({
      activeProfile: null,
      loadProfiles: async () => void mem.set('shk_user_acc-a_profiles', '[{"id":"k1"},{"id":"k2"}]'),
    });
    const fetches = vi.fn(async () => reply({ k2: { tables: { data: 'from-tablet', at: 5 } } }));
    vi.stubGlobal('fetch', fetches);
    await run.runFamilySync();
    expect(mem.get('shk.tt.v2.k2')).toBe('from-tablet');
    expect(fetches).toHaveBeenCalledTimes(2);
  });

  it('на сервері лишилась давно видалена: список перечитується один раз, а не щосинхронізації', async () => {
    vi.stubGlobal('localStorage', memoryStorage(mem));
    const { run, useProfileStore } = await load('acc-a');
    mem.set('shk_user_acc-a_profiles', '[{"id":"k1"}]');
    const loadProfiles = vi.fn(async () => undefined);
    useProfileStore.setState({ activeProfile: null, loadProfiles });
    vi.stubGlobal('fetch', vi.fn(async () => reply({ gone: { tables: { data: 'x', at: 5 } } })));
    await run.runFamilySync();
    await run.runFamilySync();
    expect(loadProfiles).toHaveBeenCalledTimes(1);
    expect(mem.get('shk.tt.v2.gone')).toBeUndefined();
  });
});
