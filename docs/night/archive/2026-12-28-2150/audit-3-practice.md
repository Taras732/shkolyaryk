# Аудит 3: практика з поясненням за навичками

Джерело: граф `src/school/skills-math.ts` і `skills-language.ts`, мапа `gameSkills` у `src/games/registry.ts` (усі класи й складності), `explain` у грі, уроки `src/rules`. Дані зібрано тимчасовим тестом, який не лишився в репозиторії.

## Підсумок
- Навичок у графі: 211.
- Є гра з «Чому так?» або урок-правило: 168.
- Лише гра, без пояснення: 26.
- Жодна гра не тренує навичку: 17.
- Ігор з «Чому так?»: 46 із 119.
- Навичок з уроком-правилом: 5.

## L0

| Навичка | Ігри | «Чому так?» | Урок-правило | Висновок |
|---|---|---|---|---|
| Лічба один-до-одного (дотик і називання) (`math.count.l0.one-to-one`) | — | немає | немає | немає практики |
| Лічба вперед у межах 5 (`math.count.l0.forward-1-5`) | counting | немає | немає | лише гра |
| Розпізнавання цифр 1–5 (`math.count.l0.digits-1-5`) | recognize-digit | немає | немає | лише гра |
| Порівняння кількості (більше/менше/порівну) (`math.count.l0.compare-qty`) | compare | немає | немає | лише гра |
| Довгий/короткий (порівняння на око) (`math.measure.l0.long-short`) | — | немає | немає | немає практики |
| Великий/малий (порівняння розміру) (`math.measure.l0.big-small`) | — | немає | немає | немає практики |
| Основні кольори (`math.geom.l0.colors`) | — | немає | немає | немає практики |
| Форми: круг, квадрат, трикутник (`math.geom.l0.shapes-basic`) | — | немає | немає | немає практики |
| Сортування за формою і кольором (`math.geom.l0.shape-sort`) | — | немає | немає | немає практики |
| Групування предметів за спільною ознакою (`math.data.l0.sort-group`) | — | немає | немає | немає практики |
| Розпізнавання рими на слух (`language.sounds.l0.rhyme-awareness`) | — | немає | немає | немає практики |
| Поділ слова на склади оплесками (на слух) (`language.sounds.l0.syllable-clap`) | — | немає | немає | немає практики |
| Виділення першого звука в слові (на слух) (`language.sounds.l0.first-sound`) | — | немає | немає | немає практики |
| Називання предметів і дій (розширення активного словника) (`language.word.l0.vocabulary-objects`) | — | немає | немає | немає практики |
| Узагальнювальні слова (посуд, одяг, іграшки, тварини) (`language.word.l0.generalize-words`) | — | немає | немає | немає практики |
| Відповідь повним реченням на запитання дорослого (`language.text.l0.full-sentence-answer`) | — | немає | немає | немає практики |
| Переказ за картинкою (2–3 речення) (`language.text.l0.retell-picture`) | — | немає | немає | немає практики |
| Розуміння прослуханої казки чи оповідання (`language.reading.l0.listen-comprehend`) | — | немає | немає | немає практики |
| Орієнтація в книзі (обкладинка, сторінки, ілюстрації) (`language.reading.l0.book-orientation`) | — | немає | немає | немає практики |

## L1

