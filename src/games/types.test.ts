import { describe, expect, it } from 'vitest';
import { GAMES } from './registry';
import { DIFFICULTY_LABEL, GRADE_BANDS, gradeBandFor, unlockedAfter } from './types';

describe('GRADE_BANDS (D5 узгоджена шкала L0-L4)', () => {
  it('містить рівно 5 рівнів у порядку зростання складності', () => {
    expect(GRADE_BANDS).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
  });
});

describe('gradeBandFor', () => {
  it('профіль L0 (дошкільнята): Easy/Medium/Hard → L0/L1/L2', () => {
    expect(gradeBandFor('L0', 1)).toBe('L0');
    expect(gradeBandFor('L0', 2)).toBe('L1');
    expect(gradeBandFor('L0', 3)).toBe('L2');
  });

  it('профіль L3 (школярі): Easy/Medium/Hard → L2/L3/L4', () => {
    expect(gradeBandFor('L3', 1)).toBe('L2');
    expect(gradeBandFor('L3', 2)).toBe('L3');
    expect(gradeBandFor('L3', 3)).toBe('L4');
  });

  it('стик L2: найскладніший L0-профіль і найлегший L3-профіль дають той самий band', () => {
    expect(gradeBandFor('L0', 3)).toBe(gradeBandFor('L3', 1));
  });
});

describe('четвертий рівень', () => {
  it('відкривається за 3⭐ на третьому й лише в гри, де він є', () => {
    expect(unlockedAfter(3, 3, 3, 4)).toBe(4);
    expect(unlockedAfter(3, 2, 3, 4)).toBe(3);
    expect(unlockedAfter(3, 3, 3)).toBe(3);
  });
  it('відкритий не закривається після легшого рівня', () => {
    for (const d of [1, 2, 3, 4] as const) expect(unlockedAfter(d, 1, 4, 4)).toBe(4);
  });
  it('є лише у «Вимкни всі лампи» і має підпис для батьків', () => {
    expect(GAMES.filter((g) => g.topLevel).map((g) => [g.id, g.topLevel])).toEqual([['pz-lights', 4]]);
    expect(DIFFICULTY_LABEL[4]).toBe('Дуже складно');
  });
});
