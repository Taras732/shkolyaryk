import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './test-storage';

/**
 * Видалення доходить до кінця: сервери (база й воркер) — заглушки в памʼяті, спільні для двох пристроїв.
 * Пристрій — окреме сховище й окремі копії модулів; «закрити й відкрити застосунок» — нові модулі на тому ж сховищі.
 */
const ACC = 'acc-a';
const KID = '7d0c2f0e-1111-4a4a-8b8b-000000000001';
const SIS = '7d0c2f0e-1111-4a4a-8b8b-000000000002';
type Row = Record<string, unknown>;
type Answer = 'ok' | 'down' | 'error' | 'hang';

const srv = vi.hoisted(() => ({
  profiles: [] as Record<string, unknown>[],
  states: {} as Record<string, Record<string, { data: string; at: number }>>,
  deleted: [] as string[],
  account: true,
  workerAccount: true,
  db: 'ok' as 'ok' | 'down' | 'error' | 'hang',
  /** 'lost' — воркер стер акаунт, але відповідь не дійшла. */
  worker: 'ok' as 'ok' | 'down' | 'error' | 'hang' | 'lost',
  calls: [] as string[],
  onInsert: null as null | (() => Promise<void>),
  onSelect: null as null | (() => Promise<void>),
  onGetUser: null as null | (() => Promise<void>),
}));

vi.mock('@/utils/supabase', () => {
  const session = () => JSON.parse(localStorage.getItem('sb-auth') ?? 'null') as { user: { id: string } } | null;
  const never = new Promise<never>(() => undefined);
  const down = { message: 'Failed to fetch', code: '' };
  const fail = async () => (srv.db === 'hang' ? never : { data: null, error: srv.db === 'down' ? down : { message: 'boom', code: 'XX000' } });
  const query = (rows: () => Record<string, unknown>[]) => {
    const q = {
      select: () => q,
      order: async () => {
        const data = [...rows()];
        await srv.onSelect?.();
        return srv.db === 'ok' ? { data, error: null } : fail();
      },
      eq: (c: string, v: unknown) => query(() => rows().filter((r) => r[c] === v)),
      in: async () => ({ data: [], error: null }),
      limit: async () => ({ data: rows(), error: null }),
      insert: async (r: Record<string, unknown>) => {
        await srv.onInsert?.();
        if (srv.db !== 'ok') return fail();
        srv.profiles.push(r);
        return { error: null };
      },
      upsert: async () => (srv.db === 'ok' ? { error: null } : fail()),
    };
    return q;
  };
  return {
    supabase: {
      from: (name: string) => query(() => (name === 'profiles' ? srv.profiles : [])),
      rpc: async (name: string, args?: { child: string }) => {
        srv.calls.push(`db:${name}`);
        if (srv.db !== 'ok') return fail();
        if (name === 'delete_child') srv.profiles = srv.profiles.filter((p) => p.id !== args!.child);
        if (name === 'delete_user_account') { srv.account = false; srv.profiles = []; }
        return { error: null };
      },
      auth: {
        storageKey: 'sb-auth',
        getSession: async () => ({ data: { session: session() }, error: null }),
        getUser: async () => {
          const answer = srv.db !== 'ok' ? { error: down } : { error: srv.account ? null : { code: 'user_not_found', message: '' } };
          await srv.onGetUser?.();
          return answer;
        },
        signOut: async () => {
          if (srv.db !== 'ok') return { error: down };
          localStorage.removeItem('sb-auth');
          return { error: null };
        },
      },
    },
  };
});

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** Воркер за договором worker/homework: видалених не приймає, їхній список віддає. */
async function worker(url: string, init: RequestInit): Promise<Response> {
  const path = new URL(url).pathname;
  srv.calls.push(`worker:${path}`);
  if (srv.worker === 'hang') return new Promise(() => undefined);
  if (srv.worker === 'down') throw new TypeError('Failed to fetch');
  if (srv.worker === 'error') return reply({ error: 'busy' }, 503);
  const body = JSON.parse(String(init.body));
  if (path === '/child/delete') {
    if (!srv.deleted.includes(body.id)) srv.deleted.push(body.id);
    delete srv.states[body.id];
    return reply({ ok: true });
  }
  if (path === '/account/delete') {
    srv.workerAccount = false;
    srv.states = {};
    if (srv.worker === 'lost') throw new TypeError('Failed to fetch');
    return reply({ ok: true });
  }
  if (path === '/account/restore') {
    srv.workerAccount = true;
    return reply({ ok: true });
  }
  if (!srv.workerAccount) return reply({ error: 'deleted' }, 410);
  for (const [id, blocks] of Object.entries(body.states as typeof srv.states)) {
    if (!srv.deleted.includes(id)) srv.states[id] = { ...srv.states[id], ...blocks };
  }
  return reply({ profiles: [], states: srv.states, ...(srv.deleted.length ? { deleted: srv.deleted } : {}) });
}

