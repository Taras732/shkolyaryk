# Рішення

## Задача 1: список ігор для e2e
- Що: `e2e/games.spec.ts` читає `e2e/games.generated.json`. Його пише `e2e/export-games-list.vitest.ts` (vitest, конфіг `vitest.e2e-list.config.ts`; у `src` не можна: там немає типів node) з `gamesForClass()`.
- Чому: реєстр не завантажується в Node-процесі Playwright (потрібен Vite: `import.meta.env`). Нова гра потрапляє в перевірку сама.
- Зміна в `package.json`: `npm run e2e` спершу запускає цей vitest-файл. `npm test` теж його запускає, тож json з'являється й там.
- Файл `e2e/games.generated.json` у `.gitignore`.
- Як скасувати: видалити ці файли, повернути `"e2e": "playwright test"`.

## Задача 1: час
- 600 тестів на двох ширинах: 1,5 хв. Увесь `npm run check` вкладається в 6 хв, тож `e2e:full` не потрібен, обидві ширини лишено.
- Старі 4 перевірки ігор у `smoke.spec.ts` тепер дублюються. Не видаляв: вони нічого не коштують, а правило забороняє прибирати тести.
