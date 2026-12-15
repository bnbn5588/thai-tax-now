import { Fragment, useEffect, useMemo, useState } from 'react';
import { RULES_2569 as RULES } from './rules/2569';
import {
  calculate, emptyInput, planSuggestions, toLowerBracket,
  type DeductionKey, type Income, type TaxInput,
} from './tax/calc';
import { LABELS } from './labels';
import { buildCsv, buildSummaryText } from './tax/export';
import { annualSalary, applySimple, emptySimple, socialSecurityFromMonthly, type SimpleInput } from './tax/simple';

const STORAGE_KEY = 'thai-tax-2569:v1';
const UI_KEY = 'thai-tax-2569:ui:v1';
type Mode = 'simple' | 'detailed';
const fmt = (n: number) => Math.round(n).toLocaleString('th-TH');
const pct = (n: number) => `${(n * 100).toLocaleString('th-TH', { maximumFractionDigits: 2 })}%`;


type MoneyField = { key: DeductionKey; hint: string };
type CountField = { key: DeductionKey; hint: string; count: true; max?: number };
type Field = MoneyField | CountField;

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: 'ครอบครัว',
    fields: [
      { key: 'children', hint: 'คนละ 30,000 · อายุไม่เกิน 20 หรือ 20–25 ที่ยังเรียนอยู่', count: true },
      { key: 'childrenSecondPlus2561', hint: 'คนละ 60,000', count: true },
      { key: 'parents', hint: 'คนละ 30,000 · อายุ 60+ เงินได้ไม่เกิน 30,000/ปี · สูงสุด 4 คน', count: true, max: 4 },
      { key: 'disabled', hint: 'คนละ 60,000 · มีบัตรคนพิการ', count: true },
      { key: 'pregnancy', hint: 'จ่ายจริง ไม่เกิน 60,000' },
    ],
  },
  {
    title: 'ประกันและประกันสังคม',
    fields: [
      { key: 'socialSecurity', hint: 'ไม่เกิน 10,500 (875 × 12 เดือน)' },
      { key: 'lifeInsurance', hint: 'คุ้มครอง 10 ปีขึ้นไป · รวมกับประกันสุขภาพไม่เกิน 100,000' },
      { key: 'healthInsurance', hint: 'ไม่เกิน 25,000' },
      { key: 'spouseLifeInsurance', hint: 'ไม่เกิน 10,000 · คู่สมรสไม่มีเงินได้' },
      { key: 'parentsHealthInsurance', hint: 'รวมไม่เกิน 15,000' },
    ],
  },
  {
    title: 'กองทุนและการออมเพื่อเกษียณ',
    fields: [
      { key: 'pvd', hint: '15% ของค่าจ้าง · อยู่ในกลุ่มเกษียณ' },
      { key: 'gpf', hint: '30% ของค่าจ้าง · อยู่ในกลุ่มเกษียณ' },
      { key: 'teacherFund', hint: '15% ของค่าจ้าง · อยู่ในกลุ่มเกษียณ' },
      { key: 'nsf', hint: 'ไม่เกิน 30,000 · อยู่ในกลุ่มเกษียณ' },
      { key: 'rmf', hint: '30% ของเงินได้ ไม่เกิน 500,000 · อยู่ในกลุ่มเกษียณ' },
      { key: 'pensionInsurance', hint: 'ใช้ช่องประกันชีวิตที่เหลือก่อน แล้ว 15% ไม่เกิน 200,000 ในกลุ่มเกษียณ' },
      { key: 'thaiEsg', hint: '30% ของเงินได้ ไม่เกิน 300,000 · แยกจากกลุ่มเกษียณ · ถือ 5 ปี' },
      { key: 'esgxFromLtf', hint: 'ไม่เกิน 50,000/ปี · เฉพาะผู้ย้าย LTF ไป ESGX ในปี 2568' },
    ],
  },
  {
    title: 'บ้าน มาตรการรัฐ และอื่น ๆ',
    fields: [
      { key: 'homeLoanInterest', hint: 'ไม่เกิน 100,000' },
      { key: 'solar', hint: 'ไม่เกิน 200,000 · ติดตั้ง 3 มี.ค. 69–31 ธ.ค. 71 · ใช้สิทธิได้ครั้งเดียว' },
      { key: 'art', hint: 'ไม่เกิน 100,000 · ศิลปินแห่งชาติ/ศิลปาธร/ศิลปินที่ขึ้นทะเบียน' },
      { key: 'socialEnterprise', hint: 'ไม่เกิน 100,000' },
      { key: 'floodHouseRepair', hint: 'ไม่เกิน 100,000 · เฉพาะพื้นที่ประกาศภัยพิบัติ' },
      { key: 'floodCarRepair', hint: 'ไม่เกิน 30,000 · เฉพาะพื้นที่ประกาศภัยพิบัติ' },
    ],
  },
  {
    title: 'เงินบริจาค',
    fields: [
      { key: 'politicalDonation', hint: 'ไม่เกิน 10,000' },
      { key: 'donationEducation', hint: 'กรอกยอดจ่ายจริง หักได้ 2 เท่า ไม่เกิน 10% ของเงินได้หลังหักลดหย่อน' },
      { key: 'donationGeneral', hint: 'ไม่เกิน 10% ของเงินได้หลังหักลดหย่อน · วัดต้องผ่าน e-Donation' },
    ],
  },
];