| Навичка | Ігри | «Чому так?» | Урок-правило | Висновок |
|---|---|---|---|---|
| Пряма й зворотна лічба в межах 10 (`math.count.l1.forward-back-1-10`) | counting, number-line | number-line | немає | є пояснення |
| Написання цифр 0–9 (`math.count.l1.numeral-writing`) | write-digits, recognize-digit | write-digits | немає | є пояснення |
| Порядкова лічба (перший–десятий) (`math.count.l1.ordinal-1-10`) | number-line | number-line | немає | є пояснення |
| Склад числа 10 (`math.count.l1.compose-10`) | addition, number-parts, number-tiles | number-parts | немає | є пояснення |
| Сусідні числа (попереднє/наступне) (`math.count.l1.neighbors`) | number-line | number-line | немає | є пояснення |
| Нумерація 11–20, розряди (десяток і одиниці) (`math.count.l1.numbers-11-20`) | tens-ones | tens-ones | немає | є пояснення |
| Порівняння чисел у межах 20 (`math.count.l1.compare-numbers-20`) | compare, math-compare | math-compare | немає | є пояснення |
| Додавання/віднімання в межах 10 на предметах (`math.ops.l1.add-sub-objects-10`) | addition | немає | немає | лише гра |
| Склад чисел другого десятка (10+n) (`math.ops.l1.compose-decompose-20`) | tens-ones | tens-ones | немає | є пояснення |
| Додавання/віднімання на основі нумерації (10 + 3, 15 − 5) (`math.ops.l1.add-sub-no-carry-20`) | math-examples | math-examples | немає | є пояснення |
| Прості сюжетні задачі на + і − (`math.ops.l1.word-problems-simple`) | make-problem, word-problems | make-problem, word-problems | немає | є пояснення |
| Порівняння довжини накладанням і на око (`math.measure.l1.length-compare`) | space-time | space-time | немає | є пояснення |
| Просторові й часові поняття (зверху/знизу, вчора/сьогодні/завтра) (`math.measure.l1.space-time`) | space-time | space-time | немає | є пояснення |
| Ознайомлення з одиницями вимірювання (см, кг, хв) (`math.measure.l1.measure-intro`) | measures | немає | немає | лише гра |
| Плоскі фігури: трикутник, чотирикутник, квадрат, круг (`math.geom.l1.flat-shapes`) | geo-shapes | geo-shapes | немає | є пояснення |
| Просторові фігури: куб, куля, циліндр, конус, піраміда (`math.geom.l1.spatial-shapes`) | geo-shapes, cube-net | geo-shapes | немає | є пояснення |
| Властивості фігур: кути і сторони (ознайомлення) (`math.geom.l1.shape-properties`) | geo-shapes | geo-shapes | немає | є пояснення |
| Прості таблиці й піктограми (читання) (`math.data.l1.simple-charts`) | pictograms | pictograms | немає | є пояснення |
| Числовий промінь: місце числа, пропущене число (`math.count.l1.number-line`) | number-line | number-line | немає | є пояснення |
| Парні й непарні числа (лічба парами) (`math.count.l1.even-odd`) | number-line | number-line | немає | є пояснення |
| Додавання й віднімання одноцифрових чисел у межах 10 (`math.ops.l1.add-sub-10`) | math-examples | math-examples | немає | є пояснення |
| На скільки більше / менше; збільшити й зменшити на кілька одиниць (`math.ops.l1.more-less-by`) | pictograms, word-problems | pictograms, word-problems | немає | є пояснення |
| Невідомий доданок (`math.ops.l1.unknown-addend`) | number-parts | number-parts | немає | є пояснення |
| Вирази на 1–2 дії; рівності й нерівності (<, >, =) (`math.ops.l1.expressions`) | math-compare | math-compare | немає | є пояснення |
| Складає прості сюжетні задачі сам (`math.ops.l1.compose-problems`) | make-problem | make-problem | немає | є пояснення |
| Місткість: літр — л (`math.measure.l1.capacity-litre`) | measures | немає | немає | лише гра |
| Годинник у межах цілих годин; календар (`math.measure.l1.clock-hours`) | clock-time | clock-time | немає | є пояснення |
| Гроші в грі: гривня (грн), копійка (к.) (`math.measure.l1.money-play`) | money-basics | немає | немає | лише гра |
| Точка, пряма, промінь, відрізок, ламана (`math.geom.l1.lines`) | geo-lines | geo-lines | немає | є пояснення |
| Вимірює відрізок і креслить відрізок заданої довжини (`math.geom.l1.segment-measure`) | geo-lines | geo-lines | немає | є пояснення |
| Числа 11–100: десятки й одиниці двоцифрового числа (`math.count.l1.numbers-100`) | tens-ones | tens-ones | немає | є пояснення |
| Порівняння чисел у межах 100 (`math.count.l1.compare-100`) | math-compare, tens-ones | math-compare, tens-ones | немає | є пояснення |
| Довжина: см, дм, м — короткі позначення, вимірювання (`math.measure.l1.length-units`) | measures | немає | немає | лише гра |
| Маса: кілограм — кг (`math.measure.l1.mass-units`) | measures | немає | немає | лише гра |
| Голосні і приголосні звуки (розрізнення) (`language.sounds.l1.vowels-consonants`) | uk-letters, uk-sounds | uk-sounds | немає | є пояснення |
| Тверді і мʼякі приголосні звуки (`language.sounds.l1.hard-soft-consonants`) | uk-sounds | uk-sounds | немає | є пояснення |
| Відповідність звука і букви (позначення звуків буквами) (`language.sounds.l1.letter-sound-match`) | uk-letters | немає | немає | лише гра |
| Алфавітні назви букв (`language.sounds.l1.alphabet`) | uk-letters | немає | немає | лише гра |
| Поділ слова на склади за голосними буквами (`language.sounds.l1.syllable-division`) | uk-syllables | немає | немає | лише гра |
| Наголос у слові (визначення наголошеного складу) (`language.sounds.l1.stress`) | uk-sounds | uk-sounds | немає | є пояснення |
| Читання складів (`language.reading.l1.syllable-reading`) | uk-syllables | немає | немає | лише гра |
| Читання слів (`language.reading.l1.word-reading`) | syllable-build | немає | немає | лише гра |
| Читання речень і коротких текстів (`language.reading.l1.sentence-reading`) | uk-reading | немає | немає | лише гра |
| Відповіді на запитання за простим текстом (`language.reading.l1.comprehension-simple`) | uk-reading | немає | немає | лише гра |
| Розрізнення слова і речення (`language.word.l1.word-vs-sentence`) | uk-sentences | uk-sentences | немає | є пояснення |
| Складання простого речення зі слів (`language.text.l1.simple-sentence`) | uk-sentences | uk-sentences | немає | є пояснення |
| Велика літера на початку речення (`language.orth.l1.capital-sentence-start`) | uk-sentences | uk-sentences | немає | є пояснення |
| Розповідні, питальні, окличні речення: інтонація і знак у кінці (`language.orth.l1.end-punctuation`) | uk-sentences | uk-sentences | немає | є пояснення |
| Велика літера в іменах людей і кличках тварин (`language.orth.l1.capital-names`) | uk-sentences | uk-sentences | language.capital-letter | є пояснення |
| Заміна одного звука змінює слово (кіт — кит) (`language.sounds.l1.sound-change-word`) | uk-words | uk-words | немає | є пояснення |
| Слова-назви предметів, ознак, дій, чисел: хто? що? який? що робить? скільки? (`language.word.l1.word-questions`) | grammar-parts | grammar-parts | немає | є пояснення |
| Кількість слів у реченні (1–4); доповнити речення словом (`language.text.l1.words-in-sentence`) | uk-sentences | uk-sentences | немає | є пояснення |
| Дзвінкі й глухі приголосні: розрізнення і вимова (`language.sounds.l1.voiced-voiceless`) | uk-sounds | uk-sounds | немає | є пояснення |
| Близькі й протилежні за значенням слова (`language.word.l1.synonyms-antonyms`) | uk-words | uk-words | немає | є пояснення |
| Слова, що мають кілька значень (`language.word.l1.multiple-meaning`) | uk-words | uk-words | немає | є пояснення |

