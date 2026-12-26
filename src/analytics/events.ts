/**
 * Контракт подій аналітики. Імен дітей і пошти тут немає й бути не може:
 * лише випадковий id дитини (`childId`) і id батьківського акаунта (додається при відправці).
 */
export type AuthMethod = 'email' | 'google';
export type Surface = 'browser' | 'pwa' | 'twa' | 'apk';
export type ErrorKind = 'js' | 'network' | 'sound' | 'image';

export interface EventMap {
  app_open: { device: string; os: string; surface: Surface; version: string; installId?: string };
  sign_up_start: { method: AuthMethod };
  sign_up_done: { method: AuthMethod; ok: boolean; reason?: string };
  email_confirmed: Record<string, never>;
  password_reset: { stage: 'request' | 'done'; ok: boolean; reason?: string };
  sign_in: { method: AuthMethod; ok: boolean; reason?: string };
  sign_out: { method?: AuthMethod; ok: boolean; reason?: string };
  child_select: { childId: string; group: string };
  session_start: Record<string, never>;
  session_end: { durationMs: number; games: number };
  game_start: { gameId: string; level: number; from: string };
  task_answer: { gameId: string; task: number; correct: boolean; ms: number; attempt: number };
  hint_used: { gameId: string; task: number };
  game_finish: { gameId: string; level: number; stars: number; mistakes: number; tasks: number; durationMs: number };
  game_abandon: { gameId: string; level: number; task: number };
  level_up: { gameId: string; level: number };
  skill_mastered: { skillId: string };
  topic_open: { topic: string };
  explain_view: { topic: string; seconds: number };
  error: { kind: ErrorKind; message: string; stack?: string; gameId?: string; screen?: string };
  perf: { loadMs: number };
}

export type EventName = keyof EventMap;

/** Те, що лежить у черзі й летить у базу. `id` — uuid, створений на пристрої: повтор не дає дубля. */
export interface AnalyticsEvent<N extends EventName = EventName> {
  id: string;
  name: N;
  at: string; // ISO
  childId: string | null;
  /** Акаунт, під яким подію записано; null — до входу (піде з першим акаунтом, що увійде). */
  uid?: string | null;
  props: EventMap[N];
}

/** Рядок для відправника (форма таблиці analytics_events). */
export interface EventRow {
  id: string;
  user_id: string;
  child_profile_id: string | null;
  event_name: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

/** Пакет відхилено назавжди (тип даних, обмеження таблиці): повтор не допоможе. */
export class RejectedError extends Error {
  readonly permanent = true;
}

export interface EventSender {
  /** Кидає виняток, якщо пакет не дійшов: тоді він лишається в черзі. */
  send(rows: EventRow[]): Promise<void>;
}
