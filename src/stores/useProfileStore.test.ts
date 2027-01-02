import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '@/school/test-storage';

/** Прогрес під акаунтом: черга, збої мережі, прострочений вхід. База — заглушка в памʼяті. */
type Row = Record<string, any>;
const db = { profiles: [] as Row[], progress: [] as Row[] };
let session: unknown = { access_token: 't' };
let onUpsert: (() => void | Promise<void>) | null = null;
let failProgress = false;

function table(name: 'profiles' | 'progress') {
  const visible = () => (session ? db[name] : []); // без токена RLS віддає порожньо, без помилки
  const q = (rows: () => Row[]): any => ({
    select: () => q(rows),
    order: async () => ({ data: rows(), error: null }),
    limit: async () => ({ data: rows(), error: null }),
    in: async (c: string, v: string[]) => ({ data: rows().filter((r) => v.includes(r[c])), error: null }),
    eq: (c: string, v: string) => q(() => rows().filter((r) => r[c] === v)),
    single: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok),
  });
  return {
    ...q(visible),
    insert: async (r: Row) => { db[name].push({ total_stars: 0, ...r }); return { error: null }; },
    upsert: async (r: Row) => {
      await onUpsert?.();
      if (failProgress) return { error: { message: 'boom' } };
      const i = db[name].findIndex((x) => x.profile_id === r.profile_id && x.game_id === r.game_id);
      if (i === -1) db[name].push(r); else db[name][i] = r;
      return { error: null };
    },
    update: (patch: Row) => ({ eq: async (c: string, v: string) => { db[name].filter((r) => r[c] === v).forEach((r) => Object.assign(r, patch)); return { error: null }; } }),
  };
}
vi.mock('@/utils/supabase', () => ({
  supabase: { from: (n: 'profiles' | 'progress') => table(n), rpc: async (_n: string, { child }: { child: string }) => {
    db.profiles = db.profiles.filter((r) => r.id !== child);
    return { error: null };
  }, auth: { getSession: async () => ({ data: { session }, error: null }) } },
}));

const mem = new Map<string, string>();
const kid = { id: 'k1', nickname: 'Тест', age_group: '7-8', avatar_id: 'rabbit', total_stars: 0, created_at: '' };
const queue = () => JSON.parse(mem.get('shk_sync_queue_u1') ?? '[]') as Row[];

async function load() {
  vi.resetModules();
  const { useProfileStore } = await import('./useProfileStore');
  useProfileStore.setState({ profiles: [kid as never], activeProfile: kid as never, progress: {} });
  return useProfileStore;
}
const settle = () => new Promise((r) => setTimeout(r, 20));

beforeEach(() => {
  mem.clear();
  db.profiles = [{ ...kid, parent_id: 'u1' }];
  db.progress = [];
  session = { access_token: 't', user: { id: 'u1' } };
  onUpsert = null;
  failProgress = false;
  vi.stubGlobal('localStorage', memoryStorage(mem));
  mem.set('shk_user_u1_profiles', JSON.stringify([kid]));
});

describe('прогрес під акаунтом не губиться', () => {
  it('друга гра закінчилась, поки відправлялась перша: обидві в базі', async () => {
    const store = await load();
    let release = () => {};
    const slow = new Promise<void>((r) => { release = r; });
    onUpsert = () => { onUpsert = null; return slow; }; // лише перша відправка повільна
    await store.getState().updateProgress('k1', 'compare', 1, 3, {}, 'u1');
    await settle();
    onUpsert = () => { throw new Error('offline'); }; // друга одразу не дійшла
    await store.getState().updateProgress('k1', 'counting', 1, 2, {}, 'u1');
    await settle();
    onUpsert = null;
    release();
    await settle();
    await store.getState().syncPendingData('u1');
    expect(db.progress.map((r) => r.game_id).sort()).toEqual(['compare', 'counting']);
    expect(queue()).toEqual([]);
  });

  it('база не прийняла результат: він лишається на екрані й у черзі після перезавантаження профілів', async () => {
    const store = await load();
    failProgress = true;
    await store.getState().updateProgress('k1', 'compare', 2, 3, {}, 'u1');
    await settle();
    await store.getState().loadProfiles('u1');
    expect(store.getState().progress.k1?.compare?.stars).toBe(3);
    expect(queue()).toHaveLength(1);
  });

  it('вхід прострочений, база віддає порожньо: діти на пристрої не зникають', async () => {
    const store = await load();
    session = null;
    await store.getState().loadProfiles('u1');
    expect(store.getState().profiles.map((p) => p.id)).toEqual(['k1']);
    expect(JSON.parse(mem.get('shk_user_u1_profiles')!)).toHaveLength(1);
  });

  it('загальні зірки дитини — сума за всіма іграми, а не зірки останньої гри', async () => {
    const store = await load();
    await store.getState().updateProgress('k1', 'compare', 1, 3, {}, 'u1');
    await settle();
    await store.getState().updateProgress('k1', 'counting', 1, 2, {}, 'u1');
    await settle();
    expect(store.getState().activeProfile?.total_stars).toBe(5);
    await store.getState().loadProfiles('u1');
    expect(store.getState().activeProfile?.total_stars).toBe(5);
  });

  it('пройшла легший рівень після складнішого: відкритий рівень у базі не падає', async () => {
    const store = await load();
    await store.getState().updateProgress('k1', 'pz-lights', 3, 3, {}, 'u1');
    await settle();
    await store.getState().updateProgress('k1', 'pz-lights', 2, 3, {}, 'u1');
    await settle();
    expect(db.progress.map((r) => r.level)).toEqual([3]);
    await store.getState().loadProfiles('u1');
    expect(store.getState().progress.k1?.['pz-lights']?.level).toBe(3);
  });

  it('клас, який змінили батьки, не скидається після перезавантаження профілів', async () => {
    const store = await load();
    store.getState().setProfileClass('k1', 'grade3', 'u1');
    await settle();
    await store.getState().loadProfiles('u1');
    expect(store.getState().activeProfile?.class_level).toBe('grade3');
  });
});

