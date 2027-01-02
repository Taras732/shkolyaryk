import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { sweep } from './erase';
import { kyivNow } from './report';
import { event, jwt, mkEnv, req, syncBody } from './test-env';

const A = await jwt('acc-a');
const B = await jwt('acc-b');
const today = kyivNow(new Date()).day;
const night = new Date('2026-12-07T02:00:00Z'); // 04:00 за Києвом

interface Doc {
  profiles: { id: string }[];
  states: Record<string, unknown>;
  deleted?: string[];
}
const syncAs = async (env: any, token: string, body: unknown = { states: {} }) => (await (await req(env, '/sync', token, 'POST', body)).json()) as Doc;
const removeChild = (env: any, token: string | null, id: string) => req(env, '/child/delete', token, 'POST', { id });
const dump = (env: any, part: string) => [...(env.REPORTS.m as Map<string, string>)].filter(([k]) => k.includes(part)).sort();
/** Де у сховищі ще згадано дитину, крім позначок «видалено» (у них лише номер). */
const traces = (env: any, id: string, name: string) =>
  [...(env.REPORTS.m as Map<string, string>)]
    .filter(([k, v]) => {
      if (k.startsWith('deleted:') || k.startsWith('gone:')) return v.includes(name);
      const rest = k.startsWith('sync:') ? JSON.stringify({ ...JSON.parse(v), deleted: undefined }) : v;
      return k.endsWith(`:${id}`) || rest.includes(`"${id}"`) || rest.includes(name);
    })
    .map(([k]) => k);

/** Родина А з двома дітьми й родина Б, у якої дитина з тим самим id. */
async function families(extra: Record<string, unknown> = {}) {
  const env = mkEnv(extra);
  for (const [token, id, name] of [[A, 'kid1', 'Перша'], [A, 'kid10', 'Друга'], [B, 'kid1', 'Чужа']] as const) {
    await req(env, '/sync', token, 'POST', { profiles: [{ id, name }], states: syncBody(id, name).states });
    await req(env, '/event', token, 'POST', event(id, name));
    await req(env, '/event', token, 'POST', { ...event(id, name), day: '2026-12-01' });
  }
  return env;
}

afterEach(() => vi.useRealTimers());