const INCOME_FIELDS: { key: keyof Income; label: string; hint: string }[] = [
  { key: 'salary', label: 'เงินเดือน โบนัส (40(1))', hint: 'รวมทั้งปี ตามหนังสือรับรองการหักภาษี (50 ทวิ)' },
  { key: 'freelance', label: 'ค่าจ้างฟรีแลนซ์ ค่าคอมมิชชั่น (40(2))', hint: 'หักค่าใช้จ่าย 50% รวมกับ 40(1) ไม่เกิน 100,000' },
  { key: 'royalty', label: 'ค่าลิขสิทธิ์ (40(3))', hint: 'หัก 50% ไม่เกิน 100,000' },
  { key: 'interest', label: 'ดอกเบี้ย/ปันผลที่นำมารวม (40(4))', hint: 'ไม่มีค่าใช้จ่าย · ไม่รวมส่วนที่เลือกเสียภาษีแบบหัก ณ ที่จ่ายแล้วจบ' },
  { key: 'rent', label: 'ค่าเช่า (40(5))', hint: 'หักแบบเหมา 30%' },
  { key: 'professional', label: 'วิชาชีพอิสระ (40(6))', hint: 'หักแบบเหมา 30%' },
  { key: 'contract', label: 'รับเหมา (40(7))', hint: 'หักแบบเหมา 60%' },
  { key: 'other', label: 'เงินได้อื่น ๆ / ค้าขาย (40(8))', hint: 'หักแบบเหมา 60%' },
];

function NumberInput({ value, onChange, id }: { value: number; onChange: (n: number) => void; id: string }) {
  const [text, setText] = useState(value ? fmt(value) : '');
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setText(value ? fmt(value) : ''); }, [value, focused]);
  return (
    <input
      id={id} inputMode="numeric" placeholder="0" value={text}
      onFocus={() => { setFocused(true); setText(value ? String(value) : ''); }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.]/g, '');
        setText(raw);
        onChange(raw ? Number(raw) : 0);
      }}
    />
  );
}

function load(): TaxInput {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const base = emptyInput();
      return { ...base, ...saved, income: { ...base.income, ...saved.income }, deductions: { ...base.deductions, ...saved.deductions } };
    }
  } catch { /* ignore */ }
  return emptyInput();
}

function loadUi(): { mode: Mode; simple: SimpleInput } {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return { mode: saved.mode === 'detailed' ? 'detailed' : 'simple', simple: { ...emptySimple(), ...saved.simple } };
    }
  } catch { /* ignore */ }
  return { mode: 'simple', simple: emptySimple() };
}