## L2

| Навичка | Ігри | «Чому так?» | Урок-правило | Висновок |
|---|---|---|---|---|
| Додавання/віднімання з переходом через десяток (межа 20) (`math.ops.l2.add-sub-carry-20`) | math-examples | math-examples | math.through-ten | є пояснення |
| Додавання/віднімання без переходу через розряд до 100 (`math.ops.l2.add-sub-no-carry-100`) | math-examples | math-examples | немає | є пояснення |
| Додавання/віднімання з переходом через розряд до 100 (`math.ops.l2.add-sub-carry-100`) | math-examples, column-arithmetic | math-examples | немає | є пояснення |
| Сутність множення й ділення; таблиці на 2 і 3 (`math.ops.l2.mult-table-2-3`) | math-examples, times-tables, mult-meaning | math-examples, mult-meaning | немає | є пояснення |
| Табличне ділення на 2 і 3 (`math.ops.l2.division-table`) | math-examples, times-tables | math-examples | немає | є пояснення |
| Текстові задачі на 4 дії в межах 100 (`math.ops.l2.word-problems-100`) | word-problems | word-problems | немає | є пояснення |
| Час: години, хвилини, доба, тиждень (`math.measure.l2.time-units`) | clock-time | clock-time | немає | є пояснення |
| Периметр многокутника (`math.measure.l2.perimeter`) | perimeter-area | немає | немає | лише гра |
| Класифікація многокутників за кількістю сторін (`math.geom.l2.polygon-classify`) | geo-2 | geo-2 | немає | є пояснення |
| Таблиці, схеми, лінійні діаграми (читання) (`math.data.l2.charts`) | pictograms | pictograms | немає | є пояснення |
| Множення й ділення з 0 і 1; ділити на 0 не можна (`math.ops.l2.mult-special-0-1`) | mult-meaning | mult-meaning | немає | є пояснення |
| У скільки разів більше / менше (`math.ops.l2.times-more-less`) | mult-meaning, word-problems | mult-meaning, word-problems | немає | є пояснення |
| Розрядний склад: 47 = 40 + 7 (`math.count.l2.place-value-sum`) | tens-ones | tens-ones | немає | є пояснення |
| Невідомий зменшуваний і відʼємник (`math.ops.l2.unknown-component-sub`) | window-ops | window-ops | немає | є пояснення |
| Невідомий множник, ділене, дільник (`math.ops.l2.unknown-component-mult`) | mult-meaning | mult-meaning | немає | є пояснення |
| Переставний закон; звʼязок множення й ділення; назви компонентів (`math.ops.l2.mult-laws`) | mult-meaning | mult-meaning | немає | є пояснення |
| Прогноз результату й перевірка обчислень (`math.ops.l2.estimate-check`) | window-ops, column-arithmetic | window-ops | немає | є пояснення |
| Буквені вирази; порівняння виразів (<, >, =) (`math.ops.l2.letter-expressions`) | math-compare | math-compare | немає | є пояснення |
| Складені задачі: модель, достатність даних (`math.ops.l2.compound-problems`) | word-problems | word-problems | немає | є пояснення |
| Мм, см, дм, м; кг; співвідношення одиниць (`math.measure.l2.units-convert`) | measures | немає | немає | лише гра |
| Довжина ламаної (`math.measure.l2.polyline-length`) | geo-2 | geo-2 | немає | є пояснення |
| Купівля і решта: грн і к. (`math.measure.l2.money-shop`) | money-basics | немає | немає | лише гра |
| Круг і коло (`math.geom.l2.circle-vs-disc`) | geo-2 | geo-2 | немає | є пояснення |
| Прямокутник і квадрат у клітинку (`math.geom.l2.grid-rectangle`) | geo-2 | geo-2 | немає | є пояснення |
| Порядок дій у виразах з дужками (`math.ops.l2.order-of-operations`) | math-compare, window-ops | math-compare, window-ops | math.order-of-operations | є пояснення |
| Букви а, у після шиплячих (ча, ща, чу, щу) (`language.orth.l2.after-sibilants`) | uk-spelling | uk-spelling | language.cha-shcha | є пояснення |
| Мʼякий знак для позначення мʼякості приголосних (`language.orth.l2.soft-sign`) | uk-spelling | uk-spelling | немає | є пояснення |
| Велика літера в географічних назвах (міста, села, річки, країни) (`language.orth.l2.capital-geo-names`) | uk-spelling | uk-spelling | language.capital-letter | є пояснення |
| Іменник: назва предмета (ознайомлення) (`language.word.l2.noun-intro`) | grammar-parts | grammar-parts | немає | є пояснення |
| Прикметник: ознака предмета (ознайомлення) (`language.word.l2.adjective-intro`) | grammar-parts | grammar-parts | немає | є пояснення |
| Дієслово: дія предмета (ознайомлення) (`language.word.l2.verb-intro`) | grammar-parts | grammar-parts | немає | є пояснення |
| Види речень за метою висловлювання: розповідне, питальне, спонукальне (`language.text.l2.sentence-types-purpose`) | text-2 | text-2 | немає | є пояснення |
| Текст: заголовок і тема (`language.text.l2.title-topic`) | text-2 | text-2 | немає | є пояснення |
| Свідоме й правильне читання вголос (`language.reading.l2.fluent-reading`) | uk-reading, reading-speed | немає | немає | лише гра |
| Переказ прочитаного тексту за питаннями (`language.reading.l2.retell-text`) | reading-2 | reading-2 | немає | є пояснення |
| Дзвінкі приголосні в кінці слова й перед глухим (`language.sounds.l2.voiced-final`) | uk-spelling | uk-spelling | немає | є пояснення |
| Перенос слів складами (`language.orth.l2.hyphenation`) | alpha-hyphen | alpha-hyphen | немає | є пояснення |
| Розташувати 5–6 слів за алфавітом (`language.word.l2.alphabet-order`) | alpha-hyphen | alpha-hyphen | немає | є пояснення |
| Один — багато: змінювання слів за числами (`language.word.l2.plural`) | words-2 | words-2 | немає | є пояснення |
| Читання мовчки (`language.reading.l2.silent-reading`) | uk-reading | немає | немає | лише гра |
| Пряме й переносне значення; слово з контексту (`language.reading.l2.word-meaning`) | reading-2 | reading-2 | немає | є пояснення |
| Казка, вірш, оповідання; художній і нехудожній текст (`language.reading.l2.genres`) | reading-2 | reading-2 | немає | є пояснення |
| Книжка: обкладинка, титул, зміст (`language.reading.l2.book-parts`) | reading-2 | reading-2 | немає | є пояснення |
| Персонажі, головний герой, порядок подій (`language.reading.l2.characters-events`) | uk-reading | немає | немає | лише гра |
| Зачин, основна частина, кінцівка (`language.reading.l2.text-parts`) | text-2 | text-2 | немає | є пояснення |
| Таблиця й схема в тексті (`language.reading.l2.graphic-info`) | reading-2 | reading-2 | немає | є пояснення |
| Наголос змінює значення (замок — замок) (`language.word.l2.stress-meaning`) | words-2 | words-2 | немає | є пояснення |
| Словосполучення: іменник + прикметник, числівник + іменник (`language.word.l2.phrases`) | words-2 | words-2 | немає | є пояснення |
| Групи слів за значенням і питаннями (`language.word.l2.word-groups`) | words-2 | words-2 | немає | є пояснення |
| Службові слова пишемо окремо (`language.word.l2.function-words`) | words-2 | words-2 | немає | є пояснення |
| Поширити речення; речення за малюнком (`language.text.l2.extend-sentence`) | text-2 | text-2 | немає | є пояснення |
| Текст-розповідь і текст-опис (`language.text.l2.text-types`) | text-2 | text-2 | немає | є пояснення |
| Текст з 3–4 речень: порядок, без повторів (`language.text.l2.compose-text`) | text-2 | text-2 | немає | є пояснення |
| Апостроф: вимова і запис (`language.orth.l2.apostrophe`) | alpha-hyphen, uk-spelling | alpha-hyphen, uk-spelling | немає | є пояснення |
| Числівник (ознайомлення) (`language.word.l2.numeral-intro`) | words-2 | words-2 | немає | є пояснення |

