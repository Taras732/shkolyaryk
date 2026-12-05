import {
  backoffMs, describeClient, enqueue, flushQueue, newId, readQueue,
  type KeyValueStorage,
} from './analytics-core';
import type { AnalyticsEvent, EventMap, EventName, EventSender } from './events';
import { supabaseSender } from './supabase-sender';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';

/**
 * Рантайм аналітики: одна черга на пристрій. Без входу події лише лежать у черзі
 * (локально), у базу йдуть тільки коли є батьківський акаунт.
 * Тестовий вихід: у dev/localhost сторінка може задати window.__SHK_ANALYTICS__ = { send(rows) } —
 * тоді відправляємо туди й вважаємо, що акаунт є (для e2e-контракту).
 */

declare global {
  interface Window {
    __SHK_ANALYTICS__?: EventSender;
  }
}

const APP_VERSION = '1.0.0';
let childId: string | null = null;
let screen = '';
let currentGame: string | undefined;
let sessionStart = 0;
let sessionGames = 0;
let failures = 0;
let nextTryAt = 0;
let flushing = false;
let started = false;

function storage(): KeyValueStorage | null {
  try { return window.localStorage; } catch { return null; }
}

function isDevHost(): boolean {
  return import.meta.env.DEV || /^(localhost|127\.0\.0\.1|shkolyaryk-dev\.)/.test(window.location.hostname);
}

function sender(): EventSender {
  return (isDevHost() && window.__SHK_ANALYTICS__) || supabaseSender;
}

function userId(): string | null {
  if (isDevHost() && window.__SHK_ANALYTICS__) return 'test-user';
  return useAuthStore.getState().user?.id ?? null;
}

export function setChild(id: string | null): void { childId = id; }
export function setScreen(s: string): void { screen = s; }
export function setCurrentGame(id: string | undefined): void { currentGame = id; }
export function currentContext(): { screen: string; gameId?: string } { return { screen, gameId: currentGame }; }

export function track<N extends EventName>(name: N, props: EventMap[N], opts?: { childId?: string | null }): void {
  const st = storage();
  if (!st) return;
  try {
    const ev: AnalyticsEvent<N> = {
      id: newId(), name, at: new Date().toISOString(),
      childId: opts?.childId !== undefined ? opts.childId : childId, props,
    };
    enqueue(st, ev as AnalyticsEvent);
    if (name === 'game_start') sessionGames++;
    void flush();
  } catch {
    // аналітика ніколи не ламає застосунок
  }
}

export async function flush(force = false): Promise<void> {
  const st = storage();
  if (!st || flushing) return;
  if (!force && Date.now() < nextTryAt) return;
  flushing = true;
  try {
    const r = await flushQueue({ storage: st, sender: sender(), userId: userId(), online: navigator.onLine });
    if (r.failed) { failures++; nextTryAt = Date.now() + backoffMs(failures); } else { failures = 0; nextTryAt = 0; }
  } catch {
    failures++;
    nextTryAt = Date.now() + backoffMs(failures);
  } finally {
    flushing = false;
  }
}

export function queueLength(): number {
  const st = storage();
  return st ? readQueue(st).length : 0;
}

/** Один раз при старті застосунку: app_open, session_*, perf, повторна відправка черги. */
export function startAnalytics(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  sessionStart = Date.now();
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || document.referrer.startsWith('android-app://');
  const c = describeClient(navigator.userAgent, !!standalone);
  const surface = document.referrer.startsWith('android-app://') ? 'twa' : c.surface;
  track('app_open', { ...c, surface, version: APP_VERSION });
  track('session_start', {});

  const endSession = () => {
    track('session_end', { durationMs: Date.now() - sessionStart, games: sessionGames });
    void flush(true);
  };
  window.addEventListener('pagehide', endSession);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flush(true); });
  window.addEventListener('online', () => void flush(true));
  window.setInterval(() => void flush(), 30_000);

  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  window.addEventListener('load', () => {
    window.setTimeout(() => {
      const t = nav?.loadEventEnd || performance.now();
      if (t > 0) track('perf', { loadMs: Math.round(t) });
    }, 0);
  });
  // вибір дитини: id і група, без імені
  const announce = (p: { id: string; age_group?: string | null; class_level?: string | null } | null) => {
    if (!p || p.id === childId) return;
    childId = p.id;
    track('child_select', { childId: p.id, group: p.class_level || p.age_group || 'unknown' });
  };
  announce(useProfileStore.getState().activeProfile);
  useProfileStore.subscribe((s) => announce(s.activeProfile));
  // вхід відбувся — відправити накопичене
  useAuthStore.subscribe((s, prev) => { if (s.user && !prev.user) void flush(true); });
}

/** window.onerror, unhandledrejection, помилки картинок/звуку → подія error. */
export function installErrorCapture(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && t !== (window as unknown as HTMLElement) && (t.tagName === 'IMG' || t.tagName === 'AUDIO' || t.tagName === 'VIDEO')) {
      const src = (t as HTMLImageElement).currentSrc || (t as HTMLImageElement).src || '';
      reportError(t.tagName === 'IMG' ? 'image' : 'sound', `не завантажено: ${src.replace(/^https?:\/\/[^/]+/, '').slice(0, 200)}`);
      return;
    }
    reportError('js', e.message || 'error', e.error instanceof Error ? e.error.stack : undefined);
  }, true);
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    const msg = r instanceof Error ? r.message : String(r);
    const kind = /fetch|network|Failed to load|NetworkError/i.test(msg) ? 'network' : 'js';
    reportError(kind, msg, r instanceof Error ? r.stack : undefined);
  });
}

export function reportError(kind: EventMap['error']['kind'], message: string, stack?: string): void {
  const ctx = currentContext();
  track('error', { kind, message: message.slice(0, 300), stack: stack?.slice(0, 1500), gameId: ctx.gameId, screen: ctx.screen || window.location.pathname });
}
