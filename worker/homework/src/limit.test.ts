import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { dailyLimit, dayKey } from './limit';

const SECRET = 'test-secret';
const ORIGIN = 'http://localhost:5179';

const b64 = (o: unknown) => btoa(typeof o === 'string' ? o : JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

async function token(claims: Record<string, unknown>, secret = SECRET): Promise<string> {
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64(claims);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64(String.fromCharCode(...sig))}`;
}

const goodClaims = (sub = 'parent-1', photo = true) => ({
  sub,
  exp: Math.floor(Date.now() / 1000) + 3600,
  user_metadata: { consent_privacy_at: '2026-12-01T00:00:00Z', consent_photo_ai: photo },
});

function kv() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    put: async (k: string, v: string) => void m.set(k, v),
  } as unknown as KVNamespace & { m: Map<string, string> };
}

function env(extra: Record<string, unknown> = {}) {
  return {
    REPORTS: kv(),
    ALLOWED_ORIGINS: ORIGIN,
    FAMILY_CODE: 'x',
    DEEPSEEK_API_KEY: 'fake',
    SUPABASE_JWT_SECRET: SECRET,
    REPORT_HOUR: '20',
    ...extra,
  } as never;
}

async function call(e: never, jwt: string | null, image = 'AAAA') {
  return worker.fetch(
    new Request('https://w.test/explain', {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) },
      body: JSON.stringify({ image }),
    }),
    e,
  );
}

function mockModel() {
  const f = vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ readable: true, subject: 'math', task: 'Т', steps: [], questions: [], selfCheck: '', words: [] }) } }] }), { status: 200 }),
  );
  vi.stubGlobal('fetch', f);
  return f;
}

afterEach(() => vi.unstubAllGlobals());

describe('ліміт ІІ-помічника', () => {
  it('без токена — 401, модель не викликається', async () => {
    const f = mockModel();
    const r = await call(env(), null);
    expect(r.status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('токен з чужим підписом чи прострочений — 401', async () => {
    const f = mockModel();
    expect((await call(env(), await token(goodClaims(), 'other'))).status).toBe(401);
    expect((await call(env(), await token({ ...goodClaims(), exp: 1 }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('без згоди на фото — 403 consent, модель не викликається', async () => {
    const f = mockModel();
    const r = await call(env(), await token(goodClaims('p', false)));
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error: string }).error).toBe('consent');
    expect(f).not.toHaveBeenCalled();
  });

  it('із згодою відповідає, ліміт 3: четвертий запит — 429 limit', async () => {
    const f = mockModel();
    const e = env({ DAILY_LIMIT: '3' });
    const jwt = await token(goodClaims());
    for (let i = 0; i < 3; i++) expect((await call(e, jwt)).status).toBe(200);
    const r = await call(e, jwt);
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: 'limit', limit: 3 });
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('ліміт окремий для кожного акаунта', async () => {
    mockModel();
    const e = env({ DAILY_LIMIT: '1' });
    expect((await call(e, await token(goodClaims('a')))).status).toBe(200);
    expect((await call(e, await token(goodClaims('a')))).status).toBe(429);
    expect((await call(e, await token(goodClaims('b')))).status).toBe(200);
  });

  it('за замовчуванням 10 на добу; сміття в налаштуванні теж дає 10', async () => {
    expect(dailyLimit({})).toBe(10);
    expect(dailyLimit({ DAILY_LIMIT: 'abc' })).toBe(10);
    expect(dailyLimit({ DAILY_LIMIT: '0' })).toBe(10);
    expect(dailyLimit({ DAILY_LIMIT: '25' })).toBe(25);
  });

  it('нова доба за Києвом — лічильник з нуля', () => {
    expect(dayKey(new Date('2026-12-05T21:30:00Z'))).toBe('2026-12-05');
    expect(dayKey(new Date('2026-12-05T22:30:00Z'))).toBe('2026-12-06');
  });

  it('відповідь помилки не містить ключа ІІ, навіть коли модель його повертає', async () => {
    const KEY = 'sk-test-leak-123';
    expect(await (await call(env({ DEEPSEEK_API_KEY: KEY }), null)).text()).not.toContain(KEY);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(`bad key ${KEY}`, { status: 500 })));
    const r = await call(env({ DEEPSEEK_API_KEY: KEY }), await token(goodClaims()));
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(await r.text()).not.toContain(KEY);
  });

  it('анонімний вхід чи не та роль — 401', async () => {
    const f = mockModel();
    expect((await call(env(), await token({ ...goodClaims(), is_anonymous: true }))).status).toBe(401);
    expect((await call(env(), await token({ ...goodClaims(), role: 'anon' }))).status).toBe(401);
    expect((await call(env(), await token({ ...goodClaims(), role: 'authenticated' }))).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('галочка фото без згоди з політикою — 403 consent', async () => {
    const f = mockModel();
    const r = await call(env(), await token({ ...goodClaims(), user_metadata: { consent_photo_ai: true } }));
    expect(r.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });

  it('погане фото — 413 і не забирає запит з ліміту', async () => {
    const f = mockModel();
    const e = env({ DAILY_LIMIT: '1' });
    const jwt = await token(goodClaims());
    expect((await call(e, jwt, 'not base64 !!!')).status).toBe(413);
    expect(f).not.toHaveBeenCalled();
    expect((await call(e, jwt)).status).toBe(200);
  });

  it('збій моделі після ліміту теж рахується', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const e = env({ DAILY_LIMIT: '1' });
    const jwt = await token(goodClaims());
    expect((await call(e, jwt)).status).toBe(502);
    expect((await call(e, jwt)).status).toBe(429);
  });

  it('інші шляхи без X-Family-Code — 401 навіть з токеном', async () => {
    const jwt = await token(goodClaims());
    for (const [method, path] of [['POST', '/event'], ['POST', '/sync'], ['GET', '/report'], ['POST', '/telegram/link'], ['GET', '/explain']] as const) {
      const r = await worker.fetch(
        new Request(`https://w.test${path}`, {
          method,
          headers: { Origin: ORIGIN, Authorization: `Bearer ${jwt}`, ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
          ...(method === 'POST' ? { body: '{}' } : {}),
        }),
        env(),
      );
      expect(r.status, `${method} ${path}`).toBe(401);
    }
  });
});
