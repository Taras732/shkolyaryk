# Перевірено — ніч 7

## Ніч 7 — Задачі 1–5
### Перевірено
- Задача 1: `e2e/column-fit.spec.ts` на старому коді падав на всіх 9 випадках телефона, на новому проходить (запуск о 01:22, лог ралфекса).
- Задача 2: нові випадки `tap-size.spec.ts` (`/day`, замок на `/family`) падали на старому коді (52×42, 20×20), на новому проходять. `homework.spec.ts`: «Послухати» і «＋» ≥ 44 px на обох ширинах.
- Задача 3: `npx vitest run src/games/logic-sequences/seed.test.ts` з `index.tsx` з `night-base` → 8 з 8 падають; з новим кодом зелений (рев'ю, раунд 1).
- Задача 4: `e2e/solve/uk-letters.spec.ts` на старому коді падав (4 → 3 морквинки після помилки), на новому проходить.
- Задача 5: `layout-overlap.spec.ts` для alpha-hyphen без `peek={false}` падає на обох ширинах.
### Не перевірено
- `rules-copy.test.ts` на зламаній копії правил я не запускав.

## Ніч 7 — Задача 6

### Перевірено
- `npm run e2e:solve` → 112 passed (7.1m). Туди входять `sudoku`, `magic-square`, `number-tiles` з новою перевіркою зірок.
- sudoku (1 клас): за один хід до кінця 4 морквинки. Знімки `sudoku-last-mid-{phone,tablet}.png` переглянуто.
- number-tiles (1 клас): так само, 4 морквинки при «Залишилось плиток: 2 / 12». Знімки `number-tiles-last-mid-*.png` переглянуто.
- magic-square (3 клас): за один хід до кінця 3 зірки, не 4 (причина в `decisions.md`). Знімки `magic-square-last-mid-*.png` переглянуто.
- Бот `PLAY_CLASS=<клас> npm run e2e:play` (телефон і планшет) пройшов усі класи:
  - grade4: 18 passed, 0 failed.
  - grade3: 29 passed, 1 failed (`magic-square`, телефон; гра має сценарій у `e2e/solve/`).
  - grade2: 20 passed, 6 failed (`alpha-hyphen`, `column-arithmetic`, `times-tables`; усі мають сценарій).
  - grade1: 44 passed, 16 failed (`pz-hanoi`, `pz-jugs`, `pz-lights`, `pz-river`, `sudoku`, `word-problems`, `write-digits`, `pz-path`, `pz-scales`).
  - preschool: 70 passed, 42 failed.
- Не дійшли фіналу (лог `/tmp/play-<клас>.log`, хоч на одній ширині):
  - preschool: breathing, clock-set, digit-span, en-build, en-topics, life-scenarios, math-examples, memory-pairs, pic-puzzle, pz-maze, pz-share, pz-sort, reverse-sequence, shop-coins, sink-float, slide-puzzle, syllable-words, tap-the-dot, traffic, uk-letters, whats-changed, xylophone-repeat. Без сценарію з них лише en-topics і en-build.
  - grade1: pz-hanoi, pz-jugs, pz-lights, pz-path, pz-river, pz-scales, sudoku, word-problems, write-digits. Без сценарію лише pz-scales.
  - grade2: alpha-hyphen, column-arithmetic, times-tables. grade3: magic-square. grade4: жодної. Усі зі сценарієм.
- Дійшли фіналу на обох ширинах:
  - preschool: addition, animal-sounds, animals-habitat, coloring, colors-find, command-machine, compare, counting, dress-friend, dress-weather, emotions-recognize, find-same, find-shadow, gears, heavy-kids, letters-find, letters-find-en, logic-sequences, math-compare, memory-associations, mirror, odd-one-out, plant-grow, pour-kids, pysanka, pz-heavier, recognize-digit, seasons-weather, shapes, sorting-game, syllable-build, ua-symbols, uk-syllables, water-states.
  - grade1: clock-time, en-instructions, en-reading, english-word-picture, english-words, geo-lines, geo-shapes, grammar-parts, make-problem, measures, money-basics, number-line, number-parts, number-tiles, pictograms, space-time, tens-ones, uk-reading, uk-sentences, uk-sounds, uk-words.
  - grade2: geo-2, mult-meaning, perimeter-area, reading-2, reading-speed, text-2, uk-spelling, window-ops, words-2, world-flags.
  - grade3: circle-3, continents-oceans, cube-net, data-charts, fraction-strip, fractions-compare, numbers-1000, parts-3, reading-3, remainder-eq, sentence-3, shop-time, word-parts, words-3.
  - grade4: big-numbers, cases-4, equations-4, geometry-4, motion-4, text-4, verbs-4, words-4, written-ops.
- Падіння ігор, що мають `e2e/solve/<id>.spec.ts`: бот лише тисне кнопки по черзі, головоломку так не розв'язати. Ці ігри доходять до фіналу в `e2e:solve` (112 passed).
- Ігри без сценарію, що не дійшли фіналу:
  - `en-topics` (дошкілля, обидві ширини): ціль лише звучить, бот вгадує. Кожна помилка додає повторне питання й паузу 2,4 с, за 95 с бот не встигає. Повторний прогін: 40 кліків, з них 35–36 хибних.
  - `en-build` (дошкілля): телефон дійшов до фіналу, планшет за 95 с не встиг (40 кліків, 36 хибних). Фінал досяжний.
  - `pz-scales` (1 клас, планшет): гру грають перетягуванням гир, бот лише клікає. Перетягування перевіряє `e2e/drag-games.spec.ts`.

### Не перевірено
- Що `en-topics` можна пройти до фіналу: сценарію немає, бот не встигає. Це тільки висновок із коду, а не запуск.
- Падіння бота в іграх зі сценарієм я не розбирав по одному: їх покриває `e2e:solve`, а не бот.
- sudoku, number-tiles, magic-square: що 5 зірок лише на фініші. Тест цього не міряє.
- Справжній планшет і дотик пальцем.

## Ніч 7 — Задача 7
### Перевірено
- `npm run check` → зелений. `npm test` → 1140 тестів логіки, 153 файли (було 1066).
- `npm run e2e:solve` → код виходу 0, 112 passed (7.2m).
### Не перевірено
- Справжній планшет і дотик пальцем.

## Ніч 7 — рев'ю, раунд 1
### Перевірено
- `npx playwright test --config playwright.solve.config.ts e2e/solve/uk-letters.spec.ts e2e/solve/traffic.spec.ts` → 8 passed.
- `npx playwright test e2e/column-fit.spec.ts` → 18 passed.
- `npm run check` → код виходу 0; тестів логіки 1169 (153 файли; +29 від нової звірки `isSolved` по кожному полю), браузер 1427 passed, воркер-e2e 6 passed. Лінтер: 0 помилок, 30 попереджень у файлах, яких гілка не чіпала.
### Не перевірено
- `npm run e2e:solve` повністю після правок раунду не запускав (лише uk-letters і traffic).
