# Озвучка: чого немає (ніч 5)

Як збирали: тест-скрипт (разовий, не в репо) генерував раунди всіх 123 ігор на всіх класах і складностях, брав тексти завдань і звіряв з `uk-instructions.json` та `uk-audio-manifest.ts`. Сталі фрази, що зашиті в компонентах, зібрані пошуком по коду. Нових записів не створювали (мережі немає).

Позначки: НЕМАЄ — фрази немає в таблиці або немає файлу. Є в таблиці — файл існує, але чи грає він у цій грі, перевірити на слух не вдалось.

## Сталі фрази без запису
- pz-scales: «Гирі можна класти на будь-яку шальку — навіть до предмета!»
- money-basics: «Що дешевше?», «Що дорожче?»
- measures: «Що тепліше?»
- perimeter-area: «Яка площа цієї фігури?»
- cube-net: «Склади куб подумки: яка грань опиниться навпроти?»
- en-reading: «Що починається з цієї букви?»
- seasons-weather: «Яка зараз погода?», «Яка це пора року?»
- pz-hanoi: «Переклади всі кільця на іншу паличку. Велике на мале — не можна!»
- pz-lights: «Кожне натискання перемикає лампу і сусідні. Вимкни всі!»
- pz-heavier: «Хто важчий?»
- command-machine: «Виконай команди по черзі — що вийде в кінці?»
- continents-oceans: «Який океан найбільший?», «На якому материку розташована Україна?» (і решта запитань гри)
- Вступи «Куди крутиться?» (gears), «Склади куб подумки» (cube-net), «Карта настрою» (emotions-recognize): тексти правил без запису.

## Тексти, що змінюються (записати наперед не можна)
Числа й імена різні щоразу, потрібен голос пристрою або шаблони з числами окремими файлами.
- word-problems, make-problem, remainder-eq, shop-time, motion-4: задачі зі змінними числами.
- reading-speed, grammar-parts, uk-sentences, text-2, text-4, reading-2, reading-3: речення й оповідання для читання.
- numbers-1000, circle-3, parts-3, sentence-3, words-3, word-parts, data-charts: запитання з підставленим числом чи словом.
- life-scenarios: ситуації й варіанти відповідей.
- uk-spelling: підказки «після ч ь не пишемо» тощо.

## Ігри без жодної озвучки в коді
pz-scales, pz-path, math-examples, times-tables, math-compare, column-arithmetic, fractions-compare, clock-time, money-basics, measures, word-problems, perimeter-area, cube-net, uk-spelling, reading-speed, grammar-parts, en-reading, en-instructions, english-word-picture, seasons-weather, pz-jugs, pz-hanoi, pz-lights, pz-heavier, pz-river, logic-sequences, magic-square, command-machine, memory-pairs, world-flags, continents-oceans, life-scenarios, find-shadow.
Частина з них бере озвучку з таблиці через спільні оболонки (`shared/ui.tsx`, `shared/preschool.tsx`); це не перевірено на слух.

## Що робити далі
Записати фрази з розділу «Сталі фрази» голосом Катерини Потапенко: додати рядки в `uk-instructions.json` і запустити `scripts/gen-uk-instructions.py` (потрібні мережа, edge-tts, ffmpeg).
