# Школярик — Project Context

Освітньо-ігровий вебзастосунок (PWA) для дітей: дошкілля та 1–4 клас, українською.
Стан на 03.12.2026. Стара версія на Expo / React Native лишилась тільки в історії git, у `.bmad/`, `prd.md` і `docs/`: **не орієнтуватись на них**.
Продуктові документи: vault, `10_Projects/Школярик/` (найсвіжіше — `Handoff_2026-10-07.md`, `Pre_Sale_Checklist.md`).

## Стек
- Vite 5 + React 18 + TypeScript strict, React Router 6, `vite-plugin-pwa`
- Zustand; вхід лише з акаунтом (пошта+пароль, Google). `shk_guest_*` у localStorage — лише старі встановлення, нових гостей не створюємо
- Supabase (вхід, профілі, прогрес); Cloudflare Worker `worker/homework` (фото-помічник, сімейна синхронізація, звіти)
- `motion`, `three` + `@react-three/fiber`, `canvas-confetti`

## Структура
```
src/App.tsx      маршрути
src/pages/       екрани: Start (/), Hub (/hub), AfterSchool, DayPlan, Family, ParentHome, GamePlayer…
src/games/<id>/  одна гра = одна тека; registry.ts — список GAMES і доступність за класом
src/games/GameShell.tsx   оболонка: раунди, зірки, фініш, «Чому?»
src/analytics/   події й помилки: контракт events.ts, черга analytics-core.ts; події гри шле GameShell (окремі ігри track не викликають); без імен і пошти
src/school/      навчальне ядро: навички, план дня, засвоєння, звіти (логіка в *-core.ts, тести поруч)
src/rules/       уроки «Правило» · src/pets/ друг-звірятко · src/stores/ профіль і вхід
worker/homework/ окремий пакет зі своїм package.json
e2e/             перевірки в браузері (Playwright)
e2e/solve/       сценарії-розв'язувачі: одна гра = <id>.spec.ts (спільні: intro-sizes, helpers.ts, touch.ts, tubes.ts, traffic-rules.ts); знімки посеред гри пише в docs/night/shots/
                 ядро гри, що тягне .json (напр. pz-sort/core), Playwright не завантажить: копія логіки поруч, звірка в тесті гри (tubes.ts ↔ src/games/pz-sort/tubes-copy.test.ts, traffic-rules.ts ↔ src/games/traffic/rules-copy.test.ts)
```

## Команди
```bash
npm run check    # усе разом: типи, лінтер, тести, браузер. Зелене перед кожним комітом
npm run dev      # http://localhost:3000
npm test         # лише тести логіки
npm run test:worker # тести воркера worker/homework (входить у check)
npm run e2e      # лише браузер: телефон 390×844 і планшет 820×1180
npm run e2e:play # бот проходить ігри до фінішу: PLAY_CLASS=preschool|grade1..4, PLAY_ONLY='id1|id2', PLAY_LEVEL=2|3 (знімки й play.jsonl у test-results-play/). Не входить у check
npm run e2e:solve # сценарії e2e/solve/: гра проходить рівень 1 до фінішу на обох ширинах; рівні 2–3 — levels.spec.ts (LEVELS_ALL=1 — решта класів). Не входить у check
npm run build
```
- Для `check` `.env` не потрібен: тести мають власні заглушки й не ходять у справжню базу.
- Прогони паралельно: `PW_PORT=4174` — свій порт, збірка й тека результатів (типово 4173).
- Браузер для `e2e` на новій машині: `npx playwright install chromium`. Для `test:worker` — `npm --prefix worker/homework install`.
- Воркер: усі шляхи — `Authorization: Bearer <токен акаунта Supabase>` (ES256 через JWKS з `SUPABASE_URL`; HS256 лише із секретом `SUPABASE_JWT_SECRET`), без токена 401. `/explain` ще й згода на фото і ліміт `DAILY_LIMIT` (типово 10) на акаунт за добу. Дані в KV окремо для кожного акаунта (`sync:v1:<sub>`, `kids:<sub>`, `day:<sub>:…`). Telegram-звіт лише для `TG_REPORT_ACCOUNT`; `LEGACY_FAMILY_ACCOUNT` одноразово отримує старий `sync:v1`. `X-Family-Code`/`FAMILY_CODE` застарілі. Клієнт бере заголовок з `workerAuthHeaders()` (`src/school/worker-auth.ts`); без сесії запит не йде.
- e2e кабінету з воркером (`homework.spec.ts`, `family-isolation.spec.ts`) у звичайному `e2e` пропускаються (потрібна збірка з адресою воркера); їх окремо жене `npm run e2e:worker`, він входить у `check`. `erase-sync.spec.ts` іде в обох: без воркера й з ним.
- Список ігор для e2e пише `e2e/export-games-list.vitest.ts` у `e2e/games.generated.json` (у .gitignore): Playwright не вміє завантажити реєстр. Тому запускати через `npm run e2e` / `e2e:play` / `e2e:solve`, а не голим `npx playwright test`.
- `e2e` (а з ним `check`) перевіряє: кожна кнопка гри цілком на екрані, поле ігор зі вступом після «старт» (`buttons-in-screen.spec.ts`), перетягування (`drag-games.spec.ts`), кнопки на `/parents`, `/family` (і відкритий замок батьків), `/after-school`, `/homework`, `/day` не менші за 44 px (`tap-size.spec.ts`), «Перевірити» у `column-arithmetic` на екрані без прокрутки, 2–4 клас, рівні 1–3 (`column-fit.spec.ts`). `old-screens.spec.ts` перезаписує знімки `docs/night/shots/old-*-after.png` (`SHOT_SUFFIX=before` — знімки «було»).
- Як відкрити застосунок за дитину без входу — `asChild()` в `e2e/app.ts`; гра за адресою `/game/<id>`.
- На localhost у грі є перемикач рівня складності 1/2/3 (у грі з `topLevel: 4` — ще 4).

