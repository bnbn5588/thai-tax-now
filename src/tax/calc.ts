import { RULES_2569, type Rules } from '../rules/2569';

export interface Income {
  salary: number; // 40(1) เงินเดือน โบนัส
  freelance: number; // 40(2) ค่าจ้างทั่วไป ค่าคอมมิชชั่น
  royalty: number; // 40(3)
  interest: number; // 40(4) ที่เลือกนำมารวมคำนวณ (ไม่หักค่าใช้จ่าย)
  rent: number; // 40(5)
  professional: number; // 40(6)
  contract: number; // 40(7)
  other: number; // 40(8)
}

export interface Deductions {
  spouse: boolean;
  children: number; // คนที่ 1 หรือเกิดก่อน 2561
  childrenSecondPlus2561: number;
  parents: number;
  disabled: number;
  pregnancy: number;
  socialSecurity: number;
  lifeInsurance: number;
  healthInsurance: number;
  spouseLifeInsurance: number;
  parentsHealthInsurance: number;
  pensionInsurance: number;
  pvd: number;
  gpf: number;
  teacherFund: number;
  nsf: number;
  rmf: number;
  thaiEsg: number;
  esgxFromLtf: number;
  homeLoanInterest: number;
  socialEnterprise: number;
  politicalDonation: number;
  art: number;
  solar: number;
  floodHouseRepair: number;
  floodCarRepair: number;
  donationEducation: number; // ยอดจ่ายจริง (ลดหย่อนได้ 2 เท่า)
  donationGeneral: number;
}

export interface TaxInput {
  income: Income;
  deductions: Deductions;
  senior: boolean; // อายุ 65+ หรือผู้พิการ
  withheld: number; // ภาษีหัก ณ ที่จ่าย
}

export const emptyIncome = (): Income => ({
  salary: 0, freelance: 0, royalty: 0, interest: 0, rent: 0, professional: 0, contract: 0, other: 0,
});

export const emptyDeductions = (): Deductions => ({
  spouse: false, children: 0, childrenSecondPlus2561: 0, parents: 0, disabled: 0, pregnancy: 0,
  socialSecurity: 0, lifeInsurance: 0, healthInsurance: 0, spouseLifeInsurance: 0,
  parentsHealthInsurance: 0, pensionInsurance: 0, pvd: 0, gpf: 0, teacherFund: 0, nsf: 0, rmf: 0,
  thaiEsg: 0, esgxFromLtf: 0, homeLoanInterest: 0, socialEnterprise: 0, politicalDonation: 0,
  art: 0, solar: 0, floodHouseRepair: 0, floodCarRepair: 0, donationEducation: 0, donationGeneral: 0,
});

export const emptyInput = (): TaxInput => ({
  income: emptyIncome(), deductions: emptyDeductions(), senior: false, withheld: 0,
});

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const cap = (v: number, ...limits: number[]) => Math.max(0, Math.min(pos(v), ...limits));

export function progressiveTax(net: number, rules: Rules = RULES_2569): number {
  let tax = 0;
  let lower = 0;
  for (const b of rules.brackets) {
    if (net <= lower) break;
    tax += (Math.min(net, b.upTo) - lower) * b.rate;
    lower = b.upTo;
  }
  return Math.round(tax * 100) / 100;
}

export function bracketOf(net: number, rules: Rules = RULES_2569) {
  let lower = 0;
  for (let i = 0; i < rules.brackets.length; i++) {
    const b = rules.brackets[i];
    if (net <= b.upTo || i === rules.brackets.length - 1) return { index: i, lower, upTo: b.upTo, rate: b.rate };
    lower = b.upTo;
  }
  throw new Error('unreachable');
}

export type DeductionKey = keyof Omit<Deductions, 'spouse'>;
export type Allowed = Partial<Record<DeductionKey | 'personal' | 'spouse', number>>;

export interface TaxResult {
  grossIncome: number;
  exempt: number;
  expenses: number;
  incomeAfterExpenses: number;
  allowed: Allowed; // ยอดที่ลดหย่อนได้จริงแต่ละรายการ
  totalDeductions: number; // รวมก่อนเงินบริจาค
  totalDonations: number;
  netIncome: number;
  progressiveTax: number;
  minimumTax: number;
  tax: number;
  withheld: number;
  balance: number; // >0 ต้องจ่ายเพิ่ม, <0 ได้คืน
  marginalRate: number;
  effectiveRate: number;
  retirementGroupUsed: number;
}

