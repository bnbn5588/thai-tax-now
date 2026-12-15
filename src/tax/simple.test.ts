import { describe, expect, it } from 'vitest';
import { calculate, emptyInput } from './calc';
import { annualSalary, applySimple, emptySimple, socialSecurityFromMonthly } from './simple';

describe('simple mode', () => {
  it('ประกันสังคมคิดจากฐานไม่เกิน 17,500', () => {
    expect(socialSecurityFromMonthly(12_000)).toBe(7_200);
    expect(socialSecurityFromMonthly(17_500)).toBe(10_500);
    expect(socialSecurityFromMonthly(50_000)).toBe(10_500);
  });

  it('เงินเดือน 50,000 โบนัส 2 เดือน', () => {
    const s = { ...emptySimple(), monthly: 50_000, bonusMonths: 2 };
    expect(annualSalary(s)).toBe(700_000);
    const r = calculate(applySimple(emptyInput(), s));
    // 700,000 − 100,000 − 60,000 − 10,500 = 529,500 → 27,500 + 29,500×15% = 31,925
    expect(r.netIncome).toBe(529_500);
    expect(r.tax).toBe(31_925);
  });

  it('PVD % ของเงินเดือน และเก็บค่าลดหย่อนอื่นที่กรอกไว้', () => {
    const input = emptyInput();
    input.deductions.rmf = 50_000;
    const out = applySimple(input, { ...emptySimple(), monthly: 40_000, pvdPercent: 5 });
    expect(out.deductions.pvd).toBe(24_000);
    expect(out.deductions.rmf).toBe(50_000);
    expect(out.income.freelance).toBe(0);
  });
});