const kid = (id: string): Row => ({ id, nickname: 'Тест', age_group: '7-8', avatar_id: 'rabbit', total_stars: 0, created_at: '' });
type Mem = Map<string, string>;

/** Пристрій, на якому акаунт уже ввійшов і діти вже грали. */
function device(ids = [KID, SIS]): Mem {
  const mem: Mem = new Map();
  const session = { access_token: 't', refresh_token: 'r', expires_at: Date.now() / 1000 + 3600, user: { id: ACC } };
  mem.set('sb-auth', JSON.stringify(session));
  mem.set(`shk_user_${ACC}_profiles`, JSON.stringify(ids.map(kid)));
  mem.set(`shk_user_${ACC}_active_profile_id`, ids[0]);
  mem.set(`shk_user_${ACC}_progress`, JSON.stringify(Object.fromEntries(ids.map((id) => [id, {}]))));
  mem.set(`shk.sync.meta.v1:${ACC}`, JSON.stringify(Object.fromEntries(ids.map((id) => [id, { tables: 'x' }]))));
  for (const id of ids) mem.set(`shk.tt.v2.${id}`, `{"of":"${id.slice(-1)}"}`);
  return mem;
}

/** Відкрити застосунок на пристрої (нові модулі, сховище те саме). */
async function open(mem: Mem, api: string | undefined = 'https://w.test') {
  vi.stubGlobal('localStorage', memoryStorage(mem));
  vi.stubEnv('VITE_HOMEWORK_API', api ?? '');
  vi.resetModules();
  const { useAuthStore } = await import('@/stores/useAuthStore');
  const { useProfileStore } = await import('@/stores/useProfileStore');
  const { runFamilySync } = await import('./family-sync-run');
  const { finishErasing } = await import('./erase-queue');
  const session = JSON.parse(mem.get('sb-auth') ?? 'null');
  useAuthStore.setState({ user: session?.user ?? null, session });
  useProfileStore.setState({ profiles: JSON.parse(mem.get(`shk_user_${ACC}_profiles`) ?? '[]') });
  return { auth: useAuthStore, kids: useProfileStore, runFamilySync, finishErasing };
}
const settle = () => new Promise((r) => setTimeout(r, 15));
const QUEUE = 'shk.erase.queue.v1';
/** Ключі, де є дитина, крім самої черги стирання. */
const traces = (mem: Mem, id = KID) => [...mem].filter(([k, v]) => k !== QUEUE && (k.includes(id) || v.includes(id))).map(([k]) => k);
const inDb = (id: string) => srv.profiles.some((p) => p.id === id);
const listed = (mem: Mem) => (JSON.parse(mem.get(`shk_user_${ACC}_profiles`) ?? '[]') as Row[]).map((p) => p.id);
const all = (a: Answer) => { srv.db = a; srv.worker = a; };