## L3

| Навичка | Ігри | «Чому так?» | Урок-правило | Висновок |
|---|---|---|---|---|
| Табличне множення на 4–9 (`math.ops.l3.mult-table-4-9`) | math-examples, times-tables | math-examples | немає | є пояснення |
| Нумерація в межах 1000, розряди (сотні/десятки/одиниці) (`math.count.l3.numbers-1000`) | numbers-1000 | numbers-1000 | немає | є пояснення |
| Порівняння й впорядкування чисел до 1000 (`math.count.l3.compare-1000`) | numbers-1000 | numbers-1000 | немає | є пояснення |
| Письмове додавання/віднімання в межах 1000 (`math.ops.l3.add-sub-1000`) | math-examples, column-arithmetic | math-examples | немає | є пояснення |
| Рівняння з одним невідомим (на +/-, ×/÷) (`math.ops.l3.equations-simple`) | remainder-eq | remainder-eq | немає | є пояснення |
| Дроби: частина від цілого (ознайомлення) (`math.ops.l3.fractions-part-whole`) | fraction-strip, fractions-compare | fraction-strip | немає | є пояснення |
| Текстові задачі на 2–3 дії в межах 1000 (`math.ops.l3.word-problems-1000`) | word-problems | word-problems | немає | є пояснення |
| Перетворення іменованих чисел (довжина/маса/час) (`math.measure.l3.named-numbers-convert`) | measures | немає | немає | лише гра |
| Гроші: гривні й копійки, дії з грошима (`math.measure.l3.money`) | money-basics | немає | немає | лише гра |
| Лінійні діаграми і аналіз таблиць даних (`math.data.l3.line-charts`) | data-charts | data-charts | немає | є пояснення |
| Позатабличне множення й ділення в межах 100; ×/÷ на 10 (`math.ops.l3.mult-div-nontable-100`) | numbers-1000 | numbers-1000 | немає | є пояснення |
| Ділення з остачею (остача менша за дільник) (`math.ops.l3.division-remainder`) | remainder-eq | remainder-eq | немає | є пояснення |
| Чисельник і знаменник; частина від числа й число за частиною (`math.ops.l3.fraction-parts`) | fraction-strip | fraction-strip | немає | є пояснення |
| Нерівності зі змінною: підбір розвʼязків (`math.ops.l3.inequality-variable`) | remainder-eq | remainder-eq | немає | є пояснення |
| Ціна — кількість — вартість; робота (за двома знайти третю) (`math.measure.l3.related-quantities`) | shop-time | shop-time | немає | є пояснення |
| Час: початок, тривалість, кінець; секунда (`math.measure.l3.time-span`) | shop-time | shop-time | немає | є пояснення |
| Задачі на зведення до одиниці й четверте пропорційне (`math.ops.l3.problem-types`) | shop-time | shop-time | немає | є пояснення |
| Коло: центр, радіус, діаметр; побудова циркулем (`math.geom.l3.compass-circle`) | circle-3 | circle-3 | немає | є пояснення |
| Наголошені й ненаголошені голосні звуки (ознайомлення) (`language.sounds.l3.stress-unstressed-vowels-intro`) | reading-3 | reading-3 | немає | є пояснення |
| Споріднені (однокореневі) слова та корінь слова (ознайомлення) (`language.word.l3.related-words-root`) | word-parts | word-parts | немає | є пояснення |
| Ненаголошені [е], [и] в корені слова: перевірка наголосом (`language.sounds.l3.unstressed-e-y-check`) | uk-spelling | uk-spelling | немає | є пояснення |
| Перевірка дзвінкого/глухого приголосного в кінці слова зміною форми (дуб — дуба) (`language.orth.l3.final-consonant-check`) | uk-spelling | uk-spelling | немає | є пояснення |
| Будова слова: корінь, префікс, суфікс, закінчення (`language.word.l3.word-structure`) | word-parts | word-parts | немає | є пояснення |
| Правопис префіксів роз-, без- (незмінне написання) (`language.orth.l3.prefix-roz-bez`) | uk-spelling | uk-spelling | немає | є пояснення |
| Іменник: рід і число (`language.word.l3.noun-gender-number`) | parts-3 | parts-3 | немає | є пояснення |
| Прикметник: узгодження з іменником у роді й числі (`language.word.l3.adjective-agreement`) | parts-3 | parts-3 | немає | є пояснення |
| Дієслово: час — минулий, теперішній, майбутній (`language.word.l3.verb-tense`) | parts-3 | parts-3 | немає | є пояснення |
| Займенник (ознайомлення) (`language.word.l3.pronoun-intro`) | parts-3 | parts-3 | немає | є пояснення |
| Головні члени речення: підмет і присудок (`language.text.l3.subject-predicate`) | sentence-3 | sentence-3 | немає | є пояснення |
| План тексту (простий) (`language.text.l3.text-plan`) | sentence-3 | sentence-3 | немає | є пояснення |
| Виразне читання з дотриманням інтонації (`language.reading.l3.expressive-reading`) | reading-3 | reading-3 | немає | є пояснення |
| Робота з текстом: вибіркове читання, відповіді на запитання за змістом (`language.reading.l3.work-with-text`) | reading-3 | reading-3 | немає | є пояснення |
| Вимова й запис [г] і [ґ], дж і дз (`language.sounds.l3.g-ge-dzh-dz`) | words-3 | words-3 | немає | є пояснення |
| Синоніми й антоніми; словник (`language.word.l3.synonyms-antonyms`) | words-3 | words-3 | немає | є пояснення |
| Розташувати 7–9 слів за алфавітом (`language.word.l3.alphabet-9`) | words-3 | words-3 | немає | є пояснення |
| Іменник: істота чи неістота, власна чи загальна назва (`language.word.l3.animate-proper`) | parts-3 | parts-3 | немає | є пояснення |
| «Не» з дієсловами пишемо окремо (`language.word.l3.ne-with-verbs`) | parts-3 | parts-3 | немає | є пояснення |
| Числівник: дати, запис і читання (`language.word.l3.numeral-dates`) | words-3 | words-3 | немає | є пояснення |
| Другорядні члени речення (`language.text.l3.secondary-members`) | sentence-3 | sentence-3 | немає | є пояснення |
| Жанри: байка, пʼєса (`language.reading.l3.fable-play`) | reading-3 | reading-3 | немає | є пояснення |
| Правопис префіксів з- і с- (перед глухими приголосними) (`language.orth.l3.prefix-z-s`) | word-parts | word-parts | немає | є пояснення |
| Звертання і розділові знаки при звертанні (`language.text.l3.address-punctuation`) | sentence-3 | sentence-3 | немає | є пояснення |
| Типи текстів: розповідь, опис, міркування (`language.text.l3.text-types`) | sentence-3 | sentence-3 | немає | є пояснення |