export function calculate(input: TaxInput, rules: Rules = RULES_2569): TaxResult {
  const inc = input.income;
  const d = input.deductions;
  const E = rules.expenses;

  // เงินได้ยกเว้น 65+ / ผู้พิการ: หักจากเงินได้ 40(1) ก่อน แล้ว 40(2)
  let exemptLeft = input.senior ? rules.seniorExemption : 0;
  const salary = pos(inc.salary);
  const freelance = pos(inc.freelance);
  const salaryAfter = Math.max(0, salary - exemptLeft);
  exemptLeft -= salary - salaryAfter;
  const freelanceAfter = Math.max(0, freelance - exemptLeft);
  exemptLeft -= freelance - freelanceAfter;
  const exempt = (input.senior ? rules.seniorExemption : 0) - exemptLeft;

  const grossIncome =
    salary + freelance + pos(inc.royalty) + pos(inc.interest) + pos(inc.rent) +
    pos(inc.professional) + pos(inc.contract) + pos(inc.other);
  const assessable = grossIncome - exempt; // ฐาน % สำหรับ RMF/ESG/บำนาญ

  const expenses =
    Math.min((salaryAfter + freelanceAfter) * E.employment.rate, E.employment.cap) +
    Math.min(pos(inc.royalty) * E.royalty.rate, E.royalty.cap) +
    pos(inc.rent) * E.rent.rate +
    pos(inc.professional) * E.professional.rate +
    pos(inc.contract) * E.contract.rate +
    pos(inc.other) * E.other.rate;
  const incomeAfterExpenses = Math.max(0, assessable - expenses);

  const A = rules.allowances;
  const I = rules.insurance;
  const R = rules.retirement;
  const a: Allowed = {};

  a.personal = A.personal;
  a.spouse = d.spouse ? A.spouse : 0;
  a.children = Math.floor(pos(d.children)) * A.child;
  a.childrenSecondPlus2561 = Math.floor(pos(d.childrenSecondPlus2561)) * A.childSecondPlusBorn2561;
  a.parents = Math.min(Math.floor(pos(d.parents)), A.maxParents) * A.parent;
  a.disabled = Math.floor(pos(d.disabled)) * A.disabled;
  a.pregnancy = cap(d.pregnancy, A.pregnancy);

  a.socialSecurity = cap(d.socialSecurity, I.socialSecurity);
  a.healthInsurance = cap(d.healthInsurance, I.health);
  a.lifeInsurance = cap(d.lifeInsurance, I.life, I.lifeAndHealthCombined - a.healthInsurance);
  a.spouseLifeInsurance = d.spouse ? cap(d.spouseLifeInsurance, I.spouseLife) : 0;
  a.parentsHealthInsurance = cap(d.parentsHealthInsurance, I.parentsHealth);

  // ประกันบำนาญ: ใช้สิทธิช่องประกันชีวิตที่เหลือ (ไม่เกิน 100,000) ก่อน ส่วนเกินเข้ากลุ่มเกษียณ
  const lifeRoom = I.lifeAndHealthCombined - a.healthInsurance - a.lifeInsurance;
  const pensionAsLife = cap(d.pensionInsurance, lifeRoom);
  const pensionInGroup = cap(d.pensionInsurance - pensionAsLife, assessable * I.pension.rate, I.pension.cap);

  // กลุ่มเกษียณ รวมไม่เกิน 500,000
  const wage = salary;
  const groupItems: [DeductionKey, number][] = [
    ['pvd', cap(d.pvd, wage * R.pvd.rate, R.pvd.cap)],
    ['gpf', cap(d.gpf, wage * R.gpf.rate, R.gpf.cap)],
    ['teacherFund', cap(d.teacherFund, wage * R.teacherFund.rate, R.teacherFund.cap)],
    ['nsf', cap(d.nsf, R.nsf)],
    ['rmf', cap(d.rmf, assessable * R.rmf.rate, R.rmf.cap)],
    ['pensionInsurance', pensionInGroup],
  ];
  let groupLeft: number = R.groupCap;
  for (const [k, v] of groupItems) {
    const used = Math.min(v, groupLeft);
    a[k] = used;
    groupLeft -= used;
  }
  a.pensionInsurance = (a.pensionInsurance ?? 0) + pensionAsLife;
  const retirementGroupUsed = R.groupCap - groupLeft;

  a.thaiEsg = cap(d.thaiEsg, assessable * rules.funds.thaiEsg.rate, rules.funds.thaiEsg.cap);
  a.esgxFromLtf = cap(d.esgxFromLtf, rules.funds.esgxFromLtf);

  const O = rules.other;
  a.homeLoanInterest = cap(d.homeLoanInterest, O.homeLoanInterest);
  a.socialEnterprise = cap(d.socialEnterprise, O.socialEnterprise);
  a.politicalDonation = cap(d.politicalDonation, O.politicalDonation);
  a.art = cap(d.art, O.art);
  a.solar = cap(d.solar, O.solar);
  a.floodHouseRepair = cap(d.floodHouseRepair, O.floodHouseRepair);
  a.floodCarRepair = cap(d.floodCarRepair, O.floodCarRepair);

  const totalDeductions = Object.values(a).reduce((s, v) => s + (v ?? 0), 0);
  const beforeDonation = Math.max(0, incomeAfterExpenses - totalDeductions);

  // เงินบริจาค: สนับสนุนการศึกษา ฯลฯ 2 เท่า ไม่เกิน 10% ก่อน แล้วบริจาคทั่วไปไม่เกิน 10% ของยอดที่เหลือ
  a.donationEducation = Math.min(pos(d.donationEducation) * rules.donation.educationMultiplier, beforeDonation * rules.donation.rate);
  const afterEdu = beforeDonation - a.donationEducation;
  a.donationGeneral = Math.min(pos(d.donationGeneral), afterEdu * rules.donation.rate);
  const totalDonations = a.donationEducation + a.donationGeneral;

  const netIncome = Math.max(0, afterEdu - a.donationGeneral);
  const pTax = progressiveTax(netIncome, rules);

  const nonSalary = grossIncome - salary;
  let minTax = 0;
  if (nonSalary >= rules.minimumTax.threshold) {
    minTax = nonSalary * rules.minimumTax.rate;
    if (minTax <= rules.minimumTax.exemptIfAtMost) minTax = 0;
  }
  const tax = Math.round(Math.max(pTax, minTax) * 100) / 100;
  const withheld = pos(input.withheld);

  return {
    grossIncome, exempt, expenses, incomeAfterExpenses, allowed: a, totalDeductions, totalDonations,
    netIncome, progressiveTax: pTax, minimumTax: minTax, tax, withheld, balance: tax - withheld,
    marginalRate: netIncome > 0 ? bracketOf(netIncome, rules).rate : 0,
    effectiveRate: grossIncome > 0 ? tax / grossIncome : 0,
    retirementGroupUsed,
  };
}

