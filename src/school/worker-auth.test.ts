import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/stores/useAuthStore';

type Call = [string, RequestInit];

async function load() {
  vi.stubEnv('VITE_HOMEWORK_API', 'https://w.test');
  vi.resetModules();
  const auth = (await import('@/stores/useAuthStore')).useAuthStore;
  const sync = await import('./family-sync');
  const report = await import('./report-sync');
  return { auth, sync, report };
}

const withSession = (auth: typeof useAuthStore) =>
  auth.setState({ session: { access_token: 'tok-1' } as never });
const noSession = (auth: typeof useAuthStore) => auth.setState({ session: null });

describe('клієнт воркера: токен акаунта замість сімейного коду', () => {
  let f: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    // старий збережений код не має впливати
    const mem = new Map<string, string>([['shk.homework.code', 'old-code']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    });
    f = vi.fn(async () => new Response(JSON.stringify({ profiles: [], states: {}, text: 'x' }), { status: 200 }));
    vi.stubGlobal('fetch', f);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('syncFamily: з сесією — Authorization Bearer, без X-Family-Code', async () => {
    const { auth, sync } = await load();
    withSession(auth);
    await sync.syncFamily(false, ['k1']);
    expect(f).toHaveBeenCalledTimes(1);
    const h = (f.mock.calls[0] as unknown as Call)[1].headers as Record<string, string>;
    expect(h.Authorization).toBe('Bearer tok-1');
    expect(h).not.toHaveProperty('X-Family-Code');
  });

  it('гостьовий вхід або пристрій без сімейного коду — нічого не шле', async () => {
    const { auth, sync } = await load();
    auth.setState({ session: { access_token: 'tok-1', user: { id: 'g', is_anonymous: true } } as never });
    expect(await sync.syncFamily(false, ['k1'])).toBe(false);
    localStorage.setItem('shk.homework.code', '');
    withSession(auth);
    expect(await sync.syncFamily(false, ['k1'])).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it('syncFamily: без сесії — нічого не шле', async () => {
    const { auth, sync } = await load();
    noSession(auth);
    expect(await sync.syncFamily(true, [])).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it('syncFamily під акаунтом без відомих дітей: не шле і не зберігає відбитки акаунта', async () => {
    const { auth, sync } = await load();
    auth.setState({ session: { access_token: 'tok-1', user: { id: 'acc-1' } } as never });
    expect(await sync.syncFamily(false, [])).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(localStorage.getItem('shk.sync.meta.v1:acc-1')).toBeNull();
  });

  it('події, звіт і Telegram: токен є, коду нема', async () => {
    const { auth, report } = await load();
    withSession(auth);
    report.sendDaySummary({ id: 'k1', nickname: 'Тест' }, { afterSchoolDone: true, shaky: [] });
    await report.fetchTodayReport();
    await report.linkTelegram();
    expect(f).toHaveBeenCalledTimes(3);
    for (const c of f.mock.calls as unknown as Call[]) {
      const h = c[1].headers as Record<string, string>;
      expect(h.Authorization).toBe('Bearer tok-1');
      expect(h).not.toHaveProperty('X-Family-Code');
    }
  });

  it('події, звіт і Telegram без сесії: тихо, без запитів', async () => {
    const { auth, report } = await load();
    noSession(auth);
    report.sendDaySummary({ id: 'k1', nickname: 'Тест' }, { afterSchoolDone: true, shaky: [] });
    expect(await report.fetchTodayReport()).toBeNull();
    expect(await report.linkTelegram()).toBe('error');
    expect(f).not.toHaveBeenCalled();
  });

  it('syncFamily: 401 від воркера — false і статус «потрібно увійти знову»', async () => {
    const { auth, sync } = await load();
    withSession(auth);
    f.mockResolvedValueOnce(new Response('{"error":"auth"}', { status: 401 }));
    expect(await sync.syncFamily(false, ['k1'])).toBe(false);
    expect(sync.readSyncStatus()).toMatchObject({ ok: false, error: 'потрібно увійти знову' });
  });

  it('linkTelegram: 403 telegram_off — окрема відповідь, не «спробуйте пізніше»', async () => {
    const { auth, report } = await load();
    withSession(auth);
    f.mockResolvedValueOnce(new Response('{"error":"telegram_off"}', { status: 403 }));
    expect(await report.linkTelegram()).toBe('telegram_off');
  });
});
