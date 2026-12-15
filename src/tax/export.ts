import { INCOME_LABELS, LABELS } from '../labels';
import { RULES_2569 } from '../rules/2569';
import type { Income, PlanSuggestion, TaxInput, TaxResult } from './calc';

const n = (v: number) => Math.round(v).toLocaleString('en-US');
const pct = (v: number) => `${Math.round(v * 10000) / 100}%`;

type Row = { key: keyof typeof LABELS; entered: number; allowed: number };

function deductionRows(input: TaxInput, result: TaxResult): Row[] {
  const rows: Row[] = [];
  for (const [k, allowed] of Object.entries(result.allowed) as [keyof typeof LABELS, number][]) {
    const entered = k === 'personal' ? allowed : k === 'spouse' ? (input.deductions.spouse ? allowed : 0) : input.deductions[k];
    if ((entered ?? 0) > 0 || allowed > 0) rows.push({ key: k, entered: entered ?? 0, allowed });
  }
  return rows;
}

const COUNT_KEYS = new Set(['children', 'childrenSecondPlus2561', 'parents', 'disabled']);

/** ข้อความสรุปสำหรับวางในแชท AI เพื่อขอคำแนะนำต่อ */
export function buildSummaryText(input: TaxInput, result: TaxResult, plan: PlanSuggestion[], extra?: string): string {
  const L: string[] = [];
  L.push(`สรุปการคำนวณภาษีเงินได้บุคคลธรรมดา ปีภาษี ${RULES_2569.taxYear} (ยื่นแบบต้นปี ${RULES_2569.taxYear + 1}) ของฉัน`);
  if (extra) L.push(extra);
  L.push('', '## รายได้ทั้งปี');
  for (const [k, v] of Object.entries(input.income) as [keyof Income, number][]) if (v > 0) L.push(`- ${INCOME_LABELS[k]}: ${n(v)} บาท`);
  if (input.senior) L.push('- อายุ 65 ปีขึ้นไปหรือผู้พิการ (ยกเว้นเงินได้ 190,000)');
  L.push('', '## ค่าลดหย่อนที่มีอยู่ (ยอดที่กรอก → ยอดที่ใช้ได้จริง)');
  for (const r of deductionRows(input, result)) {
    if (COUNT_KEYS.has(r.key)) L.push(`- ${LABELS[r.key]}: ${r.entered} คน → ${n(r.allowed)} บาท`);
    else L.push(`- ${LABELS[r.key]}: ${n(r.entered)} → ${n(r.allowed)} บาท${r.allowed + 0.5 < r.entered && r.key !== 'donationEducation' ? ' (เกินเพดาน)' : ''}`);
  }
  L.push('', '## ผลการคำนวณ');
  L.push(`- เงินได้รวม: ${n(result.grossIncome)} บาท`);
  if (result.exempt > 0) L.push(`- เงินได้ยกเว้น: ${n(result.exempt)} บาท`);
  L.push(`- หักค่าใช้จ่าย: ${n(result.expenses)} บาท`);
  L.push(`- หักค่าลดหย่อนรวม: ${n(result.totalDeductions)} บาท`);
  if (result.totalDonations > 0) L.push(`- หักเงินบริจาค: ${n(result.totalDonations)} บาท`);
  L.push(`- เงินได้สุทธิ: ${n(result.netIncome)} บาท`);
  L.push(`- ภาษีที่ต้องเสีย: ${n(result.tax)} บาท (อัตราขั้นสูงสุด ${pct(result.marginalRate)}, อัตราเฉลี่ย ${pct(result.effectiveRate)})`);
  if (result.withheld > 0) L.push(`- ถูกหัก ณ ที่จ่ายแล้ว: ${n(result.withheld)} บาท → ${result.balance > 0 ? `ต้องจ่ายเพิ่ม ${n(result.balance)}` : `ได้คืน ${n(-result.balance)}`} บาท`);
  L.push(`- กลุ่มเกษียณ (PVD/กบข./กอช./RMF/ประกันบำนาญ) ใช้ไป ${n(result.retirementGroupUsed)} จากเพดานรวม 500,000 บาท`);
  if (plan.length > 0) {
    L.push('', '## รายการที่ยังซื้อเพิ่มได้ (คิดทีละรายการ)');
    for (const p of plan) L.push(`- ${LABELS[p.key]}: จ่ายเพิ่มได้อีก ${n(p.room)} บาท → ประหยัดภาษี ${n(p.saving)} บาท`);
  }
  L.push('', '## หมายเหตุกฎปี 2569 ที่ใช้คำนวณ');
  L.push('- ประกันสังคมสูงสุด 10,500 · SSF ใช้ลดหย่อนไม่ได้แล้ว · ไม่มีช้อปดีมีคืน/Easy E-Receipt');
  L.push('- ThaiESG/ThaiESGX 30% ไม่เกิน 300,000 แยกจากกลุ่มเกษียณ 500,000 · ซื้อกองทุนได้ถึง 31 ธ.ค.');
  L.push('', 'ช่วยแนะนำหน่อยว่าควรลดหย่อนเพิ่มด้วยอะไร เท่าไร โดยคำนึงถึงสภาพคล่อง ระยะเวลาถือครองกองทุน และเป้าหมายการเงินของฉัน');
  return L.join('\n');
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV (มี BOM ให้ Excel อ่านภาษาไทยได้) */
export function buildCsv(input: TaxInput, result: TaxResult, plan: PlanSuggestion[]): string {
  const rows: (string | number)[][] = [['หมวด', 'รายการ', 'ยอดที่กรอก', 'ยอดที่ใช้ได้จริง / ผล']];
  for (const [k, v] of Object.entries(input.income) as [keyof Income, number][]) if (v > 0) rows.push(['รายได้', INCOME_LABELS[k], v, v]);
  for (const r of deductionRows(input, result)) rows.push(['ค่าลดหย่อน', LABELS[r.key], r.entered, Math.round(r.allowed * 100) / 100]);
  const res: [string, number][] = [
    ['เงินได้รวม', result.grossIncome], ['เงินได้ยกเว้น', result.exempt], ['หักค่าใช้จ่าย', result.expenses],
    ['หักค่าลดหย่อนรวม', result.totalDeductions], ['หักเงินบริจาค', result.totalDonations], ['เงินได้สุทธิ', result.netIncome],
    ['ภาษีที่ต้องเสีย', result.tax], ['ภาษีหัก ณ ที่จ่าย', result.withheld], ['ต้องจ่ายเพิ่ม (+) / ได้คืน (−)', result.balance],
  ];
  for (const [label, v] of res) rows.push(['ผลการคำนวณ', label, '', Math.round(v * 100) / 100]);
  for (const p of plan) rows.push(['แนะนำ: จ่ายเพิ่มได้อีก', LABELS[p.key], p.room, `ประหยัดภาษี ${Math.round(p.saving)}`]);
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