/** รายการที่ผู้ใช้ซื้อ/ลงทุนเพิ่มได้เองก่อนสิ้นปี */
export const PLANNABLE: DeductionKey[] = [
  'rmf', 'thaiEsg', 'pensionInsurance', 'lifeInsurance', 'healthInsurance',
  'parentsHealthInsurance', 'nsf', 'donationEducation', 'donationGeneral', 'politicalDonation',
];

export interface PlanSuggestion {
  key: DeductionKey;
  room: number; // จ่ายเพิ่มได้อีกสูงสุด (บาท) ที่ยังลดหย่อนได้
  saving: number; // ภาษีที่ลดได้ถ้าจ่ายเต็ม room
  savingPer1000: number;
}

const allowedOf = (r: TaxResult, k: DeductionKey) => r.allowed[k] ?? 0;

/** หายอดที่จ่ายเพิ่มได้ในแต่ละรายการ (ภายใต้เพดานทุกชั้น) และภาษีที่ประหยัดได้ */
export function planSuggestions(input: TaxInput, rules: Rules = RULES_2569): PlanSuggestion[] {
  const base = calculate(input, rules);
  const out: PlanSuggestion[] = [];
  for (const key of PLANNABLE) {
    // หา room ด้วย binary search: จ่ายเพิ่มสูงสุดเท่าไรที่ allowed ยังเพิ่มเต็มจำนวน (สำหรับเงินบริจาค 2 เท่า ใช้อัตราส่วน)
    const ratio = key === 'donationEducation' ? rules.donation.educationMultiplier : 1;
    const baseAllowed = allowedOf(base, key);
    const at = (extra: number) => {
      const next = { ...input, deductions: { ...input.deductions, [key]: input.deductions[key] + extra } };
      return calculate(next, rules);
    };
    let lo = 0;
    let hi = 1_000_000;
    if (allowedOf(at(1), key) - baseAllowed < ratio * 0.999) continue; // เต็มแล้ว
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (allowedOf(at(mid), key) - baseAllowed >= mid * ratio - 0.01) lo = mid;
      else hi = mid;
    }
    const room = lo;
    if (room <= 0) continue;
    const saving = base.tax - at(room).tax;
    out.push({ key, room, saving, savingPer1000: room > 0 ? (saving / room) * 1000 : 0 });
  }
  return out.sort((x, y) => y.saving - x.saving);
}

/** ต้องลดหย่อนเพิ่มอีกเท่าไรเพื่อลงไปขั้นภาษีที่ต่ำกว่า */
export function toLowerBracket(result: TaxResult, rules: Rules = RULES_2569) {
  if (result.netIncome <= 0) return null;
  const b = bracketOf(result.netIncome, rules);
  if (b.rate === 0) return null;
  const need = result.netIncome - b.lower;
  return { need, currentRate: b.rate, nextRate: rules.brackets[b.index - 1].rate, savingAtMost: need * b.rate };
}
