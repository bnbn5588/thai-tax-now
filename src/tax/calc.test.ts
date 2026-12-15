import { describe, expect, it } from 'vitest';
import { calculate, emptyInput, planSuggestions, progressiveTax, toLowerBracket, type TaxInput } from './calc';

const make = (f: (i: TaxInput) => void) => {
  const i = emptyInput();
  f(i);
  return i;
};

describe('progressiveTax', () => {
  it.each([
    [150_000, 0],
    [300_000, 7_500],
    [500_000, 27_500],
    [750_000, 65_000],
    [1_000_000, 115_000],
    [2_000_000, 365_000],
    [5_000_000, 1_265_000],
    [6_000_000, 1_615_000],
  ])('net %d → %d', (net, tax) => expect(progressiveTax(net)).toBe(tax));
});

describe('calculate', () => {
  it('มนุษย์เงินเดือน 600,000 + ประกันสังคมเต็ม', () => {
    const r = calculate(make((i) => { i.income.salary = 600_000; i.deductions.socialSecurity = 10_500; i.withheld = 20_000; }));
    expect(r.expenses).toBe(100_000);
    expect(r.netIncome).toBe(429_500);
    expect(r.tax).toBe(20_450);
    expect(r.balance).toBe(450);
    expect(r.marginalRate).toBe(0.1);
  });

  it('ประกันสังคมเกินเพดาน 10,500 ถูกตัด', () => {
    const r = calculate(make((i) => { i.income.salary = 600_000; i.deductions.socialSecurity = 12_000; }));
    expect(r.allowed.socialSecurity).toBe(10_500);
  });

  it('ประกันชีวิต + สุขภาพ รวมไม่เกิน 100,000', () => {
    const r = calculate(make((i) => { i.income.salary = 1_000_000; i.deductions.lifeInsurance = 90_000; i.deductions.healthInsurance = 30_000; }));
    expect(r.allowed.healthInsurance).toBe(25_000);
    expect(r.allowed.lifeInsurance).toBe(75_000);
  });

  it('กลุ่มเกษียณรวมไม่เกิน 500,000 และ RMF ไม่เกิน 30%', () => {
    const r = calculate(make((i) => { i.income.salary = 3_000_000; i.deductions.pvd = 450_000; i.deductions.rmf = 500_000; }));
    expect(r.allowed.pvd).toBe(450_000);
    expect(r.allowed.rmf).toBe(50_000);
    expect(r.retirementGroupUsed).toBe(500_000);

    const r2 = calculate(make((i) => { i.income.salary = 1_000_000; i.deductions.rmf = 400_000; }));
    expect(r2.allowed.rmf).toBe(300_000);
  });

  it('ประกันบำนาญใช้ช่องประกันชีวิตที่เหลือก่อน แล้วเข้ากลุ่มเกษียณ (15% ไม่เกิน 200,000)', () => {
    const r = calculate(make((i) => { i.income.salary = 2_000_000; i.deductions.pensionInsurance = 400_000; }));
    expect(r.allowed.pensionInsurance).toBe(300_000);
    expect(r.retirementGroupUsed).toBe(200_000);
  });

  it('ThaiESG 30% ไม่เกิน 300,000 แยกจากกลุ่มเกษียณ', () => {
    const r = calculate(make((i) => { i.income.salary = 2_000_000; i.deductions.rmf = 500_000; i.deductions.thaiEsg = 400_000; }));
    expect(r.allowed.rmf).toBe(500_000);
    expect(r.allowed.thaiEsg).toBe(300_000);
    const r2 = calculate(make((i) => { i.income.salary = 500_000; i.deductions.thaiEsg = 300_000; }));
    expect(r2.allowed.thaiEsg).toBe(150_000);
  });

  it('เงินบริจาค: การศึกษา 2 เท่า ไม่เกิน 10% แล้วทั่วไปไม่เกิน 10% ของยอดที่เหลือ', () => {
    const r = calculate(make((i) => { i.income.salary = 1_000_000; i.deductions.donationEducation = 50_000; i.deductions.donationGeneral = 100_000; }));
    expect(r.allowed.donationEducation).toBe(84_000);
    expect(r.allowed.donationGeneral).toBeCloseTo(75_600);
    expect(r.netIncome).toBeCloseTo(680_400);
  });

  it('ภาษีขั้นต่ำ 0.5% ของเงินได้ที่ไม่ใช่เงินเดือน', () => {
    const r = calculate(make((i) => { i.income.rent = 2_000_000; }));
    expect(r.minimumTax).toBe(10_000);
    const small = calculate(make((i) => { i.income.other = 1_000_000; }));
    expect(small.minimumTax).toBe(0); // 5,000 → ยกเว้น
    expect(small.netIncome).toBe(340_000);
    expect(small.tax).toBe(11_500);
  });

  it('ผู้อายุ 65+ ได้ยกเว้น 190,000', () => {
    const r = calculate(make((i) => { i.income.salary = 500_000; i.senior = true; }));
    expect(r.exempt).toBe(190_000);
    expect(r.expenses).toBe(100_000);
    expect(r.netIncome).toBe(150_000);
    expect(r.tax).toBe(0);
  });

  it('ครอบครัว: คู่สมรส บุตร บิดามารดา', () => {
    const r = calculate(make((i) => {
      i.income.salary = 1_200_000;
      Object.assign(i.deductions, { spouse: true, children: 1, childrenSecondPlus2561: 1, parents: 5 });
    }));
    expect(r.allowed.parents).toBe(120_000);
    expect(r.totalDeductions).toBe(60_000 + 60_000 + 30_000 + 60_000 + 120_000);
  });
});

describe('planner', () => {
  it('บอกยอดซื้อเพิ่มได้และภาษีที่ประหยัด', () => {
    const input = make((i) => { i.income.salary = 1_000_000; i.deductions.socialSecurity = 10_500; });
    const plan = planSuggestions(input);
    const rmf = plan.find((p) => p.key === 'rmf')!;
    expect(rmf.room).toBe(300_000);
    const esg = plan.find((p) => p.key === 'thaiEsg')!;
    expect(esg.room).toBe(300_000);
    // net 829,500 → ลด 300,000 = 529,500: ภาษีลด = 115,000-? คำนวณตรง
    const before = calculate(input).tax;
    expect(rmf.saving).toBeCloseTo(before - calculate({ ...input, deductions: { ...input.deductions, rmf: 300_000 } }).tax);
  });

  it('ไม่แนะนำรายการที่เต็มแล้ว', () => {
    const input = make((i) => { i.income.salary = 1_000_000; i.deductions.healthInsurance = 25_000; i.deductions.lifeInsurance = 75_000; });
    const plan = planSuggestions(input);
    expect(plan.find((p) => p.key === 'healthInsurance')).toBeUndefined();
    expect(plan.find((p) => p.key === 'lifeInsurance')).toBeUndefined();
  });

  it('ระยะห่างไปขั้นภาษีที่ต่ำกว่า', () => {
    const r = calculate(make((i) => { i.income.salary = 600_000; i.deductions.socialSecurity = 10_500; }));
    expect(toLowerBracket(r)).toEqual({ need: 129_500, currentRate: 0.1, nextRate: 0.05, savingAtMost: 12_950 });
  });
});