export default function App() {
  const [input, setInput] = useState<TaxInput>(load);
  const [ui, setUi] = useState(loadUi);
  const { mode, simple } = ui;
  const isSimple = mode === 'simple';
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(input)); } catch { /* ignore */ } }, [input]);
  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* ignore */ } }, [ui]);
  const setSimple = (patch: Partial<SimpleInput>) => setUi((u) => ({ ...u, simple: { ...u.simple, ...patch } }));
  const setMode = (m: Mode) => setUi((u) => ({ ...u, mode: m }));

  const effective = useMemo(() => (isSimple ? applySimple(input, simple) : input), [isSimple, input, simple]);
  const result = useMemo(() => calculate(effective), [effective]);
  const plan = useMemo(() => planSuggestions(effective), [effective]);
  const lower = toLowerBracket(result);

  const setIncome = (k: keyof Income, v: number) => setInput((s) => ({ ...s, income: { ...s.income, [k]: v } }));
  const setDed = (k: DeductionKey, v: number) => setInput((s) => ({ ...s, deductions: { ...s.deductions, [k]: v } }));
  const applySuggestion = (k: DeductionKey, room: number) => setDed(k, input.deductions[k] + room);

  const hasIncome = result.grossIncome > 0;
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const summaryText = () => buildSummaryText(effective, result, plan,
    isSimple && (simple.monthly > 0 || simple.freelanceYearly > 0)
      ? `(${[simple.monthly > 0 && `เงินเดือน ${fmt(simple.monthly)} บาท/เดือน โบนัส ${simple.bonusMonths} เดือน`, simple.freelanceYearly > 0 && `รายได้ฟรีแลนซ์ประมาณ ${fmt(simple.freelanceYearly)} บาท/ปี`].filter(Boolean).join(' และ ')})`
      : undefined);
  const copySummary = async () => {
    const text = summaryText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(ok ? 'ok' : 'fail');
    }
    setTimeout(() => setCopied(null), 2500);
  };
  const downloadCsv = () => {
    const blob = new Blob([buildCsv(effective, result, plan)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'thai-tax-2569.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const allowedRows = (Object.entries(result.allowed) as [keyof typeof LABELS, number][]).filter(([, v]) => v > 0);

  return (
    <div className="page">
      <header>
        <h1>คำนวณภาษีเงินได้บุคคลธรรมดา ปี 2569</h1>
        <p className="muted">
          สำหรับยื่นแบบ ภ.ง.ด.90/91 ช่วง ม.ค.–มี.ค. 2570 · คำนวณในเบราว์เซอร์ของคุณเท่านั้น ไม่มีการส่งข้อมูลออกไป
        </p>
        <div className="tabs" role="tablist" aria-label="โหมดการกรอก">
          <button role="tab" aria-selected={isSimple} className={isSimple ? 'on' : ''} onClick={() => setMode('simple')}>แบบง่าย (เงินเดือน + ฟรีแลนซ์)</button>
          <button role="tab" aria-selected={!isSimple} className={!isSimple ? 'on' : ''} onClick={() => setMode('detailed')}>แบบละเอียด (หลายแหล่งรายได้)</button>
        </div>
      </header>

      <main className="layout">
        <div className="forms">
          {isSimple ? (
          <section className="card">
            <h2>รายได้ของคุณ</h2>
            <div className="field">
              <label htmlFor="s-monthly">เงินเดือนต่อเดือน<small>ก่อนหักภาษีและประกันสังคม</small></label>
              <NumberInput id="s-monthly" value={simple.monthly} onChange={(v) => setSimple({ monthly: v })} />
            </div>
            <div className="field">
              <label htmlFor="s-bonus">โบนัสทั้งปีกี่เดือน<small>ไม่มีใส่ 0 · ใส่ทศนิยมได้ เช่น 1.5</small></label>
              <input id="s-bonus" type="number" min={0} step={0.5} value={simple.bonusMonths || ''} placeholder="0"
                onChange={(e) => setSimple({ bonusMonths: Math.max(0, Number(e.target.value) || 0) })} />
            </div>
            <div className="field">
              <label htmlFor="s-pvd">หักเข้ากองทุนสำรองเลี้ยงชีพ (PVD) กี่ %<small>ไม่มีใส่ 0 · ดูได้จากสลิปเงินเดือน</small></label>
              <input id="s-pvd" type="number" min={0} max={15} step={1} value={simple.pvdPercent || ''} placeholder="0"
                onChange={(e) => setSimple({ pvdPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} />
            </div>
            <div className="field">
              <label htmlFor="s-freelance">รายได้ฟรีแลนซ์ทั้งปี (ประมาณ)<small>งานรับจ้างที่ถูกหัก ณ ที่จ่าย 3% (40(2)) · ไม่มีใส่ 0</small></label>
              <NumberInput id="s-freelance" value={simple.freelanceYearly} onChange={(v) => setSimple({ freelanceYearly: v })} />
            </div>
            <label className="check">
              <input type="checkbox" checked={simple.autoSocialSecurity} onChange={(e) => setSimple({ autoSocialSecurity: e.target.checked })} />
              จ่ายประกันสังคม (หักอัตโนมัติ {fmt(socialSecurityFromMonthly(simple.monthly))} บาท/ปี)
            </label>
            {(simple.monthly > 0 || simple.freelanceYearly > 0) && (
              <p className="muted small">
                รายได้ทั้งปีประมาณ <b>{fmt(annualSalary(simple) + simple.freelanceYearly)} บาท</b>
                {simple.monthly > 0 && simple.freelanceYearly > 0 && <> (เงินเดือน {fmt(annualSalary(simple))} + ฟรีแลนซ์ {fmt(simple.freelanceYearly)})</>}
                {simple.pvdPercent > 0 && <> · PVD ทั้งปี {fmt(effective.deductions.pvd)} บาท</>}
              </p>
            )}
          </section>
          ) : (
          <section className="card">
            <h2>รายได้ทั้งปี 2569</h2>
            {INCOME_FIELDS.map((f) => (
              <div className="field" key={f.key}>
                <label htmlFor={`inc-${f.key}`}>{f.label}<small>{f.hint}</small></label>
                <NumberInput id={`inc-${f.key}`} value={input.income[f.key]} onChange={(v) => setIncome(f.key, v)} />
              </div>
            ))}
            <div className="field">
              <label htmlFor="withheld">ภาษีที่ถูกหัก ณ ที่จ่ายแล้ว<small>รวมจาก 50 ทวิ ทุกใบ</small></label>
              <NumberInput id="withheld" value={input.withheld} onChange={(v) => setInput((s) => ({ ...s, withheld: v }))} />
            </div>
            <label className="check">
              <input type="checkbox" checked={input.senior} onChange={(e) => setInput((s) => ({ ...s, senior: e.target.checked }))} />
              อายุ 65 ปีขึ้นไป หรือเป็นผู้พิการ (ยกเว้นเงินได้ 190,000)
            </label>
          </section>
          )}

          <section className="card">
            <h2>{isSimple ? 'มีค่าลดหย่อนอื่นไหม?' : 'ค่าลดหย่อน'}</h2>
            <p className="muted small">
              ค่าลดหย่อนส่วนตัว 60,000 ได้อัตโนมัติ{isSimple && ' · ไม่มีหรือยังไม่รู้ ข้ามไปได้เลย ดูคำแนะนำด้านขวาว่าควรซื้ออะไรเพิ่ม'}
            </p>
            <label className="check">
              <input type="checkbox" checked={input.deductions.spouse}
                onChange={(e) => setInput((s) => ({ ...s, deductions: { ...s.deductions, spouse: e.target.checked } }))} />
              มีคู่สมรสที่ไม่มีเงินได้ (60,000)
            </label>
            {SECTIONS.map((sec) => (
              <details key={sec.title} open={!isSimple && (sec.title === 'กองทุนและการออมเพื่อเกษียณ' || sec.title === 'ประกันและประกันสังคม')}>
                <summary>{sec.title}</summary>
                {sec.fields.filter((f) => !(isSimple && (f.key === 'socialSecurity' || f.key === 'pvd'))).map((f) => {
                  const allowed = result.allowed[f.key] ?? 0;
                  const entered = input.deductions[f.key];
                  const capped = !('count' in f) && entered > 0 && allowed < entered * (f.key === 'donationEducation' ? 2 : 1) - 0.5;
                  return (
                    <div className="field" key={f.key}>
                      <label htmlFor={`d-${f.key}`}>
                        {LABELS[f.key]}<small>{f.hint}</small>
                        {capped && <small className="warn">ใช้สิทธิได้จริง {fmt(allowed)} บาท (เกินเพดาน)</small>}
                      </label>
                      {'count' in f ? (
                        <input id={`d-${f.key}`} type="number" min={0} max={f.max ?? 20} value={entered || ''} placeholder="0"
                          onChange={(e) => setDed(f.key, Math.max(0, Math.min(f.max ?? 20, Number(e.target.value) || 0)))} />
                      ) : (
                        <NumberInput id={`d-${f.key}`} value={entered} onChange={(v) => setDed(f.key, v)} />
                      )}
                    </div>
                  );
                })}
              </details>
            ))}
            <p className="muted small">กลุ่มเกษียณ (PVD, กบข., กองทุนครู, กอช., RMF, ประกันบำนาญ) ใช้ไปแล้ว {fmt(result.retirementGroupUsed)} / 500,000</p>
            <button className="link" onClick={() => { if (confirm('ล้างข้อมูลทั้งหมด?')) { setInput(emptyInput()); setSimple(emptySimple()); } }}>ล้างข้อมูลทั้งหมด</button>
          </section>
        </div>

        <aside className="results">
          <section className="card summary">
            <h2>ผลการคำนวณ</h2>
            <div className="big">
              <span className="muted">ภาษีที่ต้องเสียทั้งปี</span>
              <strong>{fmt(result.tax)} บาท</strong>
              {result.tax > 0 && <span className="muted">เฉลี่ยเดือนละ {fmt(result.tax / 12)} บาท</span>}
            </div>
            {result.withheld > 0 && (
              <div className={`balance ${result.balance > 0 ? 'pay' : 'refund'}`}>
                {result.balance > 0 ? `ต้องจ่ายเพิ่ม ${fmt(result.balance)} บาท` : `ได้คืน ${fmt(-result.balance)} บาท`}
              </div>
            )}
            <dl>
              <dt>เงินได้รวม</dt><dd>{fmt(result.grossIncome)}</dd>
              {result.exempt > 0 && <><dt>เงินได้ยกเว้น</dt><dd>−{fmt(result.exempt)}</dd></>}
              <dt>หักค่าใช้จ่าย</dt><dd>−{fmt(result.expenses)}</dd>
              <dt>หักค่าลดหย่อน</dt><dd>−{fmt(result.totalDeductions)}</dd>
              {result.totalDonations > 0 && <><dt>หักเงินบริจาค</dt><dd>−{fmt(result.totalDonations)}</dd></>}
              <dt className="strong">เงินได้สุทธิ</dt><dd className="strong">{fmt(result.netIncome)}</dd>
              <dt>อัตราภาษีขั้นสูงสุดที่โดน</dt><dd>{pct(result.marginalRate)}</dd>
              <dt>อัตราภาษีเฉลี่ยจากเงินได้รวม</dt><dd>{pct(result.effectiveRate)}</dd>
            </dl>
            {result.minimumTax > result.progressiveTax && (
              <p className="warn small">ใช้ภาษีขั้นต่ำ 0.5% ของเงินได้ที่ไม่ใช่เงินเดือน ({fmt(result.minimumTax)}) เพราะสูงกว่าภาษีอัตราก้าวหน้า ({fmt(result.progressiveTax)})</p>
            )}
            <Brackets net={result.netIncome} />
          </section>

          {hasIncome && (
            <section className="card">
              <h2>ควรลดหย่อนเพิ่มไหม?</h2>
              {result.tax === 0 ? (
                <p>ตอนนี้ไม่ต้องเสียภาษีแล้ว ไม่ต้องลดหย่อนเพิ่ม</p>
              ) : (
                <>
                  {lower && (
                    <p>
                      ตอนนี้ถึงขั้นภาษี <b>{pct(lower.currentRate)}</b> ทุก 1,000 บาทที่ลดหย่อนเพิ่มจะประหยัดภาษีได้ <b>{fmt(lower.currentRate * 1000)} บาท</b>
                      {' '}ถ้าลดหย่อนเพิ่มอีก <b>{fmt(lower.need)} บาท</b> จะลงไปขั้น {pct(lower.nextRate)}
                    </p>
                  )}
                  {plan.length === 0 ? (
                    <p className="muted">รายการที่ซื้อเพิ่มได้เต็มเพดานหมดแล้ว</p>
                  ) : (
                    <table className="plan">
                      <thead><tr><th>รายการ</th><th>จ่ายเพิ่มได้อีก</th><th>ประหยัดภาษี</th><th></th></tr></thead>
                      <tbody>
                        {plan.map((p) => (
                          <tr key={p.key}>
                            <td>{LABELS[p.key]}</td>
                            <td>{fmt(p.room)}</td>
                            <td className="save">{fmt(p.saving)}</td>
                            <td><button className="small-btn" onClick={() => applySuggestion(p.key, p.room)} title="ลองใส่ยอดนี้">+ ลองใส่</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <p className="muted small">
                    ตัวเลขประหยัดภาษีคิดทีละรายการ ถ้าใส่หลายรายการพร้อมกันอาจประหยัดได้น้อยกว่าผลรวม เพราะติดเพดานร่วมหรือลงไปขั้นภาษีที่ต่ำลง
                    กด "ลองใส่" แล้วตารางจะคำนวณใหม่ · RMF และ ThaiESG ต้องซื้อภายใน 31 ธ.ค. 2569
                  </p>
                </>
              )}
            </section>
          )}

          {hasIncome && (
            <section className="card">
              <h2>ส่งออกผลลัพธ์</h2>
              <p className="muted small">คัดลอกสรุปไปวางในแชท AI (เช่น Claude) เพื่อขอคำแนะนำต่อ หรือดาวน์โหลดเป็น CSV เปิดใน Excel/Google Sheets</p>
              <div className="actions">
                <button className="btn primary" onClick={copySummary}>
                  {copied === 'ok' ? '✓ คัดลอกแล้ว' : copied === 'fail' ? 'คัดลอกไม่สำเร็จ' : '📋 คัดลอกสรุปไปถาม AI'}
                </button>
                <button className="btn" onClick={downloadCsv}>⬇ ดาวน์โหลด CSV</button>
              </div>
              <details className="preview">
                <summary>ดูข้อความที่จะคัดลอก</summary>
                <pre>{summaryText()}</pre>
              </details>
            </section>
          )}

          {allowedRows.length > 0 && (
            <section className="card">
              <h2>ค่าลดหย่อนที่ใช้ได้จริง</h2>
              <dl>
                {allowedRows.map(([k, v]) => (<Fragment key={k}><dt>{LABELS[k]}</dt><dd>{fmt(v)}</dd></Fragment>))}
              </dl>
            </section>
          )}
        </aside>
      </main>

      <footer className="muted small">
        <p>
          ใช้เพื่อประมาณการเท่านั้น ไม่ใช่คำแนะนำทางภาษี · กฎภาษีตรวจสอบล่าสุด 15 ธ.ค. 2569 จาก
          {' '}<a href="https://www.krungsri.com/th/krungsri-the-coach/taxes/tax-knowledge/tax-deduction-guide" target="_blank" rel="noreferrer">Krungsri</a>,
          {' '}<a href="https://www.itax.in.th/pedia/%E0%B8%84%E0%B9%88%E0%B8%B2%E0%B8%A5%E0%B8%94%E0%B8%AB%E0%B8%A2%E0%B9%88%E0%B8%AD%E0%B8%99/" target="_blank" rel="noreferrer">iTAX</a>
          {' '}และ <a href="https://www.rd.go.th" target="_blank" rel="noreferrer">กรมสรรพากร</a>
        </p>
        <p>
          ไม่รวม: SSF (ใช้ปี 2569 ไม่ได้แล้ว), ช้อปดีมีคืน/Easy E-Receipt (ไม่มีมาตรการสำหรับปี 2569), การหักค่าใช้จ่ายตามจริง
          และอัตราเหมาพิเศษของ 40(5)–40(8) (ใช้อัตราทั่วไป)
        </p>
      </footer>
    </div>
  );
}

function Brackets({ net }: { net: number }) {
  const shown = RULES.brackets.filter((b, i) => i < 5 || net > RULES.brackets[i - 1].upTo);
  return (
    <div className="brackets" aria-label="ขั้นบันไดภาษี">
      {shown.map((b, i) => {
        const lower = i === 0 ? 0 : RULES.brackets[i - 1].upTo;
        const active = net > lower && (net <= b.upTo || !Number.isFinite(b.upTo));
        const fill = net <= lower ? 0 : !Number.isFinite(b.upTo) ? 1 : Math.min(1, (net - lower) / (b.upTo - lower));
        return (
          <div key={i} className={`step ${active ? 'active' : ''}`}>
            <span className="rate">{pct(b.rate)}</span>
            <span className="bar"><span style={{ width: `${fill * 100}%` }} /></span>
            <span className="range">{Number.isFinite(b.upTo) ? `≤ ${fmt(b.upTo)}` : `> ${fmt(lower)}`}</span>
          </div>
        );
      })}
    </div>
  );
}