beforeEach(() => {
  Object.assign(srv, {
    profiles: [kid(KID), kid(SIS)], deleted: [], account: true, workerAccount: true, db: 'ok', worker: 'ok', calls: [], onInsert: null, onSelect: null,
    states: { [KID]: { tables: { data: 'k', at: 1 } }, [SIS]: { tables: { data: '{"of":"2"}', at: 1 } } },
  });
  vi.stubGlobal('fetch', vi.fn(worker));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks(); // заглушка бази переживає resetModules
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('видалити дитину', () => {
  it('усе працює: стерто на пристрої, у базі й у воркері, черга порожня, сестра ціла', async () => {
    const mem = device();
    const app = await open(mem);
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('done');
    expect(traces(mem)).toEqual([]);
    expect(mem.has(QUEUE)).toBe(false);
    expect([inDb(KID), inDb(SIS)]).toEqual([false, true]);
    expect(Object.keys(srv.states)).toEqual([SIS]);
    expect(mem.get(`shk.tt.v2.${SIS}`)).toBe('{"of":"2"}');
  });

  it('без мережі: з пристрою зникає одразу, у черзі лише id і акаунт; мережа повернулась — стерто скрізь', async () => {
    const mem = device();
    const app = await open(mem);
    all('down');
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('later');
    expect(traces(mem)).toEqual([]);
    expect(JSON.parse(mem.get(QUEUE)!)).toEqual([{ id: KID, account: ACC }]);
    all('ok');
    await app.runFamilySync(); // її кличуть вхід, подія online і синхронізація
    expect([inDb(KID), KID in srv.states, mem.has(QUEUE)]).toEqual([false, false, false]);
    expect(srv.deleted).toEqual([KID]);
  });

  it('доки намір у черзі, дитину не повертають ні база, ні документ сімʼї, і в базу її не створюють', async () => {
    const mem = device();
    const app = await open(mem);
    srv.db = 'error';
    srv.worker = 'error';
    await app.kids.getState().deleteProfile(KID, ACC);
    // база й синхронізація вже відповідають, а саме стирання ще ні
    srv.db = 'ok';
    const supabase = (await import('@/utils/supabase')).supabase;
    vi.spyOn(supabase, 'rpc').mockResolvedValue({ error: { code: 'PGRST202', message: 'немає функції' } } as never);
    vi.stubGlobal('fetch', vi.fn(async (u: string, i: RequestInit) => (String(u).endsWith('/child/delete') ? reply({}, 404) : worker(u, i))));
    srv.worker = 'ok';
    mem.set(`shk_sync_queue_${ACC}`, JSON.stringify([{ id: 'c', type: 'create_profile', profileId: KID, payload: {} }]));
    srv.onInsert = async () => { throw new Error('дитину створюють знову'); };
    const before = srv.profiles.length;
    await app.kids.getState().loadProfiles(ACC);
    await app.runFamilySync();
    await settle();
    expect(inDb(KID)).toBe(true); // приклад справді має що повертати
    expect(srv.states[KID]).toBeDefined();
    expect(app.kids.getState().profiles.map((p) => p.id)).toEqual([SIS]);
    expect(listed(mem)).toEqual([SIS]);
    expect(traces(mem)).toEqual([]);
    expect(srv.profiles).toHaveLength(before);
    expect(JSON.parse(mem.get(QUEUE)!)).toHaveLength(1);
  });

  it.each([['база', 'db'], ['воркер', 'worker']] as const)('%s не відповідає: друге стерто, намір лишається до успіху', async (_n, which) => {
    const mem = device();
    const app = await open(mem);
    srv[which] = 'error';
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('later');
    expect([inDb(KID), KID in srv.states]).toEqual(which === 'db' ? [true, false] : [false, true]);
    await app.finishErasing();
    expect(mem.has(QUEUE)).toBe(true);
    srv[which] = 'ok';
    await app.finishErasing();
    expect([inDb(KID), KID in srv.states, mem.has(QUEUE)]).toEqual([false, false, false]);
  });

  it('застосунок закрили одразу після запису наміру: наступний запуск доробляє все', async () => {
    const mem = device();
    mem.set(QUEUE, JSON.stringify([{ id: KID, account: ACC }]));
    const app = await open(mem);
    await app.kids.getState().loadProfiles(ACC);
    await settle();
    expect(traces(mem)).toEqual([]);
    expect(app.kids.getState().activeProfile?.id).toBe(SIS);
    expect([inDb(KID), KID in srv.states, mem.has(QUEUE)]).toEqual([false, false, false]);
  });

  it('закрили, поки база не відповіла: після нового запуску стерто скрізь', async () => {
    const mem = device();
    const first = await open(mem);
    srv.db = 'hang';
    void first.kids.getState().deleteProfile(KID, ACC);
    await settle();
    expect(mem.has(QUEUE)).toBe(true);
    srv.db = 'ok';
    const second = await open(mem);
    await second.runFamilySync();
    expect([inDb(KID), KID in srv.states, mem.has(QUEUE)]).toEqual([false, false, false]);
  });

  it('сервер завис: чекаємо пів хвилини й відпускаємо вікно, намір лишається', async () => {
    const mem = device();
    const app = await open(mem);
    all('hang');
    vi.useFakeTimers();
    const r = app.kids.getState().deleteProfile(KID, ACC);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(await r).toBe('later');
    expect(mem.has(QUEUE)).toBe(true);
  });

  it('створення дитини ще летить у базу: стирання чекає на нього, дитина не лишається', async () => {
    const mem = device();
    const app = await open(mem);
    srv.profiles = [kid(SIS)];
    mem.set(`shk_sync_queue_${ACC}`, JSON.stringify([{ id: 'c', type: 'create_profile', profileId: KID, payload: {} }]));
    let arrive = () => {};
    srv.onInsert = () => new Promise<void>((r) => { arrive = r; });
    void app.kids.getState().syncPendingData(ACC);
    await settle();
    const deleting = app.kids.getState().deleteProfile(KID, ACC);
    await settle();
    arrive();
    expect(await deleting).toBe('done');
    expect(inDb(KID)).toBe(false);
  });

  it('черга відправки вже йде, дитина в ній наступна, а її стирають: у базу її не створюють зовсім', async () => {
    const mem = device();
    const app = await open(mem);
    srv.profiles = [];
    const create = (id: string) => ({ id: `c-${id}`, type: 'create_profile', profileId: id, payload: {} });
    mem.set(`shk_sync_queue_${ACC}`, JSON.stringify([create(SIS), create(KID)]));
    let arrive = () => {};
    const inserts = vi.fn(() => new Promise<void>((r) => { arrive = r; }));
    srv.onInsert = inserts;
    void app.kids.getState().syncPendingData(ACC);
    await settle();
    const deleting = app.kids.getState().deleteProfile(KID, ACC);
    await settle();
    arrive();
    await settle();
    expect(inserts).toHaveBeenCalledTimes(1);
    expect(await deleting).toBe('done');
    expect(srv.profiles.map((p) => p.id)).toEqual([SIS]);
  });

  it('старий документ сімʼї зі списком дітей: ту, яку стирають, у список не дописує', async () => {
    const mem: Mem = new Map([['shk_guest_profiles', '[]'], [QUEUE, JSON.stringify([{ id: KID, account: '' }])]]);
    await open(mem);
    const { applyDoc } = await import('./family-sync');
    applyDoc({ profiles: [kid(KID), kid(SIS)] as never, states: { [KID]: { tables: { data: 'k', at: 1 } } } }, true);
    expect(traces(mem)).toEqual([]);
    expect(mem.get('shk_guest_profiles')).toContain(SIS);
  });

  it('список дітей вже їхав з бази, коли дитину стерли: стара відповідь її не повертає', async () => {
    const mem = device();
    const app = await open(mem);
    let arrive = () => {};
    srv.onSelect = () => new Promise<void>((r) => { arrive = r; });
    const loading = app.kids.getState().loadProfiles(ACC);
    await settle();
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('done');
    arrive();
    await loading;
    expect(traces(mem)).toEqual([]);
    expect(app.kids.getState().profiles.map((p) => p.id)).toEqual([SIS]);
  });

  it('увійшов інший акаунт: чужий намір чекає свого входу і до серверів не йде', async () => {
    const mem = device();
    mem.set(QUEUE, JSON.stringify([{ id: KID, account: 'acc-b' }]));
    const app = await open(mem);
    await app.finishErasing();
    expect(srv.calls).toEqual([]);
    expect(mem.has(QUEUE)).toBe(true);
  });

  it('двох дітей видаляють разом: у воркер вони йдуть по черзі', async () => {
    const mem = device();
    const app = await open(mem);
    const { deleteProfile } = app.kids.getState();
    expect(await Promise.all([deleteProfile(KID, ACC), deleteProfile(SIS, ACC)])).toEqual(['done', 'done']);
    expect(srv.calls.filter((c) => c.endsWith('delete') || c.endsWith('child'))).toEqual(['db:delete_child', 'worker:/child/delete', 'db:delete_child', 'worker:/child/delete']);
    expect(srv.profiles).toEqual([]);
  });

  it('збірка без адреси воркера: вистачає бази', async () => {
    const mem = device();
    const app = await open(mem, '');
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('done');
    expect(srv.calls).toEqual(['db:delete_child']);
  });

  it('пристрій не дав стерти один ключ: намір лишається, наступного разу стирає', async () => {
    const mem = device();
    const app = await open(mem);
    const st = memoryStorage(mem);
    const stuck = { ...st, get length() { return mem.size; }, removeItem: (k: string) => { if (k === `shk.tt.v2.${KID}`) throw new Error('ні'); mem.delete(k); } };
    vi.stubGlobal('localStorage', stuck);
    expect(await app.kids.getState().deleteProfile(KID, ACC)).toBe('stuck');
    vi.stubGlobal('localStorage', memoryStorage(mem));
    await app.finishErasing();
    expect(traces(mem)).toEqual([]);
    expect(mem.has(QUEUE)).toBe(false);
  });
});

describe('інший пристрій сімʼї', () => {
  it('дізнається про видалення від синхронізації і стирає дитину в себе', async () => {
    const phone = device();
    const tablet = device();
    await (await open(phone)).kids.getState().deleteProfile(KID, ACC);
    const app = await open(tablet);
    tablet.set(`shk.log.v1.${KID}`, '[{"at":1,"gameId":"compare"}]'); // пограла, поки телефон її видаляв
    await app.runFamilySync();
    await settle();
    expect(traces(tablet)).toEqual([]);
    expect(app.kids.getState().profiles.map((p) => p.id)).toEqual([SIS]);
    expect(Object.keys(srv.states)).toEqual([SIS]);
    expect(tablet.has(QUEUE)).toBe(false);
    expect(tablet.get(`shk.tt.v2.${SIS}`)).toBeDefined();
  });

  it('видалили останню дитину, а список дітей оновився раніше за синхронізацію: сліди однаково стерто', async () => {
    const tablet = device([KID]);
    srv.profiles = [];
    srv.deleted = [KID];
    srv.states = {};
    const app = await open(tablet);
    await app.kids.getState().loadProfiles(ACC);
    expect(listed(tablet)).toEqual([]);
    expect(traces(tablet).length).toBeGreaterThan(0);
    await app.runFamilySync();
    expect(traces(tablet)).toEqual([]);
    const asked = srv.calls.length;
    await app.runFamilySync(); // слідів більше немає: порожній акаунт воркер не турбує
    expect(srv.calls.length).toBe(asked);
  });

  it('планшет дописав дитину в базу вже після видалення з телефона: він її звідти й прибирає', async () => {
    const tablet = device();
    srv.deleted = [KID];
    srv.profiles = [kid(SIS)];
    tablet.set(`shk_sync_queue_${ACC}`, JSON.stringify([{ id: 'c', type: 'create_profile', profileId: KID, payload: {} }]));
    const app = await open(tablet);
    await app.kids.getState().loadProfiles(ACC);
    expect(inDb(KID)).toBe(true);
    await app.runFamilySync();
    await settle();
    expect(inDb(KID)).toBe(false);
    expect(traces(tablet)).toEqual([]);
  });
});

describe('видалити акаунт', () => {
  const ERR = 'Не вдалося видалити все. Перевірте інтернет і спробуйте ще раз';
  const leftovers = (mem: Mem) => [...mem].filter(([k, v]) => [ACC, KID, SIS].some((x) => k.includes(x) || v.includes(x))).map(([k]) => k);

  it('воркер → база → пристрій; чужий акаунт і стара гостьова дитина на пристрої цілі', async () => {
    const mem = device();
    mem.set('shk_user_acc-b_profiles', JSON.stringify([kid('b1')]));
    mem.set('shk.tt.v2.b1', 'b');
    mem.set('shk_guest_profiles', JSON.stringify([kid('g1')]));
    mem.set('shk.tt.v2.g1', 'g');
    mem.set('shk.analytics.queue.v1', JSON.stringify([{ id: '1', uid: ACC, props: {} }, { id: '2', uid: 'acc-b', props: {} }]));
    const app = await open(mem);
    expect(await app.auth.getState().deleteAccount()).toBe(true);
    expect(srv.calls).toEqual(['worker:/account/delete', 'db:delete_user_account']);
    expect(leftovers(mem)).toEqual([]);
    expect([mem.get('shk.tt.v2.b1'), mem.get('shk.tt.v2.g1')]).toEqual(['b', 'g']);
    expect(JSON.parse(mem.get('shk.analytics.queue.v1')!)).toHaveLength(1);
    expect([app.auth.getState().user, app.auth.getState().error, app.kids.getState().profiles]).toEqual([null, null, []]);
    // гра ще відкрита: записати дитину назад не можна
    await app.kids.getState().updateProgress(KID, 'compare', 1, 3, {}, ACC);
    expect(leftovers(mem)).toEqual([]);
  });

  it.each(['down', 'error'] as const)('воркер не відповів (%s): базу не чіпаємо, акаунт і діти на місці, батьки бачать чому', async (how) => {
    const mem = device();
    const app = await open(mem);
    const before = [...mem];
    srv.worker = how;
    expect(await app.auth.getState().deleteAccount()).toBe(false);
    expect(srv.calls).toEqual(['worker:/account/delete', 'worker:/account/restore']);
    // лишається тільки намір зняти блок, якщо воркер усе ж устиг його поставити
    expect([...mem].filter(([k]) => k !== QUEUE)).toEqual(before);
    srv.worker = 'ok';
    await app.finishErasing();
    expect(mem.has(QUEUE)).toBe(false);
    expect(listed(mem)).toEqual([KID, SIS]);
    expect(app.auth.getState()).toMatchObject({ error: ERR, loading: false, user: { id: ACC } });
  });

  it('база відмовила: діти на пристрої лишаються, повтор доводить до кінця', async () => {
    const mem = device();
    const app = await open(mem);
    srv.db = 'error';
    expect(await app.auth.getState().deleteAccount()).toBe(false);
    expect(app.auth.getState().error).toBe(ERR);
    expect(listed(mem)).toEqual([KID, SIS]);
    expect(mem.has(QUEUE)).toBe(false);
    srv.db = 'ok';
    expect(await app.auth.getState().deleteAccount()).toBe(true);
    expect(leftovers(mem)).toEqual([]);
  });

  it('воркер стер і заблокував акаунт, а його відповідь загубилась: блок знято одразу', async () => {
    const mem = device();
    const app = await open(mem);
    srv.worker = 'lost';
    expect(await app.auth.getState().deleteAccount()).toBe(false);
    expect(srv.calls).toEqual(['worker:/account/delete', 'worker:/account/restore']);
    expect(srv.workerAccount).toBe(true);
    expect(mem.has(QUEUE)).toBe(false);
  });

  it('воркер стер, звʼязок з базою обірвався: наступний запуск бачить живий акаунт і знімає блок', async () => {
    const mem = device();
    const first = await open(mem);
    srv.db = 'down';
    expect(await first.auth.getState().deleteAccount()).toBe(false);
    expect(srv.workerAccount).toBe(false);
    srv.db = 'ok';
    srv.worker = 'down';
    const second = await open(mem);
    await second.finishErasing();
    expect(mem.has(QUEUE), 'блок ще не знято — намір лишається').toBe(true);
    srv.worker = 'ok';
    await second.finishErasing();
    expect(srv.workerAccount).toBe(true);
    expect(mem.has(QUEUE)).toBe(false);
    expect(listed(mem)).toEqual([KID, SIS]);
  });

  it('«Видалити» натиснули, поки стара спроба ще питала, чи акаунт живий: блок не знято', async () => {
    const mem = device();
    const first = await open(mem);
    srv.db = 'down';
    await first.auth.getState().deleteAccount();
    srv.db = 'ok';
    const app = await open(mem);
    let go = () => {};
    srv.onGetUser = () => new Promise<void>((r) => { go = r; });
    const old = app.finishErasing();
    await settle();
    srv.onGetUser = null;
    srv.calls.length = 0;
    const del = app.auth.getState().deleteAccount();
    go();
    expect(await del).toBe(true);
    await old;
    expect(srv.calls).not.toContain('worker:/account/restore');
    expect(srv.workerAccount).toBe(false);
  });

  it('збірка без адреси воркера: одразу база', async () => {
    const mem = device();
    const app = await open(mem, '');
    expect(await app.auth.getState().deleteAccount()).toBe(true);
    expect(srv.calls).toEqual(['db:delete_user_account']);
  });

  it('база стерла акаунт, а застосунок закрили до відповіді: наступний запуск прибирає пристрій', async () => {
    const mem = device();
    const first = await open(mem);
    srv.db = 'hang';
    void first.auth.getState().deleteAccount();
    await settle();
    expect(listed(mem)).toHaveLength(2);
    srv.db = 'ok';
    srv.account = false;
    const second = await open(mem);
    await second.runFamilySync();
    expect(leftovers(mem)).toEqual([]);
    expect(second.auth.getState().user).toBeNull();
  });

  it('закрили до відповіді, а база нічого не стерла: самі акаунт не видаляємо, діти лишаються', async () => {
    const mem = device();
    mem.set(QUEUE, JSON.stringify([{ id: '', account: ACC }]));
    const app = await open(mem);
    await app.finishErasing();
    expect(srv.calls).toEqual([]);
    expect(listed(mem)).toEqual([KID, SIS]);
    expect(mem.has(QUEUE)).toBe(false);
  });

  it('видалення акаунта не вдалось, а входу на пристрої вже немає: нічого не стираємо', async () => {
    const mem = device();
    mem.set(QUEUE, JSON.stringify([{ id: '', account: ACC }]));
    mem.delete('sb-auth');
    const app = await open(mem);
    await app.finishErasing();
    expect(listed(mem)).toEqual([KID, SIS]);
    expect(mem.get(`shk.tt.v2.${KID}`)).toBeDefined();
    expect(mem.has(QUEUE)).toBe(true);
  });

  it('база відмовила: воркер знову приймає акаунт, а пристрій повертає на сервер стертий прогрес', async () => {
    const mem = device();
    const app = await open(mem);
    await app.runFamilySync();
    const before = srv.states[KID];
    expect(before.tables).toBeDefined();
    srv.db = 'error';
    expect(await app.auth.getState().deleteAccount()).toBe(false);
    expect(srv.states).toEqual({});
    expect(srv.workerAccount).toBe(true);
    srv.db = 'ok';
    await app.runFamilySync();
    await app.runFamilySync();
    expect(srv.states[KID].tables).toEqual(before.tables);
  });

  it('гра після того, як сервер загубив блок, іде з новим часом, а не з колишнім', async () => {
    const mem = device();
    const app = await open(mem);
    await app.runFamilySync();
    const old = srv.states[KID].tables.at;
    srv.states = {};
    await app.runFamilySync();
    const before = Date.now();
    mem.set(`shk.tt.v2.${KID}`, '{"of":"нова гра"}');
    await app.runFamilySync();
    expect(srv.states[KID].tables.data).toBe('{"of":"нова гра"}');
    expect(srv.states[KID].tables.at).toBeGreaterThanOrEqual(before);
    expect(before).toBeGreaterThanOrEqual(old);
  });

  it('вихід без мережі не вдався: вхід з поштою однаково прибрано з пристрою', async () => {
    const mem = device();
    const app = await open(mem);
    const { supabase } = await import('@/utils/supabase');
    vi.spyOn(supabase.auth, 'signOut').mockResolvedValue({ error: { message: 'Failed to fetch' } } as never);
    expect(await app.auth.getState().deleteAccount()).toBe(true);
    expect(mem.has('sb-auth')).toBe(false);
  });

  it('другий пристрій: воркер каже «акаунт видалено» — перевіряє це й прибирає все в себе', async () => {
    const tablet = device();
    srv.account = false;
    srv.workerAccount = false;
    srv.profiles = [];
    const app = await open(tablet);
    await app.runFamilySync();
    await settle();
    expect(leftovers(tablet)).toEqual([]);
    expect(app.auth.getState().user).toBeNull();
  });

  it('другий пристрій: воркер стерто, а акаунт живий (база тоді відмовила) — нічого не зникає', async () => {
    const tablet = device();
    srv.workerAccount = false;
    const app = await open(tablet);
    await app.runFamilySync();
    await settle();
    expect(listed(tablet)).toEqual([KID, SIS]);
    expect(tablet.get(`shk.tt.v2.${KID}`)).toBeDefined();
    expect(tablet.has(QUEUE)).toBe(false);
    // видалення почав не він: блок не знімає, бо акаунт можуть видаляти саме зараз
    expect(srv.calls).not.toContain('worker:/account/restore');
  });
});
