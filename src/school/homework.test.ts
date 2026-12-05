import { afterEach, describe, expect, it, vi } from 'vitest';
import { ERROR_TEXT, errorFromResponse, homeworkAccess, inDictionary, wordStatus } from './homework';
import { addCustom, emptyDict, record } from '@/games/english-words/core';

const meta = (m: Record<string, unknown>) => ({ user_metadata: m });

describe('доступ до помічника (згода)', () => {
  it('без входу — no_login', () => expect(homeworkAccess(null)).toBe('no_login'));
  it('є політика, але нема згоди на фото — вимкнено', () => {
    expect(homeworkAccess(meta({ consent_privacy_at: '2026-12-01' }))).toBe('no_consent');
    expect(homeworkAccess(meta({ consent_privacy_at: '2026-12-01', consent_photo_ai: false }))).toBe('no_consent');
  });
  it('згода на фото без політики не рахується', () => {
    expect(homeworkAccess(meta({ consent_photo_ai: true }))).toBe('no_consent');
  });
  it('обидві згоди — ok', () => {
    expect(homeworkAccess(meta({ consent_privacy_at: '2026-12-01', consent_photo_ai: true }))).toBe('ok');
  });
});

describe('помилки воркера', () => {
  it('ліміт вичерпано — «завтра знову»', () => {
    expect(errorFromResponse(429, { error: 'limit' })).toBe('limit');
    expect(ERROR_TEXT.limit).toContain('Завтра знову');
  });
  it('429 від моделі — просто зайнято', () => expect(errorFromResponse(429, { error: 'busy' })).toBe('busy'));
  it('403 — згоди нема, 401 — вхід', () => {
    expect(errorFromResponse(403, { error: 'consent' })).toBe('consent');
    expect(errorFromResponse(401, null)).toBe('auth');
  });
  it('для кожного коду є текст українською', () => {
    for (const k of ['auth', 'consent', 'limit', 'image', 'busy', 'no_answer', 'network', 'server'] as const) expect(ERROR_TEXT[k].length).toBeGreaterThan(10);
  });
});

describe('explainPhoto без мережі', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function load(fetchImpl: typeof fetch) {
    vi.stubEnv('VITE_HOMEWORK_API', 'https://w.test/explain');
    vi.stubGlobal('fetch', fetchImpl);
    vi.resetModules();
    return import('./homework');
  }

  it('падіння мережі — network, не виняток', async () => {
    const m = await load(vi.fn(async () => Promise.reject(new TypeError('offline'))) as never);
    await expect(m.explainPhoto('AAAA', 't')).rejects.toBe('network');
  });

  it('429 limit — limit; токен іде в Authorization, коду сімʼї нема', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: 'limit', limit: 10 }), { status: 429 }));
    const m = await load(f as never);
    await expect(m.explainPhoto('AAAA', 'tok')).rejects.toBe('limit');
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(init.headers).not.toHaveProperty('X-Family-Code');
  });

  it('не-JSON у відповіді 200 — server, не виняток парсера', async () => {
    const m = await load(vi.fn(async () => new Response('<html>', { status: 200 })) as never);
    await expect(m.explainPhoto('AAAA', 't')).rejects.toBe('server');
  });
});

describe('homework: слова зі сторінки проти словника дитини', () => {
  it('нове / вчу / знаю — без урахування регістру і пробілів', () => {
    let d = record(emptyDict(), 'cat', true, 0);
    for (let i = 0; i < 4; i++) d = record(d, 'dog', true, 0);
    expect(wordStatus(d, ' Cat ')).toBe('learning');
    expect(wordStatus(d, 'dog')).toBe('known');
    expect(wordStatus(d, 'homework')).toBe('new');
  });

  it('додане слово потрапляє в словник і не дублюється', () => {
    let d = addCustom(emptyDict(), { en: 'homework', ua: 'домашнє завдання', emoji: '📝' });
    expect(inDictionary(d, 'Homework')).toBe(true);
    d = addCustom(d, { en: 'homework', ua: 'домашка', emoji: '📝' });
    expect(d.custom).toHaveLength(1);
  });
});
