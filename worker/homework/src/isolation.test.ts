import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { kyivNow, scheduledReport } from './report';

const ORIGIN = 'http://localhost:5179';
const SUPA = 'https://ref.supabase.co';
const b64 = (o: unknown) => btoa(typeof o === 'string' ? o : JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const ec = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const pair = (await crypto.subtle.generateKey(ec, true, ['sign', 'verify'])) as CryptoKeyPair;
const JWKS = JSON.stringify({ keys: [{ ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' }] });

async function jwt(sub: string): Promise<string> {
  const head = b64({ alg: 'ES256', typ: 'JWT', kid: 'k1' });
  const body = b64({ sub, iss: `${SUPA}/auth/v1`, exp: Math.floor(Date.now() / 1000) + 3600 });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64(String.fromCharCode(...sig)).replace(/=+$/, '')}`;
}

function kv() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string, t?: string) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)!) : m.get(k)!) : null),
    put: async (k: string, v: string) => void m.set(k, v),
  } as unknown as KVNamespace & { m: Map<string, string> };
}

const mkEnv = (extra: Record<string, unknown> = {}) =>
  ({ REPORTS: kv(), ALLOWED_ORIGINS: ORIGIN, DEEPSEEK_API_KEY: 'fake', SUPABASE_URL: SUPA, SUPABASE_JWKS: JWKS, REPORT_HOUR: '20', ...extra }) as any;

async function req(env: unknown, path: string, token: string | null, method = 'POST', body?: unknown) {
  return worker.fetch(
    new Request(`https://w.test${path}`, {
      method,
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    }),
    env as never,
  );
}

const syncBody = (id: string, data: string) => ({ profiles: [{ id, name: id }], states: { [id]: { tables: { data, at: 1 } } } });
const event = (id: string, name: string, title = 'Гра') => ({
  kid: { id, name },
  day: kyivNow(new Date()).day,
  type: 'game',
  game: { id: 'g', title, icon: '🎲', difficulty: 1, mistakes: 0 },
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('дані родин розділені', () => {
  it('/sync: два акаунти не бачать документів один одного', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    const b = await jwt('acc-b');
    expect((await req(env, '/sync', a, 'POST', syncBody('kid-a', 'A'))).status).toBe(200);
    const rb = await (await req(env, '/sync', b, 'POST', { states: {} })).json();
    expect(rb).toEqual({ profiles: [], states: {} });
    const ra = (await (await req(env, '/sync', a, 'POST', { states: {} })).json()) as { profiles: { id: string }[] };
    expect(ra.profiles.map((p) => p.id)).toEqual(['kid-a']);
    expect([...env.REPORTS.m.keys()].sort()).toEqual(['sync:v1:acc-a', 'sync:v1:acc-b']);
  });

  it('/sync і /event з підставленим id чужої дитини: дані її родини не читаються й не змінюються', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    const b = await jwt('acc-b');
    await req(env, '/sync', a, 'POST', syncBody('kid-a', 'A'));
    await req(env, '/event', a, 'POST', event('kid-a', 'Дитина А'));
    const before = JSON.stringify([...env.REPORTS.m].filter(([k]) => k.includes('acc-a')));
    const rb = (await (await req(env, '/sync', b, 'POST', { states: { 'kid-a': { tables: { data: 'злам', at: Date.now() } } } })).json()) as { states: Record<string, Record<string, { data: string }>> };
    expect(rb.states['kid-a'].tables.data).toBe('злам'); // лише у власному документі Б
    await req(env, '/event', b, 'POST', event('kid-a', 'Підміна'));
    await req(env, '/event', b, 'POST', event('acc-a:kid-a', 'Підміна'));
    expect(JSON.stringify([...env.REPORTS.m].filter(([k]) => k.startsWith('sync:v1:acc-a') || k.startsWith('kids:acc-a') || k.startsWith('day:acc-a')))).toBe(before);
  });

  it('/report: звіт показує лише дітей свого акаунта', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    const b = await jwt('acc-b');
    await req(env, '/event', a, 'POST', event('k1', 'Дитина А'));
    const ta = ((await (await req(env, '/report', a, 'GET')).json()) as { text: string }).text;
    const tb = ((await (await req(env, '/report', b, 'GET')).json()) as { text: string }).text;
    expect(ta).toContain('Дитина А');
    expect(tb).not.toContain('Дитина А');
  });

  it('/report: однаковий id дитини у двох акаунтах — дні не змішуються', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    const b = await jwt('acc-b');
    await req(env, '/event', a, 'POST', event('k1', 'Дитина А', 'Гра родини А'));
    await req(env, '/event', b, 'POST', event('k1', 'Дитина Б', 'Гра родини Б'));
    const ta = ((await (await req(env, '/report', a, 'GET')).json()) as { text: string }).text;
    const tb = ((await (await req(env, '/report', b, 'GET')).json()) as { text: string }).text;
    expect(ta).toContain('Гра родини А');
    expect(ta).not.toContain('Гра родини Б');
    expect(tb).toContain('Гра родини Б');
    expect(tb).not.toContain('Гра родини А');
    const days = [...env.REPORTS.m.keys()].filter((k) => k.startsWith('day:')).sort();
    expect(days).toHaveLength(2);
    expect(days[0]).toMatch(/^day:acc-a:.+:k1$/);
    expect(days[1]).toMatch(/^day:acc-b:.+:k1$/);
  });

  it('/event і /sync з токеном, але поганим тілом — 400, нічого не записано', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    expect((await req(env, '/event', a, 'POST', { kid: 1 })).status).toBe(400);
    expect((await req(env, '/sync', a, 'POST', { states: 'x' })).status).toBe(400);
    expect(env.REPORTS.m.size).toBe(0);
  });

  it('без токена, з поганим токеном і зі старим X-Family-Code — 401', async () => {
    const env = mkEnv({ FAMILY_CODE: 'secret' });
    for (const [m, p] of [['POST', '/sync'], ['POST', '/event'], ['GET', '/report'], ['POST', '/telegram/link']] as const) {
      expect((await req(env, p, null, m)).status, p).toBe(401);
      expect((await req(env, p, 'a.b.c', m)).status, p).toBe(401);
      const old = await worker.fetch(new Request(`https://w.test${p}`, { method: m, headers: { Origin: ORIGIN, 'X-Family-Code': 'secret' }, ...(m === 'POST' ? { body: '{}' } : {}) }), env);
      expect(old.status, p).toBe(401);
    }
  });
});

