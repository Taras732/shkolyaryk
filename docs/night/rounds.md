
## Ніч 5, задача 3, раунд 1
- Знайшов: кнопки за краєм телефона 390 px у counting, traffic, cube-net; предмети в counting обрізані карткою.
- Виправив: `shared/preschool.tsx`, `shared/count-ui.tsx`, `traffic/index.tsx`, `cube-net/index.tsx`. Тест: `e2e/buttons-in-screen.spec.ts` (622 перевірки; на старому коді падали counting і cube-net, traffic і counting-кружечки — зафіксовано пробою до правки).

## Ніч 5, задача 6 — раунд 1
- Знайшов: на планшеті 820×1180 «Після школи», домашка, `/parents` мали дрібний текст у вузькій колонці; «Мій день» мав іншу ширину.
- Виправив: `.tab-zoom` (×1.25 від 700px). Знімки `docs/night/shots/old-*-before.png` і `old-*-after.png`. Перевірка `e2e/old-screens.spec.ts`: без бокового скролу, 14 з 14; `npm run check` зелений.