describe('/child/delete', () => {
  it('стирає дитину звідусіль; сестра і чужа родина цілі', async () => {
    const env = await families();
    expect(traces(env, 'kid1', 'Перша').sort()).toEqual(['day:acc-a:2026-12-01:kid1', `day:acc-a:${today}:kid1`, 'day:acc-b:2026-12-01:kid1', `day:acc-b:${today}:kid1`, 'kids:acc-a', 'kids:acc-b', 'sync:v1:acc-a', 'sync:v1:acc-b']);
    const other = dump(env, 'acc-b');
    const sisterDays = dump(env, ':kid10');

    const r = await removeChild(env, A, 'kid1');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });

    expect(traces(env, 'kid1', 'Перша').filter((k) => !k.includes('acc-b'))).toEqual([]);
    expect(dump(env, 'acc-b')).toEqual(other);
    expect(dump(env, ':kid10')).toEqual(sisterDays);
    const doc = await syncAs(env, A);
    expect(doc.profiles.map((p) => p.id)).toEqual(['kid10']);
    expect(Object.keys(doc.states)).toEqual(['kid10']);
    expect(doc.deleted).toEqual(['kid1']);
    const report = ((await (await req(env, '/report', A, 'GET')).json()) as { text: string }).text;
    expect(report).toContain('Друга');
    expect(report).not.toContain('Перша');
  });

  it('id з двокрапкою не зачіпає іншу дитину', async () => {
    const env = mkEnv();
    await req(env, '/event', A, 'POST', event('x:kid1', 'Інша'));
    await req(env, '/event', A, 'POST', event('kid1', 'Перша'));
    await removeChild(env, A, 'kid1');
    expect(dump(env, 'day:').map(([k]) => k)).toEqual([`day:acc-a:${today}:x:kid1`]);
  });

  it('чужий акаунт не може стерти дитину: стирає лише у себе', async () => {
    const env = await families();
    const before = dump(env, 'acc-a');
    expect((await removeChild(env, B, 'kid10')).status).toBe(200);
    expect(dump(env, 'acc-a')).toEqual(before);
    expect((await syncAs(env, A)).deleted).toBeUndefined();
  });

  it('без токена 401, з поганим тілом 400, не POST — 404; нічого не стерто', async () => {
    const env = await families();
    const before = dump(env, '');
    for (const p of ['/child/delete', '/account/delete']) {
      expect((await req(env, p, null, 'POST', { id: 'kid1' })).status, p).toBe(401);
      expect((await req(env, p, 'a.b.c', 'POST', { id: 'kid1' })).status, p).toBe(401);
      expect((await req(env, p, A, 'GET')).status, p).toBe(404);
    }
    for (const body of [{}, { id: '' }, { id: 1 }, { id: 'x'.repeat(65) }]) expect((await req(env, '/child/delete', A, 'POST', body)).status).toBe(400);
    expect(dump(env, '')).toEqual(before);
  });

  it('повтор і невідома дитина — не помилка, сховище не міняється', async () => {
    const env = await families();
    await removeChild(env, A, 'kid1');
    const once = dump(env, '');
    expect((await removeChild(env, A, 'kid1')).status).toBe(200);
    expect(dump(env, '')).toEqual(once);
    expect((await removeChild(env, A, 'nobody')).status).toBe(200);
    expect((await syncAs(env, A)).profiles.map((p) => p.id)).toEqual(['kid10']);
  });

  it('пізня синхронізація з іншого пристрою дитину не повертає, а прогрес сестри приймає', async () => {
    const env = await families();
    await removeChild(env, A, 'kid1');
    const late = { profiles: [{ id: 'kid1', name: 'Перша' }], states: { kid1: { tables: { data: 'Перша', at: Date.now() + 1e9 } }, kid10: { tables: { data: 'новіше', at: 5 } } } };
    const doc = await syncAs(env, A, late);
    expect(doc.profiles.map((p) => p.id)).toEqual(['kid10']);
    expect(doc.states).toEqual({ kid10: { tables: { data: 'новіше', at: 5 } } });
    expect(doc.deleted).toEqual(['kid1']); // за цим списком інший пристрій стирає дитину в себе
    expect(traces(env, 'kid1', 'Перша').filter((k) => k.includes('acc-a'))).toEqual([]);
  });

  it('пізня синхронізація дитини, про яку воркер ще не чув', async () => {
    const env = mkEnv();
    await removeChild(env, A, 'kid1');
    expect(await syncAs(env, A, syncBody('kid1', 'x'))).toEqual({ profiles: [], states: {}, deleted: ['kid1'] });
  });

  it('пізня подія про видалену дитину: відповідь звичайна, нічого не збережено', async () => {
    const env = await families();
    await removeChild(env, A, 'kid1');
    const before = dump(env, '');
    expect((await req(env, '/event', A, 'POST', event('kid1', 'Перша'))).status).toBe(200);
    expect(dump(env, '')).toEqual(before);
  });

  it('понад 1000 денних ключів: знаходить дні дитини на кожній сторінці', async () => {
    const env = mkEnv();
    for (let i = 0; i < 2500; i++) env.REPORTS.m.set(`day:acc-a:${2000 + Math.floor(i / 500)}-01-01:kid${i}`, '{}');
    for (const y of [1999, 2002, 2999]) env.REPORTS.m.set(`day:acc-a:${y}-01-01:me`, '{}');
    expect((await removeChild(env, A, 'me')).status).toBe(200);
    const left = dump(env, 'day:');
    expect(left).toHaveLength(2500);
    expect(left.some(([k]) => k.endsWith(':me'))).toBe(false);
  });

  it('сховище збоїть посередині: 503 із заголовками для браузера, дитина вже не повертається, повтор дотирає', async () => {
    const env = await families();
    env.REPORTS.fail = (op: string) => op === 'list';
    const r = await removeChild(env, A, 'kid1');
    expect(r.status).toBe(503);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
    env.REPORTS.fail = undefined;
    expect((await syncAs(env, A, syncBody('kid1', 'x'))).profiles.map((p) => p.id)).toEqual(['kid10']);
    expect((await removeChild(env, A, 'kid1')).status).toBe(200);
    expect(traces(env, 'kid1', 'Перша').filter((k) => k.includes('acc-a'))).toEqual([]);
  });

  it('/sync, що йшов під час видалення, загубив позначку в документі: наступна синхронізація все одно чистить', async () => {
    const env = await families();
    const stale = env.REPORTS.m.get('sync:v1:acc-a');
    await removeChild(env, A, 'kid1');
    env.REPORTS.m.set('sync:v1:acc-a', stale);
    expect((await syncAs(env, A)).deleted).toEqual(['kid1']);
    expect(traces(env, 'kid1', 'Перша').filter((k) => k.includes('acc-a'))).toEqual([]);
  });
});