## Правила коду
- Аліас `@/*` → `src/*`
- Мова інтерфейсу українська, тексти прямо в коді (i18n немає)
- Чисту логіку виносити з React у `*-core.ts` і тестувати
- Гра має підтримувати заявлені `levels` і класи в `AVAILABLE_BY_CLASS`
- У перевірках і прикладах не використовувати справжні імена дітей і `.family-code`
- Перетягування: `useDrag` (`src/games/shared/drag.tsx`), місця скидання `data-drop="…"`, дотик лишається запасним способом
- Емодзі-слово на картинці — через `Pic` (`shared/pic.tsx`, 🌺 малюється як мак); зірки прогресу поля — `useBoardProgress` + `fiveOf`; гра з одним полем-раундом задає `starRounds` у `LevelData` (3 зірки — помилок до половини `starRounds`, 2 — до `starRounds`)
- Поле гри з `zoom` (index.css, `.kids[data-game=…]`) — розміри у `vw` ділити на zoom, інакше на телефоні край поля за екраном. Старі екрани на планшеті — клас `.tab-zoom`

- Видалення дитини чи акаунта: намір у `shk.erase.queue.v1`, далі пристрій, база (`delete_child`, міграція 0007), воркер (`/child/delete`); код `src/school/erase-queue.ts`, що де лежить — `docs/night/delete-map-9.md`
- Новий ключ localStorage одразу вписати в `src/school/storage-keys.ts` (тест не пропустить), нову таблицю з даними дитини — у каскад від `profiles`
- Числа в завданнях за віком тримає `src/games/generators.test.ts`; свідомий виняток — рядок у `OWNER` там же

## Межі
- Прод, `scripts/deploy-dev.sh`, міграції `supabase/`, викатка воркера — лише зі згоди Тараса
- `secrets/`, `.env`, `.family-code` не читати й не змінювати

## Anti-monotony Pattern

Генератори завдань дають різноманіття в межах раунду:

1. **Зміст:** брати тему на раунд і міняти предмет у кожному завданні, а не один зашитий предмет.
2. **Без повторів:** цілі й предмети в раунді не повторюються (відстежувати використані).
3. **Баланс режимів:** суміш знаків чи механік гарантована наперед і перемішана, а не випадкова щоразу.
   ```typescript
   const ops: ExprOp[] = ['+', '+', '−', '−', randomPick(['+', '−'])];
   const opSeq = shuffle(ops);
   ```
4. **Набори:** список наборів перемішати один раз і брати за номером завдання.
5. **Зерно:** не зашивати сталий seed. Генератор із власним rng бере `seed = freshSeed()` (`src/games/seed.ts`) останнім параметром; тест поруч (`seed.test.ts`) передає своє зерно.

Перевірка: 5 раундів кожної гри, різноманіття за шкалою 1–5; нижче 4 — переробити.
