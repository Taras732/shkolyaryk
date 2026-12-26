import { useEffect } from 'react';
import { hasUkAudio, sayUk } from './uk-audio';
import rows from './uk-instructions.json';

/**
 * Озвучка умови для ігор без власного `say`: текст завдання → готовий файл.
 * Таблиця: [текст або ^регулярка, ключ, що записано]. Файли — scripts/gen-uk-instructions.py.
 */
export function instructionFor(text: string): { key: string; say: string } | undefined {
  const row = rows.find(([m]) => m !== '' && (m.startsWith('^') ? new RegExp(m).test(text) : m === text));
  return row && { key: row[1], say: row[2] };
}

const heard = new Map<string, number>();
/** Те саме запитання само звучить лише раз за кілька хвилин — інакше в грі з однаковою умовою це зациклення. */
export function firstTime(key: string, now = Date.now()): boolean {
  const fresh = now - (heard.get(key) ?? -Infinity) > 180_000;
  heard.set(key, now);
  return fresh;
}

/** `own` є — гра озвучує себе сама. Немає — озвучка з таблиці, звучить на старті й при зміні умови. */
export function useInstruction(text: unknown, own?: (again?: boolean) => void): ((again?: boolean) => void) | undefined {
  const found = !own && typeof text === 'string' ? instructionFor(text) : undefined;
  const ready = found && hasUkAudio(found.key) ? found : undefined;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => { if (firstTime(ready.key)) sayUk(ready.key, ready.say); }, 300);
    return () => window.clearTimeout(t);
  }, [ready?.key]);
  return own ?? (ready ? () => sayUk(ready.key, ready.say) : undefined);
}
