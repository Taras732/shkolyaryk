# Знайдено, не виправлено

## Дошкілля: кнопки менші за 44 px
- Що: у `math-compare`, `pz-heavier`, `digit-span` бот натиснув кнопку 38 px (менше за 44).
- Де: `/game/math-compare`, `/game/pz-heavier`, `/game/digit-span` (клас preschool).
- Як відтворити: `PLAY_CLASS=preschool PLAY_ONLY="math-compare|pz-heavier|digit-span" npx playwright test e2e/playthrough.spec.ts`, поле `minSide` у `test-results/playthrough.jsonl`.
- Наскільки серйозно: середньо. Не з'ясовано, чи це кнопка відповіді (тоді це помилка за планом), чи службова. Не виправляв: причину не знайшов, а без перевірки, що падає, правити не можна.

## Кнопка «Назад» у дошкільній грі 42×42 px
- Де: `src/games/shared/preschool.tsx`, `CloseButton`.
- Це не кнопка відповіді, тому за планом не виправляв. Серйозність: низька.

## Пазли `pic-puzzle` і `slide-puzzle`
- Бот їх не пройшов (36 кліків). Чи гру можна пройти руками, не перевірено. Серйозність: невідома.

## Ще 10 ігор без проходження
- `math-examples`, `english-words`, `command-machine`, `memory-pairs`, `whats-changed`, `reverse-sequence`, `life-scenarios`, `breathing`, `find-shadow`, `tap-the-dot`: бот не дійшов до фінішу за 2 хв. Потрібен розумніший бот або ручне проходження.

## 1 клас: ігри без проходження ботом
- Що: `write-digits`, `number-tiles`, `word-problems`, `en-reading`, `pz-jugs`, `pz-hanoi`, `pz-lights`, `pz-river`, `sudoku` (обидві ширини), `pz-scales` (телефон), `pz-path` (планшет) бот не пройшов за 2 хв.
- Де: `/game/<id>` (клас grade1).
- Як відтворити: `PLAY_CLASS=grade1 PLAY_ONLY="write-digits|number-tiles" npx playwright test e2e/playthrough.spec.ts`.
- Наскільки серйозно: невідомо. Це або межа бота (потрібні послідовність, малювання, перетягування), або гру неможливо пройти. Вручну не перевірено.

## 1 клас: кнопки менші за 44 px
- Що: бот натиснув елемент 40 px у `uk-reading`, `pz-scales`, 42 px у `pz-path`.
- `pz-scales` і `pz-path` (а також `pz-jugs` і дошкільний `pz-share`): це кнопки відповіді, виправлено до 44 px, перевірка `e2e/answer-size.spec.ts` (рівні 1 і 3).
- `uk-reading`: лишається. Де: `/game/uk-reading`. Як відтворити: поле `minSide` у `test-results/playthrough.jsonl`. Серйозність: середня, не з'ясовано, чи це кнопка відповіді.

## 2 клас: ігри без проходження ботом
- Що: `times-tables`, `alpha-hyphen`, `column-arithmetic` бот не пройшов за 2 хв (обидві ширини, знімка немає: тест впав за таймаутом).
- Де: `/game/<id>` (клас grade2).
- Як відтворити: `PLAY_CLASS=grade2 PLAY_ONLY="times-tables|alpha-hyphen|column-arithmetic" npx playwright test e2e/playthrough.spec.ts`.
- Наскільки серйозно: невідомо. Схоже на межу бота (ввід цифр, перенос слів), але вручну не перевірено.

## 2 клас: кнопки 40 px
- Що: у всіх 10 пройдених іграх (`mult-meaning`, `window-ops`, `geo-2`, `words-2`, `text-2`, `reading-2`, `perimeter-area`, `uk-spelling`, `reading-speed`, `world-flags`) найменший натиснутий елемент 40 px. Скрізь однаково, тож, схоже, це одна спільна кнопка в оболонці, а не кнопка відповіді.
- Як відтворити: поле `minSide` у `test-results/playthrough.jsonl` після запуску вище.
- Наскільки серйозно: середньо. Не з'ясовано, чи це кнопка відповіді. Не виправляв: без перевірки, що падає, правити не можна.

## 3 і 4 клас: `magic-square` не пройдено ботом
- Що: бот не дійшов до фінішу за 2 хв на обох ширинах, знімка немає.
- Де: `/game/magic-square` (grade3).
- Як відтворити: `PLAY_CLASS=grade3 PLAY_ONLY="magic-square" npx playwright test e2e/playthrough.spec.ts`.
- Наскільки серйозно: невідомо. Схоже на ввід чисел у клітинки, що бот не вміє; вручну не перевірено.

## Кнопка 40 px у всіх іграх: що це
- Що: у 3 і 4 класі найменший натиснутий елемент завжди 40 px. Перевірив `/game/numbers-1000`: це кнопка «Вийти» (✕) 40×40. Кнопки відповідей 171×66, кнопка «Послухати» 120×120. Кнопка «Карта екранів» (DEV) 38 px, лише для розробника.
- Висновок: це не кнопка відповіді, за планом не виправляв. Схоже, те саме було й у записах про 2 клас і 1 клас (40 px). Серйозність: низька.
