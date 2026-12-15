import { RULES_2569, type Rules } from '../rules/2569';
import { emptyIncome, type TaxInput } from './calc';

/** โหมดแบบง่าย: กรอกแค่เงินเดือนต่อเดือน แล้วคำนวณส่วนที่เหลือให้ */
export interface SimpleInput {
  monthly: number; // เงินเดือนต่อเดือน
  bonusMonths: number; // โบนัสกี่เดือน
  autoSocialSecurity: boolean; // จ่ายประกันสังคม ม.33
  pvdPercent: number; // หักเข้า PVD กี่ % ของเงินเดือน
  freelanceYearly: number; // รายได้ฟรีแลนซ์ทั้งปี 40(2)
}

export const emptySimple = (): SimpleInput => ({ monthly: 0, bonusMonths: 0, autoSocialSecurity: true, pvdPercent: 0, freelanceYearly: 0 });

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** เงินสมทบประกันสังคมทั้งปี: 5% ของเงินเดือน (ฐานไม่เกิน 17,500) × 12 */
export function socialSecurityFromMonthly(monthly: number, rules: Rules = RULES_2569): number {
  const I = rules.insurance;
  return Math.min(Math.min(pos(monthly), I.socialSecurityWageCeiling) * I.socialSecurityRate * 12, I.socialSecurity);
}

export function annualSalary(s: SimpleInput): number {
  return pos(s.monthly) * (12 + pos(s.bonusMonths));
}

/** แปลงข้อมูลโหมดแบบง่ายเป็น TaxInput (ค่าลดหย่อนอื่นที่ผู้ใช้กรอกยังคงอยู่) */
export function applySimple(input: TaxInput, s: SimpleInput, rules: Rules = RULES_2569): TaxInput {
  return {
    ...input,
    income: { ...emptyIncome(), salary: annualSalary(s), freelance: pos(s.freelanceYearly) },
    deductions: {
      ...input.deductions,
      socialSecurity: s.autoSocialSecurity ? socialSecurityFromMonthly(s.monthly, rules) : 0,
      pvd: (pos(s.monthly) * 12 * Math.min(pos(s.pvdPercent), 100)) / 100,
    },
    withheld: 0,
  };
}