describe('помічник «Що в завданні?» як раніше', () => {
  const ask = (h: Record<string, string>) =>
    worker.fetch(new Request('https://w.test/', { method: 'POST', headers: { Origin: ORIGIN, ...h }, body: '{}' }), mkEnv({ FAMILY_CODE: 'secret' }));
  it('пускає за сімейним кодом, без нього — 401', async () => {
    expect((await ask({ 'X-Family-Code': 'secret' })).status).toBe(400); // код прийнято, тіло порожнє
    expect((await ask({})).status).toBe(401);
    expect((await ask({ 'X-Family-Code': 'wrong!' })).status).toBe(401);
  });
});

describe('міграція старого документа', () => {
  const old = { profiles: [{ id: 'old-kid' }], states: {} };
  it('дістається лише LEGACY_FAMILY_ACCOUNT, один раз, старий ключ лишається', async () => {
    const env = mkEnv({ LEGACY_FAMILY_ACCOUNT: 'acc-a' });
    env.REPORTS.m.set('sync:v1', JSON.stringify(old));
    const other = (await (await req(env, '/sync', await jwt('acc-b'), 'POST', { states: {} })).json()) as { profiles: unknown[] };
    expect(other.profiles).toEqual([]);
    const mine = (await (await req(env, '/sync', await jwt('acc-a'), 'POST', { states: {} })).json()) as { profiles: { id: string }[] };
    expect(mine.profiles.map((p) => p.id)).toEqual(['old-kid']);
    expect(env.REPORTS.m.has('sync:v1')).toBe(true);
    // вдруге: власний документ вже є, старий не підмішується знову
    env.REPORTS.m.set('sync:v1', JSON.stringify({ profiles: [{ id: 'changed' }], states: {} }));
    const again = (await (await req(env, '/sync', await jwt('acc-a'), 'POST', { states: {} })).json()) as { profiles: { id: string }[] };
    expect(again.profiles.map((p) => p.id)).toEqual(['old-kid']);
  });

  it('акаунт уже синхронізувався до того, як вписали LEGACY_FAMILY_ACCOUNT: старий прогрес однаково приходить, свіжіше не затирає', async () => {
    const env = mkEnv();
    const a = await jwt('acc-a');
    env.REPORTS.m.set('sync:v1', JSON.stringify({ profiles: [{ id: 'k1' }], states: { k1: { tables: { data: 'legacy', at: 500 }, words: { data: 'legacy', at: 500 }, log: { data: 'legacy', at: 500 } } } }));
    // застарілий пристрій першим: tables незмінені (at 0), words змінено вже після переходу
    await req(env, '/sync', a, 'POST', { states: { k1: { tables: { data: 'stale', at: 0 }, words: { data: 'new', at: 900 } } } });
    env.LEGACY_FAMILY_ACCOUNT = 'acc-a';
    const r = (await (await req(env, '/sync', a, 'POST', { states: {} })).json()) as { states: Record<string, Record<string, { data: string }>> };
    expect(r.states.k1.tables.data).toBe('legacy');
    expect(r.states.k1.words.data).toBe('new');
    expect(r.states.k1.log.data).toBe('legacy');
  });

  it('без LEGACY_FAMILY_ACCOUNT ніхто старого документа не отримує', async () => {
    const env = mkEnv();
    env.REPORTS.m.set('sync:v1', JSON.stringify(old));
    const r = (await (await req(env, '/sync', await jwt('acc-a'), 'POST', { states: {} })).json()) as { profiles: unknown[] };
    expect(r.profiles).toEqual([]);
  });
});