describe('/account/delete', () => {
  const seed = async () => {
    const env = await families({ TG_REPORT_ACCOUNT: 'acc-a', LEGACY_FAMILY_ACCOUNT: 'acc-a' });
    const m = env.REPORTS.m as Map<string, string>;
    m.set(`limit:acc-a:${today}`, '3');
    m.set(`limit:acc-b:${today}`, '4');
    m.set('tg_chat', '42');
    m.set('sync:v1', JSON.stringify({ profiles: [{ id: 'old' }], states: {} }));
    m.set('kids', JSON.stringify({ old: 'Стара' }));
    // акаунт, чий номер починається так само
    m.set('kids:acc-a2', '{}');
    m.set(`day:acc-a2:${today}:k`, '{}');
    await removeChild(env, A, 'kid10');
    return env;
  };

  it('/account/restore знімає лише свою позначку: акаунт знову синхронізується; без токена 401', async () => {
    const env = await seed();
    await req(env, '/account/delete', A);
    expect((await req(env, '/sync', A, 'POST', { states: {} })).status).toBe(410);
    expect((await req(env, '/account/restore', null)).status).toBe(401);
    await req(env, '/account/restore', B);
    expect(env.REPORTS.m.get('gone:acc-a')).toBe('1');
    expect((await req(env, '/account/restore', A)).status).toBe(200);
    expect((await req(env, '/sync', A, 'POST', { states: {} })).status).toBe(200);
  });

  it('стирає всі ключі акаунта, чужих не чіпає; лишається тільки позначка на 2 доби', async () => {
    const env = await seed();
    const others = [...dump(env, 'acc-b'), ...dump(env, 'acc-a2')].sort();
    expect((await req(env, '/account/delete', A)).status).toBe(200);
    // id видалених дітей лишаються до нічного прибирання
    expect(dump(env, '')).toEqual([...others, ['deleted:acc-a', '["kid10"]'], ['gone:acc-a', '1'], [`limit:acc-a:${today}`, '3']].sort());
    expect(env.REPORTS.ttl.get('gone:acc-a')).toBe(2 * 24 * 3600);
  });

  it('чужий акаунт не стирає спільних старих ключів', async () => {
    const env = await seed();
    await req(env, '/account/delete', B);
    for (const k of ['tg_chat', 'sync:v1', 'kids', 'kids:acc-a']) expect(env.REPORTS.m.has(k), k).toBe(true);
  });

  it('токен ще живий: жоден запис не приймається, повтор видалення — успіх', async () => {
    const env = await seed();
    await req(env, '/account/delete', A);
    const before = dump(env, '');
    const photo = await jwt('acc-a', { user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: true } });
    for (const [method, path, token, body] of [
      ['POST', '/sync', A, syncBody('kid1', 'x')],
      ['POST', '/event', A, event('kid1', 'Перша')],
      ['GET', '/report', A, undefined],
      ['POST', '/telegram/link', A, undefined],
      ['POST', '/explain', photo, { image: 'AAAA' }],
    ] as const) {
      const r = await req(env, path, token, method, body);
      expect(r.status, path).toBe(410);
      expect(await r.json(), path).toEqual({ error: 'deleted' });
    }
    expect((await req(env, '/account/delete', A)).status).toBe(200);
    expect(dump(env, '')).toEqual(before);
  });

  it('дитину стерли, поки акаунт заблоковано, а він лишився живий: пізня синхронізація її не повертає', async () => {
    const env = await seed();
    await req(env, '/account/delete', A);
    expect((await removeChild(env, A, 'kid1')).status).toBe(200);
    await req(env, '/account/restore', A);
    const r = await req(env, '/sync', A, 'POST', syncBody('kid1', 'x'));
    expect(((await r.json()) as { deleted: string[] }).deleted).toContain('kid1');
    expect(env.REPORTS.m.get('sync:v1:acc-a') ?? '').not.toContain('"kid1":');
  });

  it('акаунт живий, а блок зняли вже після нічного прибирання: видалена раніше дитина не повертається', async () => {
    const env = await seed();
    await req(env, '/account/delete', A);
    await sweep(env, night);
    expect(env.REPORTS.m.get('deleted:acc-a')).toBe('["kid10"]');
    expect(env.REPORTS.ttl.get('deleted:acc-a')).toBe(90 * 24 * 3600);
    await req(env, '/account/restore', A);
    expect(env.REPORTS.ttl.get('deleted:acc-a')).toBeUndefined();
    await req(env, '/sync', A, 'POST', syncBody('kid10', 'x'));
    expect(env.REPORTS.m.get('sync:v1:acc-a') ?? '').not.toContain('"kid10":');
  });

  it('видалити й відновити акаунт — не спосіб обнулити добову межу фото', async () => {
    const env = await seed();
    await req(env, '/account/delete', A);
    await req(env, '/account/restore', A);
    expect(env.REPORTS.m.get(`limit:acc-a:${today}`)).toBe('3');
  });

  it('понад 1000 ключів: за раз KV стільки не дає, тож 503, а повтор дотирає', async () => {
    const env = mkEnv();
    for (let i = 0; i < 1500; i++) env.REPORTS.m.set(`day:acc-a:2026-12-01:kid${i}`, '{}');
    expect((await req(env, '/account/delete', A)).status).toBe(503);
    expect(env.REPORTS.ops).toBeLessThanOrEqual(1000); // понад межу Cloudflare обірвав би й решту
    expect(dump(env, 'day:').length).toBeLessThan(1000);
    expect((await req(env, '/account/delete', A)).status).toBe(200);
    expect(dump(env, '')).toEqual([['gone:acc-a', '1']]);
  });
});

