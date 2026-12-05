import type { Dict, Status } from '@/games/english-words/core';
import { allWords, statusOf } from '@/games/english-words/core';
import { photoAiAllowed } from '@/stores/consent-core';

/**
 * «Що в завданні?» — клієнтська частина. Фото стискається тут (менше трафіку
 * й дешевший запит), іде на воркер `worker/homework`, відповідь — пояснення
 * завдання, кроки без готової відповіді, англійські слова.
 */

export interface HomeworkWord {
  en: string;
  ua: string;
  emoji: string;
}

export interface HomeworkExplanation {
  readable: boolean;
  subject: 'english' | 'math' | 'ukrainian' | 'other';
  task: string;
  steps: string[];
  /** Навідні запитання (новий воркер; старі відповіді без них). */
  questions?: string[];
  /** Як перевірити себе. */
  selfCheck?: string;
  words: HomeworkWord[];
}

/** Адреса воркера. Не задана — сторінка каже, що сервіс ще не підключено. */
export const HOMEWORK_API: string | undefined = import.meta.env.VITE_HOMEWORK_API;

const CODE_KEY = 'shk.homework.code';

export function loadFamilyCode(): string {
  try {
    return localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveFamilyCode(code: string): void {
  try {
    localStorage.setItem(CODE_KEY, code);
  } catch {
    // без пам'яті — код доведеться ввести ще раз
  }
}

/** Статус слова зі сторінки щодо словника дитини: нове / вчу / знаю. */
export function wordStatus(dict: Dict, en: string): Status {
  const key = en.trim().toLowerCase();
  const known = allWords(dict).find((w) => w.en === key);
  return known ? statusOf(dict.words[known.en]) : 'new';
}

export function inDictionary(dict: Dict, en: string): boolean {
  const key = en.trim().toLowerCase();
  return allWords(dict).some((w) => w.en === key);
}

/** Стиснути фото до maxSide px по довшій стороні, JPEG. Текст підручника лишається читабельним. */
export async function compressPhoto(file: File, maxSide = 1600, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality).replace(/^data:image\/jpeg;base64,/, '');
}

export type HomeworkError = 'auth' | 'consent' | 'limit' | 'image' | 'busy' | 'no_answer' | 'network' | 'server';

/** Чи можна показувати помічника: потрібен вхід і окрема згода на фото (без неї він вимкнений для родини). */
export function homeworkAccess(user: { user_metadata?: Record<string, unknown> | null } | null | undefined): 'ok' | 'no_login' | 'no_consent' {
  return !user ? 'no_login' : photoAiAllowed(user) ? 'ok' : 'no_consent';
}

/** Код помилки з відповіді воркера (статус + поле error). Чиста функція, щоб тестувати без мережі. */
export function errorFromResponse(status: number, body: { error?: string } | null): HomeworkError {
  if (status === 401) return 'auth';
  if (status === 403) return 'consent';
  if (status === 413 || status === 400) return 'image';
  if (status === 429) return body?.error === 'limit' ? 'limit' : 'busy';
  if (status === 422) return 'no_answer';
  return 'server';
}

export async function explainPhoto(image: string, accessToken: string): Promise<HomeworkExplanation> {
  if (!HOMEWORK_API) throw 'server' as HomeworkError;
  let res: Response;
  try {
    res = await fetch(HOMEWORK_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ image }),
    });
  } catch {
    throw 'network' as HomeworkError;
  }
  if (res.ok) {
    try {
      return (await res.json()) as HomeworkExplanation;
    } catch {
      throw 'server' as HomeworkError;
    }
  }
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  throw errorFromResponse(res.status, body);
}

export const ERROR_TEXT: Record<HomeworkError, string> = {
  auth: 'Потрібно увійти в акаунт ще раз. Попроси батьків.',
  consent: 'Помічник вимкнений: батьки не дозволили надсилати фото завдань..',
  limit: 'На сьогодні запитів до помічника вже досить. Завтра знову можна!',
  image: 'Фото завелике або пошкоджене. Спробуй сфотографувати ще раз.',
  busy: 'Помічник зараз зайнятий. Спробуй за хвилинку.',
  no_answer: 'Не вдалося пояснити це фото. Сфотографуй лише завдання, ближче й рівніше.',
  network: 'Немає інтернету. Перевір з’єднання.',
  server: 'Помічник тимчасово не працює.',
};