describe('Telegram лише для TG_REPORT_ACCOUNT', () => {
  it('/telegram/link для чужого акаунта чи без змінної — 403, нічого не шле', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    for (const env of [mkEnv({ TG_BOT_TOKEN: 't', TG_CHAT_ID: '1' }), mkEnv({ TG_BOT_TOKEN: 't', TG_CHAT_ID: '1', TG_REPORT_ACCOUNT: 'acc-a' })]) {
      expect((await req(env, '/telegram/link', await jwt('acc-b'))).status).toBe(403);
    }
    expect(f).not.toHaveBeenCalled();
  });

  it('/telegram/link для свого акаунта — шле звіт цього акаунта', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    const env = mkEnv({ TG_BOT_TOKEN: 't', TG_CHAT_ID: '1', TG_REPORT_ACCOUNT: 'acc-a' });
    expect((await req(env, '/telegram/link', await jwt('acc-a'))).status).toBe(200);
    expect(f).toHaveBeenCalledOnce();
  });

  it('cron без TG_REPORT_ACCOUNT нічого не шле; із ним — лише його звіт', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    const hour20 = new Date('2026-12-07T18:00:00Z'); // 20:00 за Києвом
    const day = '2026-12-07';
    const env = mkEnv({ TG_BOT_TOKEN: 't', TG_CHAT_ID: '1' });
    env.REPORTS.m.set('kids:acc-a', JSON.stringify({ k1: 'Дитина А' }));
    env.REPORTS.m.set('kids:acc-b', JSON.stringify({ k2: 'Дитина Б' }));
    const kidDay = (name: string, title: string) => JSON.stringify({ name, games: [{ title, icon: '🎲', difficulty: 1, mistakes: 0 }], afterSchoolDone: false, shaky: [], stickers: [] });
    env.REPORTS.m.set(`day:acc-a:${day}:k1`, kidDay('Дитина А', 'Гра родини А'));
    env.REPORTS.m.set(`day:acc-b:${day}:k2`, kidDay('Дитина Б', 'Гра родини Б'));
    await scheduledReport(env, hour20);
    expect(f).not.toHaveBeenCalled();
    await scheduledReport({ ...env, TG_REPORT_ACCOUNT: 'acc-a' }, hour20);
    expect(f).toHaveBeenCalledOnce();
    const sent = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body).text as string;
    expect(sent).toContain('Дитина А');
    expect(sent).not.toContain('Дитина Б');
    expect(sent).toContain('Гра родини А');
    expect(sent).not.toContain('Гра родини Б');
  });
});
