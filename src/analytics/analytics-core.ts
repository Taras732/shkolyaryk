import type { AnalyticsEvent, EventRow, EventSender } from './events';

/** Чиста логіка: черга, пакети, повтор, без дублів. Без React і без мережі (відправник передають). */

export interface KeyValueStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export const QUEUE_KEY = 'shk.analytics.queue.v1';
export const MAX_QUEUE = 500;
export const BATCH_SIZE = 25;
const MAX_STR = 300;
const MAX_STACK = 1500;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const FORBIDDEN_KEYS = new Set(['name', 'nickname', 'email', 'mail', 'phone', 'password']);

/** Прибирає з даних пошту й ключі з іменами; довгі рядки обрізає. */
export function scrub<T>(value: T, depth = 0): T {
  if (typeof value === 'string') {
    const s = value.replace(EMAIL_RE, '[email]');
    return (s.length > MAX_STACK ? s.slice(0, MAX_STACK) : s) as T;
  }
  if (depth > 4 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrub(v, depth + 1)) as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k.toLowerCase())) continue;
    out[k] = k === 'stack' ? scrub(v, depth + 1) : typeof v === 'string' ? scrub(v.slice(0, MAX_STR), depth + 1) : scrub(v, depth + 1);
  }
  return out as T;
}

export function readQueue(storage: KeyValueStorage): AnalyticsEvent[] {
  try {
    const arr = JSON.parse(storage.getItem(QUEUE_KEY) ?? '[]');
    if (!Array.isArray(arr)) return [];
    return arr.filter((e): e is AnalyticsEvent => !!e && typeof e.id === 'string' && typeof e.name === 'string');
  } catch {
    return [];
  }
}

function writeQueue(storage: KeyValueStorage, q: AnalyticsEvent[]): void {
  try {
    storage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    // немає місця — подія втрачається, гра не страждає
  }
}

/** Додає подію в кінець черги. Той самий id вдруге не додається; черга обрізається з голови. */
export function enqueue(storage: KeyValueStorage, ev: AnalyticsEvent): AnalyticsEvent[] {
  const q = readQueue(storage);
  if (q.some((e) => e.id === ev.id)) return q;
  q.push({ ...ev, props: scrub(ev.props) });
  if (q.length > MAX_QUEUE) q.splice(0, q.length - MAX_QUEUE);
  writeQueue(storage, q);
  return q;
}

/** Прибирає з черги відправлені (за id). */
export function ack(storage: KeyValueStorage, ids: string[]): AnalyticsEvent[] {
  const done = new Set(ids);
  const q = readQueue(storage).filter((e) => !done.has(e.id));
  writeQueue(storage, q);
  return q;
}

export function toRow(ev: AnalyticsEvent, userId: string): EventRow {
  return {
    id: ev.id,
    user_id: userId,
    child_profile_id: ev.childId,
    event_name: ev.name,
    metadata: ev.props as Record<string, unknown>,
    created_at: ev.at,
  };
}

export interface FlushOptions {
  storage: KeyValueStorage;
  sender: EventSender;
  /** null — не увійшла: нічого не шлемо, черга лишається. */
  userId: string | null;
  online?: boolean;
  batchSize?: number;
  /**
   * Діти, яких ще немає в базі (профіль чекає відправки). Їхні події чекають разом із ними:
   * база відхилила б їх так само остаточно, як події видаленої дитини.
   */
  waiting?: () => ReadonlySet<string>;
}

export interface FlushResult {
  sent: number;
  left: number;
  failed: boolean;
  /** Події, які база відхилила назавжди і які прибрано з черги. */
  dropped?: number;
}

/**
 * Відправляє чергу пакетами по порядку. Пакет, що не дійшов, лишається в черзі
 * (разом з усім, що після нього); id не змінюється, тож повтор не створить дубля.
 * Якщо база відхилила пакет назавжди (помилка з permanent: true), події шлються поодинці,
 * а відхилені викидаються — інакше один поганий рядок зупинив би всю чергу.
 */
export async function flushQueue(o: FlushOptions): Promise<FlushResult> {
  const size = o.batchSize ?? BATCH_SIZE;
  const all = readQueue(o.storage);
  const user = o.userId;
  if (!user || o.online === false || all.length === 0) return { sent: 0, left: all.length, failed: false };
  // події іншого акаунта на цьому пристрої не шлемо під поточним: чекають свого входу
  const ready = (events: AnalyticsEvent[]) => {
    const waiting = o.waiting?.();
    return events.filter((e) => (!e.uid || e.uid === user) && !(e.childId && waiting?.has(e.childId)));
  };
  let q = ready(all);
  let sent = 0;
  let dropped = 0;
  while (q.length > 0) {
    const batch = q.slice(0, size);
    try {
      await o.sender.send(batch.map((e) => toRow(e, user)));
    } catch (err) {
      if (!isPermanent(err)) return { sent, left: readQueue(o.storage).length, failed: true };
      // пакет відхилено назавжди: шлемо поодинці, відхилені рядки викидаємо, щоб не блокували чергу
      for (const e of batch) {
        try {
          await o.sender.send([toRow(e, user)]);
          sent++;
        } catch (one) {
          if (!isPermanent(one)) return { sent, left: readQueue(o.storage).length, failed: true };
          dropped++;
        }
        q = ready(ack(o.storage, [e.id]));
      }
      continue;
    }
    q = ready(ack(o.storage, batch.map((e) => e.id)));
    sent += batch.length;
  }
  return { sent, left: readQueue(o.storage).length, failed: false, ...(dropped ? { dropped } : {}) };
}

function isPermanent(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { permanent?: unknown }).permanent === true;
}

/** Затримка перед повтором: 2, 4, 8… до 5 хв. */
export function backoffMs(failures: number): number {
  return Math.min(300_000, 2000 * 2 ** Math.max(0, failures - 1));
}

export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${h()}${h()}-${h()}-4${h().slice(1)}-a${h().slice(1)}-${h()}${h()}${h()}`;
}

export const INSTALL_KEY = 'shk_install_id';

/** Випадковий номер установки: щоб порахувати пристрої, без серійних номерів і моделі. */
export function installId(st: KeyValueStorage): string {
  let id = st.getItem(INSTALL_KEY);
  if (!id) { id = newId(); st.setItem(INSTALL_KEY, id); }
  return id;
}

/** Пристрій/ОС/режим з userAgent: без точних моделей і ідентифікаторів. */
export function describeClient(ua: string, standalone: boolean): { device: string; os: string; surface: 'browser' | 'pwa' | 'twa' } {
  const os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Windows/i.test(ua) ? 'windows' : /Mac OS X/i.test(ua) ? 'macos' : /Linux/i.test(ua) ? 'linux' : 'other';
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'phone' : 'desktop';
  return { device, os, surface: standalone ? 'pwa' : 'browser' };
}
