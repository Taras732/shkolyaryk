/**
 * Доступ ІІ-помічника: токен батьківського акаунта (Supabase JWT),
 * згода на фото і добовий ліміт запитів на акаунт.
 * Підпис: ES256 за відкритими ключами проєкту (JWKS) — так підписує Supabase зараз;
 * HS256 із секретом — лише якщо секрет задано (старі ключі підпису).
 */

export const DEFAULT_DAILY_LIMIT = 10;
const DAY_TTL_SECONDS = 2 * 24 * 3600;
const JWKS_TTL_MS = 10 * 60 * 1000;
const JWKS_RETRY_MS = 60 * 1000;

export interface LimitEnv {
  REPORTS: KVNamespace;
  /** Адреса проєкту Supabase (https://<ref>.supabase.co): звідси JWKS і очікуваний iss. */
  SUPABASE_URL?: string;
  /** Відкриті ключі JSON-ом замість завантаження з SUPABASE_URL (тести). */
  SUPABASE_JWKS?: string;
  /** Старий секрет HS256 (wrangler secret put SUPABASE_JWT_SECRET); без нього HS256 не приймається. */
  SUPABASE_JWT_SECRET?: string;
  /** Запитів на добу на акаунт; не задано чи сміття — 10. */
  DAILY_LIMIT?: string;
}

export interface Caller {
  /** id батьківського акаунта (sub токена) */
  account: string;
  photoAi: boolean;
}

export function dailyLimit(env: Pick<LimitEnv, 'DAILY_LIMIT'>): number {
  const n = Number.parseInt(env.DAILY_LIMIT ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_LIMIT;
}

/** Доба за Києвом, щоб «завтра знову» збігалось з тим, що бачить сім'я. */
export function dayKey(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
}

interface Jwk extends JsonWebKey {
  kid?: string;
}

const jwksCache = new Map<string, { keys: Jwk[]; at: number }>();

async function loadJwks(env: LimitEnv, force: boolean, now: number): Promise<Jwk[]> {
  if (env.SUPABASE_JWKS) return (JSON.parse(env.SUPABASE_JWKS) as { keys: Jwk[] }).keys;
  const base = env.SUPABASE_URL?.replace(/\/+$/, '');
  if (!base) return [];
  const hit = jwksCache.get(base);
  if (hit && now - hit.at < (force ? JWKS_RETRY_MS : JWKS_TTL_MS)) return hit.keys;
  const r = await fetch(`${base}/auth/v1/.well-known/jwks.json`);
  if (!r.ok) return hit?.keys ?? [];
  const keys = ((await r.json()) as { keys?: Jwk[] }).keys ?? [];
  jwksCache.set(base, { keys, at: now });
  return keys;
}

async function verifyEs256(header: { kid?: unknown }, data: Uint8Array<ArrayBuffer>, sig: Uint8Array<ArrayBuffer>, env: LimitEnv, now: number): Promise<boolean> {
  const pick = (keys: Jwk[]) => keys.find((k) => k.kty === 'EC' && k.crv === 'P-256' && (header.kid === undefined || k.kid === header.kid));
  let jwk = pick(await loadJwks(env, false, now));
  // ключ могли щойно ротувати — перечитати JWKS, але не частіше ніж раз на хвилину
  if (!jwk) jwk = pick(await loadJwks(env, true, now));
  if (!jwk) return false;
  const { kty, crv, x, y } = jwk;
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, data);
}

/**
 * Єдина перевірка токена акаунта: підпис, строк, iss, не анонім. Повертає акаунт і його згоду на фото
 * (згоду вимагає лише /explain; решта шляхів її не перевіряє).
 */
export async function verifyAccount(authHeader: string | null, env: LimitEnv, now = new Date()): Promise<Caller | null> {
  const token = /^Bearer (.+)$/.exec(authHeader ?? '')?.[1];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))) as { alg?: unknown; kid?: unknown };
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`) as Uint8Array<ArrayBuffer>;
    const sig = b64urlToBytes(parts[2]);
    let ok = false;
    if (header.alg === 'ES256') {
      ok = await verifyEs256(header, data, sig, env, now.getTime());
    } else if (header.alg === 'HS256' && env.SUPABASE_JWT_SECRET) {
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SUPABASE_JWT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
      ok = await crypto.subtle.verify('HMAC', key, sig, data);
    }
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))) as {
      sub?: unknown;
      exp?: unknown;
      iss?: unknown;
      role?: unknown;
      is_anonymous?: unknown;
      user_metadata?: { consent_photo_ai?: unknown; consent_privacy_at?: unknown } | null;
    };
    const base = env.SUPABASE_URL?.replace(/\/+$/, '');
    if (base && p.iss !== `${base}/auth/v1`) return null;
    if (typeof p.sub !== 'string' || !p.sub) return null;
    if (typeof p.exp !== 'number' || p.exp * 1000 <= now.getTime()) return null;
    // лише справжній акаунт: анонімні входи й службові ролі ліміт на акаунт обходять
    if (p.is_anonymous === true || (p.role !== undefined && p.role !== 'authenticated')) return null;
    const m = p.user_metadata;
    const privacy = typeof m?.consent_privacy_at === 'string' && m.consent_privacy_at.length > 0;
    return { account: p.sub, photoAi: privacy && m?.consent_photo_ai === true };
  } catch {
    return null;
  }
}

/** Стара назва: те саме, що verifyAccount. */
export const verifyCaller = verifyAccount;

export interface LimitResult {
  allowed: boolean;
  used: number;
  limit: number;
}

/**
 * Зарахувати запит у добовий лічильник акаунта. Рахуємо до виклику моделі:
 * невдалий запит теж коштує, інакше ліміт обходять повторами.
 * KV не атомарний: при двох одночасних запитах можливий перевіс на 1 — для демо припустимо.
 */
export async function takeQuota(env: LimitEnv, account: string, now = new Date()): Promise<LimitResult> {
  const limit = dailyLimit(env);
  const key = `limit:${account}:${dayKey(now)}`;
  const used = Number.parseInt((await env.REPORTS.get(key)) ?? '0', 10) || 0;
  if (used >= limit) return { allowed: false, used, limit };
  await env.REPORTS.put(key, String(used + 1), { expirationTtl: DAY_TTL_SECONDS });
  return { allowed: true, used: used + 1, limit };
}