describe('видалення дитини', () => {
  const sis = { ...kid, id: 'k10' };
  const traces = () => [...mem].filter(([k, v]) => /\bk1\b/.test(k.replace(/_/g, ' ')) || /\bk1\b/.test(v));

  async function twoKids() {
    const store = await load();
    db.profiles.push({ ...sis, parent_id: 'u1' });
    store.setState({ profiles: [kid, sis] as never });
    mem.set('shk_user_u1_profiles', JSON.stringify([kid, sis]));
    mem.set('shk_user_u1_active_profile_id', 'k1');
    for (const id of ['k1', 'k10']) {
      await store.getState().updateProgress(id, 'compare', 1, 3, {}, 'u1');
      mem.set(`shk.sparks.v1.${id}`, '{}');
    }
    await settle();
    return store;
  }

  it('на пристрої про неї нічого не лишається, сестра стає активною і ціла', async () => {
    const store = await twoKids();
    expect(traces().length).toBeGreaterThan(3);
    await store.getState().deleteProfile('k1', 'u1');
    expect(traces()).toEqual([]);
    expect(store.getState().activeProfile?.id).toBe('k10');
    expect(Object.keys(store.getState().progress)).toEqual(['k10']);
    expect(mem.get('shk_user_u1_active_profile_id')).toBe('k10');
    expect(mem.get('shk.sparks.v1.k10')).toBe('{}');
    expect(db.profiles.map((p) => p.id)).toEqual(['k10']);
  });

  it('гість: остання дитина видалена, список порожній, активної немає', async () => {
    const store = await load();
    mem.clear();
    mem.set('shk_guest_profiles', JSON.stringify([kid]));
    mem.set('shk_guest_active_profile_id', 'k1');
    await store.getState().deleteProfile('k1');
    expect([...mem]).toEqual([['shk_guest_profiles', '[]']]);
    expect(store.getState().activeProfile).toBeNull();
  });

  it('база не відповіла: «later» під акаунтом', async () => {
    const store = await twoKids();
    session = null;
    expect(await store.getState().deleteProfile('k1', 'u1')).toBe('later');
    expect(traces().map(([k]) => k)).toEqual(['shk.erase.queue.v1']);
  });

  it('гра закінчилась після видалення: результат не записується ні в список, ні в чергу', async () => {
    const store = await twoKids();
    await store.getState().deleteProfile('k1', 'u1');
    await store.getState().updateProgress('k1', 'counting', 1, 3, {}, 'u1');
    await settle();
    expect(traces()).toEqual([]);
    expect(store.getState().progress.k1).toBeUndefined();
  });

  it('видалили в іншій вкладці, а тут вона ще в памʼяті: гра сестри не повертає її на пристрій', async () => {
    const store = await twoKids();
    const { eraseChild } = await import('@/school/erase-child-core');
    eraseChild(localStorage, 'k1'); // інша вкладка: сховище спільне, стор — ні
    expect(store.getState().profiles).toHaveLength(2);
    await store.getState().updateProgress('k10', 'counting', 1, 2, {}, 'u1');
    await settle();
    expect(traces()).toEqual([]);
    store.getState().setProfileClass('k10', 'grade3', 'u1');
    await store.getState().createProfile('Тест 3', '7-8', 'rabbit', 'u1');
    await settle();
    expect(traces()).toEqual([]);
    expect(JSON.parse(mem.get('shk_user_u1_profiles')!)).toHaveLength(2);
    expect(JSON.parse(mem.get('shk_user_u1_progress')!).k10.counting.stars).toBe(2);
  });
});

it('перша дитина: коли її вибрано, черга вже знає, що профілю в базі ще немає', async () => {
  const store = await load();
  const { unsentProfileIds } = await import('./useProfileStore');
  store.setState({ profiles: [], activeProfile: null });
  const seen: boolean[] = [];
  const stop = store.subscribe((s) => { if (s.activeProfile && !seen.length) seen.push(unsentProfileIds('u1').includes(s.activeProfile.id)); });
  await store.getState().createProfile('Тест', '7-8', 'rabbit', 'u1', 'grade1');
  stop();
  expect(seen).toEqual([true]);
  await settle();
  expect(unsentProfileIds('u1')).toEqual([]); // дійшла до бази — більше нікого не чекаємо
  expect(db.profiles).toHaveLength(2);
});
