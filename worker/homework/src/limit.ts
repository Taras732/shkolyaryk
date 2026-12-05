/**
 * Доступ ІІ-помічника: токен батьківського акаунта (Supabase JWT, HS256),
 * згода на фото і добовий ліміт запитів на акаунт.
 * Ключі й секрети — лише зі змінних оточення воркера.
 */

export const DEFAULT_DAILY_LIMIT = 10;
const DAY_TTL_SECONDS = 2 * 24 * 3600;

export interface LimitEnv {
  REPORTS: KVNamespace;
  /** Секрет підпису токенів Supabase (wrangler secret put SUPABASE_JWT_SECRET). */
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

/** Перевірити підпис і строк токена; повернути батьківський акаунт і його згоду на фото. */
export async function verifyCaller(authHeader: string | null, env: LimitEnv, now = new Date()): Promise<Caller | null> {
  const secret = env.SUPABASE_JWT_SECRET;
  const token = /^Bearer (.+)$/.exec(authHeader ?? '')?.[1];
  if (!secret || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    if (header.alg !== 'HS256') return null;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))) as {
      sub?: unknown;
      exp?: unknown;
      role?: unknown;
      is_anonymous?: unknown;
      user_metadata?: { consent_photo_ai?: unknown; consent_privacy_at?: unknown } | null;
    };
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
