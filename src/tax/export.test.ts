import { describe, expect, it } from 'vitest';
import { calculate, emptyInput, planSuggestions } from './calc';
import { buildCsv, buildSummaryText } from './export';

const input = emptyInput();
input.income.salary = 700_000;
input.deductions.socialSecurity = 10_500;
input.deductions.healthInsurance = 30_000;
input.deductions.parents = 2;
const result = calculate(input);
const plan = planSuggestions(input);

describe('export', () => {
  it('ข้อความสรุปมีตัวเลขสำคัญและคำถามปิดท้าย', () => {
    const t = buildSummaryText(input, result, plan, '(เงินเดือน 50,000)');
    expect(t).toContain('เงินเดือน โบนัส (40(1)): 700,000 บาท');
    expect(t).toContain('ประกันสุขภาพตนเอง: 30,000 → 25,000 บาท (เกินเพดาน)');
    expect(t).toContain('อุปการะบิดามารดา: 2 คน → 60,000 บาท');
    expect(t).toContain(`ภาษีที่ต้องเสีย: ${Math.round(result.tax).toLocaleString('en-US')} บาท`);
    expect(t).toContain('RMF: จ่ายเพิ่มได้อีก');
    expect(t).toContain('(เงินเดือน 50,000)');
    expect(t.trim().endsWith('เป้าหมายการเงินของฉัน')).toBe(true);
  });

  it('CSV มี BOM หัวตาราง และ escape เครื่องหมายจุลภาค', () => {
    const csv = buildCsv(input, result, plan);
    expect(csv.startsWith('﻿หมวด,รายการ,ยอดที่กรอก')).toBe(true);
    expect(csv).toContain('ค่าลดหย่อน,ประกันสุขภาพตนเอง,30000,25000');
    expect(csv).toContain(`ผลการคำนวณ,ภาษีที่ต้องเสีย,,${result.tax}`);
    expect(csv).toContain('"ThaiESG / ThaiESGX (เงินใหม่)"'.replace(/"/g, '') ); // ไม่มี comma จึงไม่ต้อง quote
    expect(csv.split('\r\n').every((line) => line === '' || line.split(',').length >= 4 || line.includes('"'))).toBe(true);
  });
});