describe('старий спільний документ', () => {
  const legacy = { profiles: [{ id: 'kid1', name: 'Перша' }, { id: 'kid10', name: 'Друга' }], states: { kid1: { tables: { data: 'Перша', at: 9 } }, kid10: { tables: { data: 'Друга', at: 9 } } } };

  it('акаунт-власник: дитина стерта і в старих ключах, сестра приходить', async () => {
    const env = mkEnv({ LEGACY_FAMILY_ACCOUNT: 'acc-a' });
    env.REPORTS.m.set('sync:v1', JSON.stringify(legacy));
    env.REPORTS.m.set('kids', JSON.stringify({ kid1: 'Перша', kid10: 'Друга' }));
    await removeChild(env, A, 'kid1');
    expect(traces(env, 'kid1', 'Перша')).toEqual([]);
    const doc = await syncAs(env, A);
    expect(doc.profiles.map((p) => p.id)).toEqual(['kid10']);
    expect(doc.deleted).toEqual(['kid1']);
  });

  it.each([true, false])('власника вписали після видалення (власний документ є: %s): дитина не повертається', async (own) => {
    const env = mkEnv();
    env.REPORTS.m.set('sync:v1', JSON.stringify(legacy));
    if (own) await syncAs(env, A, syncBody('kid10', 'x'));
    await removeChild(env, A, 'kid1');
    env.LEGACY_FAMILY_ACCOUNT = 'acc-a';
    for (let i = 0; i < 2; i++) {
      const doc = await syncAs(env, A);
      expect(doc.profiles.map((p) => p.id)).toEqual(['kid10']);
      expect(Object.keys(doc.states)).toEqual(['kid10']);
      expect(doc.deleted).toEqual(['kid1']);
    }
  });
});