## L4

| Навичка | Ігри | «Чому так?» | Урок-правило | Висновок |
|---|---|---|---|---|
| Письмове множення й ділення на одноцифрове число (`math.ops.l4.mult-div-multidigit`) | written-ops | written-ops | немає | є пояснення |
| Площа: одиниці, палетка, площа прямокутника за формулою (`math.measure.l4.area`) | perimeter-area | немає | немає | лише гра |
| Кути: прямий, гострий, тупий; косинець (`math.geom.l4.angles`) | geometry-4 | geometry-4 | немає | є пояснення |
| Симетрія фігур (`math.geom.l4.symmetry`) | geometry-4 | geometry-4 | немає | є пояснення |
| Багатоцифрові числа до мільйона: розряди (`math.count.l4.numbers-beyond-1000`) | big-numbers | big-numbers | немає | є пояснення |
| Порівняння багатоцифрових чисел (`math.count.l4.compare-large`) | big-numbers | big-numbers | немає | є пояснення |
| Письмове множення на двоцифрове число (`math.ops.l4.written-mult-2digit`) | written-ops | written-ops | немає | є пояснення |
| Письмове ділення на двоцифрове число (`math.ops.l4.written-div-2digit`) | written-ops | written-ops | немає | є пояснення |
| Дроби: порівняння з однаковими знаменниками й з одиницею (`math.ops.l4.fractions-operations`) | fractions-compare | немає | немає | лише гра |
| Комбіновані вирази (кілька дій, дужки, дроби) (`math.ops.l4.combined-expressions`) | equations-4 | equations-4 | немає | є пояснення |
| Рівняння за правилами компонентів; перевірка підстановкою (`math.ops.l4.equations-advanced`) | equations-4 | equations-4 | немає | є пояснення |
| Текстові задачі підвищеної складності (рух, робота, вартість) (`math.ops.l4.word-problems-advanced`) | motion-4 | motion-4 | немає | є пояснення |
| Координатна площина (пропедевтика) (`math.geom.l4.coordinate-plane`) | — | немає | немає | немає практики |
| Побудова фігур за заданими розмірами (лінійка, косинець) (`math.geom.l4.shape-construction`) | geometry-4 | geometry-4 | немає | є пояснення |
| Таблиці й діаграми: побудова й порівняння даних (`math.data.l4.data-analysis`) | data-charts | data-charts | немає | є пояснення |
| Величини руху: швидкість, час, відстань (`math.measure.l4.speed-time-distance`) | motion-4 | motion-4 | немає | є пояснення |
| Дріб від числа й число за його дробом (`math.ops.l4.fraction-of-number`) | fraction-strip | fraction-strip | немає | є пояснення |
| Сторона квадрата за периметром; сторона прямокутника за площею (`math.measure.l4.square-side-by-perimeter`) | geometry-4 | geometry-4 | немає | є пояснення |
| Тонна, рік, століття; одиниці площі (`math.measure.l4.large-units`) | big-numbers | big-numbers | немає | є пояснення |
| Куля, конус, прямокутний паралелепіпед (`math.geom.l4.solids`) | geometry-4 | geometry-4 | немає | є пояснення |
| Подовжені мʼякі приголосні звуки (знання, обличчя, стаття) (`language.sounds.l4.doubled-consonants`) | uk-spelling | uk-spelling | немає | є пояснення |
| Іменник: змінювання за питаннями (відмінок, ознайомлення) (`language.word.l4.noun-case-questions`) | cases-4 | cases-4 | немає | є пояснення |
| Іменник: зміна за відмінками без термінів; орудний; г, к, х (`language.word.l4.noun-declension`) | cases-4 | cases-4 | немає | є пояснення |
| Прикметник: відмінювання за родами, числами й відмінками (`language.word.l4.adjective-declension`) | cases-4 | cases-4 | немає | є пояснення |
| Дієслово: особа і число (дієвідмінювання) (`language.word.l4.verb-person-number`) | verbs-4 | verbs-4 | немає | є пояснення |
| Займенник: особові займенники за особами і числами (`language.word.l4.pronoun-person`) | verbs-4 | verbs-4 | немає | є пояснення |
| Прислівник (ознайомлення) (`language.word.l4.adverb-intro`) | verbs-4 | verbs-4 | немає | є пояснення |
| Однорідні члени речення та кома між ними (`language.text.l4.homogeneous-members`) | text-4 | text-4 | немає | є пояснення |
| Письмовий переказ тексту за планом (`language.text.l4.written-retelling`) | text-4 | text-4 | немає | є пояснення |
| Визначення головної думки тексту (`language.reading.l4.main-idea`) | text-4 | text-4 | немає | є пояснення |
| Аналіз художнього тексту: персонажі, послідовність подій (`language.reading.l4.text-analysis`) | text-4 | text-4 | немає | є пояснення |
| Префікси пре-, при- (`language.orth.l4.prefix-pre-pry`) | word-parts | word-parts | немає | є пояснення |
| Прикметник: ступені порівняння (без термінів) (`language.word.l4.adjective-comparison`) | words-4 | words-4 | немає | є пояснення |
| Прикметники на -ський, -цький (`language.orth.l4.suffix-skyi-tskyi`) | word-parts | word-parts | немає | є пояснення |
| Дієслова на -ся, -ться (`language.orth.l4.reflexive-sya-tsya`) | verbs-4 | verbs-4 | немає | є пояснення |
| Числівник: кількісний і порядковий; час доби (`language.word.l4.numeral-types`) | words-4 | words-4 | немає | є пояснення |
| Фразеологізми (сталі вислови) (`language.word.l4.phraseologisms`) | words-4 | words-4 | немає | є пояснення |
| Розташувати 10–12 слів за алфавітом (`language.word.l4.alphabet-12`) | words-4 | words-4 | немає | є пояснення |
| Звʼязок речень у тексті (`language.text.l4.text-links`) | text-4 | text-4 | немає | є пояснення |
