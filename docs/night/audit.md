# Аудит ігор: дошкілля

Запуск: `PLAY_CLASS=preschool npx playwright test e2e/playthrough.spec.ts` (бот тисне кнопки по черзі, див. `e2e/playthrough.spec.ts`).

Підсумок: 42 з 54 ігор пройдено до екрана фінішу на обох ширинах; 12 не пройдено ботом (це межа бота, а не доведена помилка гри). Помилок гри виправлено: 0.

Увага: «одна неправильна відповідь по дорозі» бот гарантувати не може: він не знає правильної відповіді наперед. Тому цей пункт плану не виконано (див. decisions.md).

| Гра | Клас | Телефон 390 | Планшет 820 | Що не так | Знімок |
|---|---|---|---|---|---|
| counting | preschool | так | так |  | shots/counting-phone.png, shots/counting-tablet.png |
| addition | preschool | так | так |  | shots/addition-phone.png, shots/addition-tablet.png |
| compare | preschool | так | так |  | shots/compare-phone.png, shots/compare-tablet.png |
| pz-share | preschool | так | так |  | shots/pz-share-phone.png, shots/pz-share-tablet.png |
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
