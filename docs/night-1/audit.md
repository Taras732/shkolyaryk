# Підсумок ночі 1

- Пройдено ботом до фінішу на обох ширинах: 92 з 119 ігор (дошкілля 42 з 54, 1 клас 17 з 28, 2 клас 10 з 13, 3 клас 14 з 15, 4 клас 9 з 9). Решта 27 — межа бота (перетягування, пам'ять, ввід цифр), не доведені помилки.
- Помилок виправлено: 4. Кнопки відповіді менші за 44 px у `pz-path`, `pz-scales` (і «← до предмета» на рівні 3), `pz-jugs`, `pz-share`; перевірка `e2e/answer-size.spec.ts` падала до виправлення й зелена після. Перевірка відкриття всіх ігор (`e2e/games.spec.ts`, 578 перевірок: 289 пар «гра, клас» × 2 ширини) зелена.
- «Одна неправильна відповідь по дорозі» не гарантована: бот не знає правильної відповіді.

П'ять найважливіших невиправлених (деталі в found.md):
1. 27 ігор, яких бот не пройшов (пазли, судоку, `times-tables`, `column-arithmetic`, `magic-square` та ін.): їх треба пройти вручну.
2. Дошкілля: кнопки 38 px у `math-compare`, `pz-heavier`, `digit-span`: не з'ясовано, чи це кнопки відповіді.
3. `uk-reading` (1 клас): елемент 40 px, так само не з'ясовано (`pz-scales`, `pz-path` виправлено).
4. Кнопка виходу в усіх іграх 40–42 px (не кнопка відповіді, серйозність низька).
5. Бот не перевіряє правильність відповіді, тож «правильна зарахована як неправильна» не перевірена.

# Аудит ігор: дошкілля

Запуск: `PLAY_CLASS=preschool npx playwright test e2e/playthrough.spec.ts` (бот тисне кнопки по черзі, див. `e2e/playthrough.spec.ts`).

Підсумок: 42 з 54 ігор пройдено до екрана фінішу на обох ширинах; 12 не пройдено ботом (це межа бота, а не доведена помилка гри). Помилок гри виправлено: 0.

Увага: «одна неправильна відповідь по дорозі» бот гарантувати не може: він не знає правильної відповіді наперед. Тому цей пункт плану не виконано (див. decisions.md).

| Гра | Клас | Телефон 390 | Планшет 820 | Що не так | Знімок |
|---|---|---|---|---|---|
| counting | preschool | так | так |  | shots/counting-phone.png, shots/counting-tablet.png |
| addition | preschool | так | так |  | shots/addition-phone.png, shots/addition-tablet.png |
| compare | preschool | так | так |  | shots/compare-phone.png, shots/compare-tablet.png |
| pz-share | preschool | так | так | «−» 40×32 px — виправлено до 44 px | shots/pz-share-phone.png, shots/pz-share-tablet.png |
| pour-kids | preschool | так | так |  | shots/pour-kids-phone.png, shots/pour-kids-tablet.png |
| math-examples | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/math-examples-phone.png, shots/math-examples-tablet.png |
| math-compare | preschool | так | так | найменша кнопка 38 px, див. found.md | shots/math-compare-phone.png, shots/math-compare-tablet.png |
| recognize-digit | preschool | так | так |  | shots/recognize-digit-phone.png, shots/recognize-digit-tablet.png |
| uk-letters | preschool | так | так |  | shots/uk-letters-phone.png, shots/uk-letters-tablet.png |
| uk-syllables | preschool | так | так |  | shots/uk-syllables-phone.png, shots/uk-syllables-tablet.png |
| syllable-words | preschool | так | так |  | shots/syllable-words-phone.png, shots/syllable-words-tablet.png |
| letters-find | preschool | так | так |  | shots/letters-find-phone.png, shots/letters-find-tablet.png |
| syllable-build | preschool | так | так |  | shots/syllable-build-phone.png, shots/syllable-build-tablet.png |
| english-words | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/english-words-phone.png, shots/english-words-tablet.png |
| letters-find-en | preschool | так | так |  | shots/letters-find-en-phone.png, shots/letters-find-en-tablet.png |
| english-word-picture | preschool | так | так |  | shots/english-word-picture-phone.png, shots/english-word-picture-tablet.png |
| en-topics | preschool | так | так |  | shots/en-topics-phone.png, shots/en-topics-tablet.png |
| en-build | preschool | так | так |  | shots/en-build-phone.png, shots/en-build-tablet.png |
| colors-find | preschool | так | так |  | shots/colors-find-phone.png, shots/colors-find-tablet.png |
| shapes | preschool | так | так |  | shots/shapes-phone.png, shots/shapes-tablet.png |
| dress-weather | preschool | так | так |  | shots/dress-weather-phone.png, shots/dress-weather-tablet.png |
| animal-sounds | preschool | так | так |  | shots/animal-sounds-phone.png, shots/animal-sounds-tablet.png |
| dress-friend | preschool | так | так |  | shots/dress-friend-phone.png, shots/dress-friend-tablet.png |
| xylophone-repeat | preschool | так | так |  | shots/xylophone-repeat-phone.png, shots/xylophone-repeat-tablet.png |
| coloring | preschool | так | так |  | shots/coloring-phone.png, shots/coloring-tablet.png |
| pysanka | preschool | так | так |  | shots/pysanka-phone.png, shots/pysanka-tablet.png |
| water-states | preschool | так | так |  | shots/water-states-phone.png, shots/water-states-tablet.png |
| sink-float | preschool | так | так |  | shots/sink-float-phone.png, shots/sink-float-tablet.png |
| animals-habitat | preschool | так | так |  | shots/animals-habitat-phone.png, shots/animals-habitat-tablet.png |
| plant-grow | preschool | так | так |  | shots/plant-grow-phone.png, shots/plant-grow-tablet.png |
| seasons-weather | preschool | так | так |  | shots/seasons-weather-phone.png, shots/seasons-weather-tablet.png |
| gears | preschool | так | так |  | shots/gears-phone.png, shots/gears-tablet.png |
| pic-puzzle | preschool | ні | ні | бот не вміє збирати пазл; не доведено, що це помилка гри | shots/pic-puzzle-phone.png, shots/pic-puzzle-tablet.png |
| slide-puzzle | preschool | ні | ні | бот не вміє зсувати плитки; не доведено, що це помилка гри | shots/slide-puzzle-phone.png, shots/slide-puzzle-tablet.png |
| pz-sort | preschool | так | так |  | shots/pz-sort-phone.png, shots/pz-sort-tablet.png |
| pz-maze | preschool | так | так |  | shots/pz-maze-phone.png, shots/pz-maze-tablet.png |
| pz-heavier | preschool | так | так | найменша кнопка 38 px, див. found.md | shots/pz-heavier-phone.png, shots/pz-heavier-tablet.png |
| heavy-kids | preschool | так | так |  | shots/heavy-kids-phone.png, shots/heavy-kids-tablet.png |
| logic-sequences | preschool | так | так |  | shots/logic-sequences-phone.png, shots/logic-sequences-tablet.png |
| sorting-game | preschool | так | так |  | shots/sorting-game-phone.png, shots/sorting-game-tablet.png |
| command-machine | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/command-machine-phone.png, shots/command-machine-tablet.png |
| memory-pairs | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/memory-pairs-phone.png, shots/memory-pairs-tablet.png |
| whats-changed | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/whats-changed-phone.png, shots/whats-changed-tablet.png |
| digit-span | preschool | так | так | найменша кнопка 38 px, див. found.md | shots/digit-span-phone.png, shots/digit-span-tablet.png |
| reverse-sequence | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/reverse-sequence-phone.png, shots/reverse-sequence-tablet.png |
| memory-associations | preschool | так | так |  | shots/memory-associations-phone.png, shots/memory-associations-tablet.png |
| ua-symbols | preschool | так | так |  | shots/ua-symbols-phone.png, shots/ua-symbols-tablet.png |
| emotions-recognize | preschool | так | так |  | shots/emotions-recognize-phone.png, shots/emotions-recognize-tablet.png |
| life-scenarios | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/life-scenarios-phone.png, shots/life-scenarios-tablet.png |
| breathing | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/breathing-phone.png, shots/breathing-tablet.png |
| find-shadow | preschool | ні | так | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/find-shadow-phone.png, shots/find-shadow-tablet.png |
| find-same | preschool | так | так |  | shots/find-same-phone.png, shots/find-same-tablet.png |
| odd-one-out | preschool | так | так |  | shots/odd-one-out-phone.png, shots/odd-one-out-tablet.png |
| tap-the-dot | preschool | ні | ні | бот не дійшов до фінішу за 2 хв (потрібні пам'ять, послідовність чи перетягування); вручну не перевірено | shots/tap-the-dot-phone.png, shots/tap-the-dot-tablet.png |

# Аудит ігор: 1 клас

Запуск: `PLAY_CLASS=grade1 npx playwright test e2e/playthrough.spec.ts --workers=3` (ігри, яких не було в дошкіллі).

Підсумок: 17 з 28 ігор пройдено до фінішу на обох ширинах; 11 ботом не пройдено (межа бота: бот тисне кнопки по черзі, а ці ігри потребують послідовності чи перетягування). Помилок гри виправлено: 0. Бот знає лише клік без морквинки як «неправильна», тож «одна неправильна по дорозі» не гарантована.

| Гра | Клас | Телефон 390 | Планшет 820 | Що не так | Знімок |
|---|---|---|---|---|---|
| pz-scales | grade1 | ні | так | бот не дійшов до фінішу за 2 хв; вручну не перевірено; кнопки відповіді 40 px — виправлено до 44 px | shots/pz-scales-phone.png, shots/pz-scales-tablet.png |
| pz-path | grade1 | так | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено; клітинки 42 px — виправлено до 44 px | shots/pz-path-phone.png, shots/pz-path-tablet.png |
| geo-lines | grade1 | так | так |  | shots/geo-lines-phone.png, shots/geo-lines-tablet.png |
| number-parts | grade1 | так | так |  | shots/number-parts-phone.png, shots/number-parts-tablet.png |
| number-line | grade1 | так | так |  | shots/number-line-phone.png, shots/number-line-tablet.png |
| geo-shapes | grade1 | так | так |  | shots/geo-shapes-phone.png, shots/geo-shapes-tablet.png |
| tens-ones | grade1 | так | так |  | shots/tens-ones-phone.png, shots/tens-ones-tablet.png |
| pictograms | grade1 | так | так |  | shots/pictograms-phone.png, shots/pictograms-tablet.png |
| space-time | grade1 | так | так |  | shots/space-time-phone.png, shots/space-time-tablet.png |
| write-digits | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/write-digits-phone.png, shots/write-digits-tablet.png |
| make-problem | grade1 | так | так |  | shots/make-problem-phone.png, shots/make-problem-tablet.png |
| clock-time | grade1 | так | так |  | shots/clock-time-phone.png, shots/clock-time-tablet.png |
| money-basics | grade1 | так | так |  | shots/money-basics-phone.png, shots/money-basics-tablet.png |
| measures | grade1 | так | так |  | shots/measures-phone.png, shots/measures-tablet.png |
| number-tiles | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/number-tiles-phone.png, shots/number-tiles-tablet.png |
| word-problems | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/word-problems-phone.png, shots/word-problems-tablet.png |
| uk-reading | grade1 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/uk-reading-phone.png, shots/uk-reading-tablet.png |
| uk-sounds | grade1 | так | так |  | shots/uk-sounds-phone.png, shots/uk-sounds-tablet.png |
| uk-sentences | grade1 | так | так |  | shots/uk-sentences-phone.png, shots/uk-sentences-tablet.png |
| uk-words | grade1 | так | так |  | shots/uk-words-phone.png, shots/uk-words-tablet.png |
| grammar-parts | grade1 | так | так |  | shots/grammar-parts-phone.png, shots/grammar-parts-tablet.png |
| en-reading | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/en-reading-phone.png, shots/en-reading-tablet.png |
| en-instructions | grade1 | так | так |  | shots/en-instructions-phone.png, shots/en-instructions-tablet.png |
| pz-jugs | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено; «Налити/Вилити» 32–34 px — виправлено до 44 px | shots/pz-jugs-phone.png, shots/pz-jugs-tablet.png |
| pz-hanoi | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/pz-hanoi-phone.png, shots/pz-hanoi-tablet.png |
| pz-lights | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/pz-lights-phone.png, shots/pz-lights-tablet.png |
| pz-river | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/pz-river-phone.png, shots/pz-river-tablet.png |
| sudoku | grade1 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено | shots/sudoku-phone.png, shots/sudoku-tablet.png |

# Аудит ігор: 2 клас

Запуск: `PLAY_CLASS=grade2 npx playwright test e2e/playthrough.spec.ts --workers=3` (ігри, яких не було в дошкіллі та 1 класі).

Підсумок: 10 з 13 ігор пройдено до фінішу на обох ширинах; 3 ботом не пройдено (таймаут 2 хв, знімка немає). Помилок гри виправлено: 0. Найменша натиснута кнопка в усіх пройдених іграх 40 px, див. found.md.

| Гра | Клас | Телефон 390 | Планшет 820 | Що не так | Знімок |
|---|---|---|---|---|---|
| mult-meaning | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/mult-meaning-phone.png, shots/mult-meaning-tablet.png |
| window-ops | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/window-ops-phone.png, shots/window-ops-tablet.png |
| geo-2 | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/geo-2-phone.png, shots/geo-2-tablet.png |
| words-2 | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/words-2-phone.png, shots/words-2-tablet.png |
| text-2 | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/text-2-phone.png, shots/text-2-tablet.png |
| reading-2 | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/reading-2-phone.png, shots/reading-2-tablet.png |
| perimeter-area | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/perimeter-area-phone.png, shots/perimeter-area-tablet.png |
| uk-spelling | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/uk-spelling-phone.png, shots/uk-spelling-tablet.png |
| reading-speed | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/reading-speed-phone.png, shots/reading-speed-tablet.png |
| world-flags | grade2 | так | так | найменша натиснута кнопка 40 px, див. found.md | shots/world-flags-phone.png, shots/world-flags-tablet.png |
| times-tables | grade2 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено; знімка немає | |
| alpha-hyphen | grade2 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено; знімка немає | |
| column-arithmetic | grade2 | ні | ні | бот не дійшов до фінішу за 2 хв; вручну не перевірено; знімка немає | |

# Аудит ігор: 3 і 4 клас

Запуск: `PLAY_CLASS=grade3 npx playwright test e2e/playthrough.spec.ts --workers=3`, потім те саме з `grade4` (ігри, яких не було в попередніх класах).

Підсумок: 3 клас: 14 з 15 ігор пройдено на обох ширинах, `magic-square` ні. 4 клас: 9 з 9. Помилок гри виправлено: 0.

Кнопка 40 px у кожній грі: це кнопка виходу «Вийти» (✕), а не кнопка відповіді. Кнопки відповідей 171×66 px. Див. found.md.

| Гра | Клас | Телефон 390 | Планшет 820 | Що не так | Знімок |
|---|---|---|---|---|---|
| numbers-1000 | grade3 | так | так |  | shots/numbers-1000-phone.png, shots/numbers-1000-tablet.png |
| remainder-eq | grade3 | так | так |  | shots/remainder-eq-phone.png, shots/remainder-eq-tablet.png |
| shop-time | grade3 | так | так |  | shots/shop-time-phone.png, shots/shop-time-tablet.png |
| circle-3 | grade3 | так | так |  | shots/circle-3-phone.png, shots/circle-3-tablet.png |
| parts-3 | grade3 | так | так |  | shots/parts-3-phone.png, shots/parts-3-tablet.png |
| sentence-3 | grade3 | так | так |  | shots/sentence-3-phone.png, shots/sentence-3-tablet.png |
| words-3 | grade3 | так | так |  | shots/words-3-phone.png, shots/words-3-tablet.png |
| reading-3 | grade3 | так | так |  | shots/reading-3-phone.png, shots/reading-3-tablet.png |
| fraction-strip | grade3 | так | так |  | shots/fraction-strip-phone.png, shots/fraction-strip-tablet.png |
| data-charts | grade3 | так | так |  | shots/data-charts-phone.png, shots/data-charts-tablet.png |
| word-parts | grade3 | так | так |  | shots/word-parts-phone.png, shots/word-parts-tablet.png |
| fractions-compare | grade3 | так | так |  | shots/fractions-compare-phone.png, shots/fractions-compare-tablet.png |
| cube-net | grade3 | так | так |  | shots/cube-net-phone.png, shots/cube-net-tablet.png |
| magic-square | grade3 | ні | ні | тест впав за таймаутом 2 хв, знімка немає; вручну не перевірено | |
| continents-oceans | grade3 | так | так |  | shots/continents-oceans-phone.png, shots/continents-oceans-tablet.png |
| big-numbers | grade4 | так | так |  | shots/big-numbers-phone.png, shots/big-numbers-tablet.png |
| written-ops | grade4 | так | так |  | shots/written-ops-phone.png, shots/written-ops-tablet.png |
| equations-4 | grade4 | так | так |  | shots/equations-4-phone.png, shots/equations-4-tablet.png |
| motion-4 | grade4 | так | так |  | shots/motion-4-phone.png, shots/motion-4-tablet.png |
| geometry-4 | grade4 | так | так |  | shots/geometry-4-phone.png, shots/geometry-4-tablet.png |
| cases-4 | grade4 | так | так |  | shots/cases-4-phone.png, shots/cases-4-tablet.png |
| verbs-4 | grade4 | так | так |  | shots/verbs-4-phone.png, shots/verbs-4-tablet.png |
| text-4 | grade4 | так | так |  | shots/text-4-phone.png, shots/text-4-tablet.png |
| words-4 | grade4 | так | так |  | shots/words-4-phone.png, shots/words-4-tablet.png |
