import worker from './index';
import { kyivNow } from './report';

/** Спільне для тестів воркера: токени, сховище KV у памʼяті, запити. */

export const ORIGIN = 'http://localhost:5179';
const SUPA = 'https://ref.supabase.co';
const b64 = (o: unknown) => btoa(typeof o === 'string' ? o : JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const ec = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const pair = (await crypto.subtle.generateKey(ec, true, ['sign', 'verify'])) as CryptoKeyPair;
const JWKS = JSON.stringify({ keys: [{ ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' }] });

export async function jwt(sub: string, claims: Record<string, unknown> = {}): Promise<string> {
  const head = b64({ alg: 'ES256', typ: 'JWT', kid: 'k1' });
  const body = b64({ sub, iss: `${SUPA}/auth/v1`, exp: Math.floor(Date.now() / 1000) + 3600, ...claims });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64(String.fromCharCode(...sig))}`;
}

/** Стільки дій з KV Cloudflare дозволяє на один запит до воркера. */
const MAX_OPS = 1000;

export interface TestKV extends KVNamespace {
  m: Map<string, string>;
  ttl: Map<string, number>;
  ops: number;
  /** Кинути помилку замість дії: так поводиться KV при збої. */
  fail?: (op: string, key: string) => boolean;
}

function kv(): TestKV {
  const m = new Map<string, string>();
  const ttl = new Map<string, number>();
  const act = (op: string, key: string) => {
    if (++self.ops > MAX_OPS) throw new Error('too many KV operations');
    if (self.fail?.(op, key)) throw new Error('kv');
  };
  const self = {
    m,
    ttl,
    ops: 0,
    get: async (k: string, t?: string) => {
      act('get', k);
      return m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)!) : m.get(k)!) : null;
    },
    put: async (k: string, v: string, o?: { expirationTtl?: number }) => {
      act('put', k);
      m.set(k, v);
      if (o?.expirationTtl) ttl.set(k, o.expirationTtl);
      else ttl.delete(k);
    },
    delete: async (k: string) => {
      act('delete', k);
      m.delete(k);
    },
    // сторінками по 1000, як справжній KV
    list: async ({ prefix = '', cursor }: { prefix?: string; cursor?: string }) => {
      act('list', prefix);
      const all = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      const from = Number(cursor ?? 0);
      const keys = all.slice(from, from + 1000).map((name) => ({ name }));
      return from + 1000 < all.length ? { keys, list_complete: false, cursor: String(from + 1000) } : { keys, list_complete: true };
    },
  } as unknown as TestKV;
  return self;
}

export const mkEnv = (extra: Record<string, unknown> = {}) =>
  ({ REPORTS: kv(), ALLOWED_ORIGINS: ORIGIN, DEEPSEEK_API_KEY: 'fake', SUPABASE_URL: SUPA, SUPABASE_JWKS: JWKS, REPORT_HOUR: '20', ...extra }) as any;

export async function req(env: { REPORTS: TestKV }, path: string, token: string | null, method = 'POST', body?: unknown) {
  env.REPORTS.ops = 0;
  return worker.fetch(
    new Request(`https://w.test${path}`, {
      method,
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    }),
    env as never,
  );
}

export const syncBody = (id: string, data: string) => ({ profiles: [{ id, name: id }], states: { [id]: { tables: { data, at: 1 } } } });
export const event = (id: string, name: string, title = 'Гра') => ({
  kid: { id, name },
  day: kyivNow(new Date()).day,
  type: 'game',
  game: { id: 'g', title, icon: '🎲', difficulty: 1, mistakes: 0 },
});
