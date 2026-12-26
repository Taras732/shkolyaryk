/**
 * Тексти помилок входу українською. У `reason` — короткий код для аналітики:
 * сам текст помилки може містити пошту, тому в події він не йде.
 */
export interface AuthProblem {
  text: string;
  reason: string;
}

const RULES: Array<[RegExp, AuthProblem]> = [
  [/invalid login credentials/i, { reason: 'bad_credentials', text: 'Пошта або пароль не підходять. Перевір і спробуй ще раз.' }],
  [/email not confirmed/i, { reason: 'not_confirmed', text: 'Пошту ще не підтверджено. Відкрий лист від нас і натисни посилання.' }],
  [/already registered|already been registered|user_already_exists/i, { reason: 'exists', text: 'Такий акаунт уже є. Спробуй увійти або відновити пароль.' }],
  [/at least \d+ characters|weak.?password|password.*short/i, { reason: 'weak_password', text: 'Пароль закороткий. Потрібно щонайменше 6 символів.' }],
  [/same as the old|different from the old/i, { reason: 'same_password', text: 'Новий пароль має відрізнятися від старого.' }],
  [/invalid format|valid email|email address.*invalid/i, { reason: 'bad_email', text: 'Схоже, пошта написана з помилкою. Перевір адресу.' }],
  [/rate limit|only request this after|too many/i, { reason: 'rate_limit', text: 'Забагато спроб. Зачекай хвилинку й спробуй знову.' }],
  [/failed to fetch|network|load failed|fetch/i, { reason: 'network', text: 'Немає звʼязку з інтернетом. Перевір мережу й спробуй знову.' }],
  [/session.*missing|not authenticated|jwt|expired/i, { reason: 'session', text: 'Посилання застаріло. Запроси нове на екрані входу.' }],
];

export function describeAuthError(message: string | undefined | null): AuthProblem {
  const m = message ?? '';
  for (const [re, p] of RULES) if (re.test(m)) return p;
  return { reason: 'other', text: 'Не вийшло. Спробуй ще раз трохи пізніше.' };
}

export function validEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}
