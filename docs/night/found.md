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
