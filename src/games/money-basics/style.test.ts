import { describe, expect, it } from 'vitest';
import { moneyStyle } from './index';
import { CLASS_MONEY_CONFIG } from './generate';

describe('money-basics: вигляд грошей', () => {
  it('усі номінали з рядів класів: до 10 грн — монета, від 20 — купюра (1000 грн теж)', () => {
    for (const cfg of Object.values(CLASS_MONEY_CONFIG)) for (const v of cfg.hrnPool) {
      expect(moneyStyle(v).coin, `${v} грн`).toBe(v < 20);
    }
    expect(moneyStyle(1000).coin).toBe(false);
  });
});