describe('старі й нові версії разом', () => {
  it('нікого не видаляли: відповідь /sync така сама, як раніше', async () => {
    const env = mkEnv();
    expect(Object.keys(await syncAs(env, A, syncBody('kid1', 'x')))).toEqual(['profiles', 'states']);
  });

  it('старий застосунок далі шле видалену дитину щоразу: відповідь 200, решта працює', async () => {
    const env = await families();
    await removeChild(env, A, 'kid1');
    for (let i = 1; i <= 3; i++) {
      const r = await req(env, '/sync', A, 'POST', { states: { kid1: { tables: { data: 'x', at: i } }, kid10: { tables: { data: `v${i}`, at: 10 + i } } } });
      expect(r.status).toBe(200);
      expect(((await r.json()) as Doc).states).toEqual({ kid10: { tables: { data: `v${i}`, at: 10 + i } } });
    }
  });

  it('воркер відкотили на старий і знову оновили: дитину, яку старий прийняв назад, прибрано', async () => {
    const env = await families();
    await removeChild(env, A, 'kid1');
    // старий воркер зберігає поле deleted, бо копіює документ, але дитину приймає
    const doc = JSON.parse(env.REPORTS.m.get('sync:v1:acc-a'));
    doc.profiles.push({ id: 'kid1', name: 'Перша' });
    doc.states.kid1 = { tables: { data: 'x', at: 1 } };
    env.REPORTS.m.set('sync:v1:acc-a', JSON.stringify(doc));
    env.REPORTS.m.set('kids:acc-a', JSON.stringify({ kid1: 'Перша', kid10: 'Друга' }));
    expect((await syncAs(env, A)).profiles.map((p) => p.id)).toEqual(['kid10']);
    const text = ((await (await req(env, '/report', A, 'GET')).json()) as { text: string }).text;
    expect(text).not.toContain('Перша');
    await req(env, '/event', A, 'POST', event('kid10', 'Друга-2'));
    expect(JSON.parse(env.REPORTS.m.get('kids:acc-a'))).toEqual({ kid10: 'Друга-2' });
  });
});

describe('нічне прибирання', () => {
  it('стирає те, що дописав запит, який почався до видалення', async () => {
    const env = await families();
    const before = new Map<string, string>(env.REPORTS.m);
    await removeChild(env, A, 'kid1');
    await req(env, '/account/delete', B);
    for (const [k, v] of before) env.REPORTS.m.set(k, v); // усе старе «дописалось» після видалення
    env.REPORTS.m.delete('deleted:acc-a');

    await sweep(env, new Date('2026-12-07T12:00:00Z')); // удень не працює
    expect(traces(env, 'kid1', 'Перша')).not.toEqual([]);

    vi.useFakeTimers({ now: night, toFake: ['Date'] });
    await worker.scheduled({} as ScheduledController, env);
    vi.useRealTimers();
    expect(traces(env, 'kid1', 'Перша')).toEqual([]);
    expect(dump(env, 'acc-b')).toEqual([['gone:acc-b', '1']]);
    expect(dump(env, ':kid10')).toHaveLength(2);
    expect((await syncAs(env, A)).deleted).toEqual(['kid1']);
  });

  it('збій на одному не зупиняє решту', async () => {
    const env = await families();
    const before = new Map<string, string>(env.REPORTS.m);
    await req(env, '/account/delete', A);
    await req(env, '/account/delete', B);
    for (const [k, v] of before) env.REPORTS.m.set(k, v);
    env.REPORTS.fail = (_: string, k: string) => k === 'kids:acc-a';
    await sweep(env, night);
    expect(dump(env, 'acc-b')).toEqual([['gone:acc-b', '1']]);
  });
});
