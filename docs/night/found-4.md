# Знахідки ночі 4

## Інші ігри з фіксованим seed
Шукав `createRng(<число>)`, `rng(<число>)`, `mulberry`, `seed` у `src/games` (без тестів).
Крім 5 ігор із задачі 3 (command-machine, cube-net, gears, life-scenarios, emotions-recognize) фіксованого seed немає.
Решта ігор беруть `Math.random` або свій `rng` за замовчуванням. Серйозність: немає.

## Дрібниця
- Дитячі варіанти gears і emotions-recognize (рівень L0, `kids.tsx`) і так на `Math.random`. Не чіпав.
