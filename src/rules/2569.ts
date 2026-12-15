/**
 * กฎภาษีเงินได้บุคคลธรรมดา ปีภาษี 2569 (ยื่นแบบ ม.ค.–มี.ค. 2570)
 *
 * ตรวจสอบเมื่อ 15 ธ.ค. 2569 จาก:
 * - Krungsri: https://www.krungsri.com/th/krungsri-the-coach/taxes/tax-knowledge/tax-deduction-guide (24 พ.ย. 2569)
 * - Krungsri ขั้นบันได: https://www.krungsri.com/th/krungsri-the-coach/taxes/tax-knowledge/how-to-calculate-personal-income-tax (7 ธ.ค. 2569)
 * - iTAX: https://www.itax.in.th/pedia/ค่าลดหย่อน/ (9 ธ.ค. 2569)
 * - ประกันสังคมเพดานค่าจ้าง 17,500 (875/เดือน) ตั้งแต่ 1 ม.ค. 2569: https://policywatch.thaipbs.or.th/article/life-226
 * - Thai ESG / ESGX: https://www.thairath.co.th/money/personal_finance/wealth_management/2967890
 *
 * หมายเหตุ:
 * - SSF ใช้ลดหย่อนปี 2569 ไม่ได้แล้ว
 * - ไม่มีมาตรการช้อปดีมีคืน / Easy E-Receipt สำหรับปีภาษี 2569 (ไม่พบมติ ครม.)
 * - ค่าซ่อมบ้าน/รถจากน้ำท่วม ใช้ได้เฉพาะพื้นที่ประกาศภัยพิบัติตามที่กรมสรรพากรกำหนด
 */
export const RULES_2569 = {
  taxYear: 2569,
  verifiedOn: '2569-12-15',

  brackets: [
    { upTo: 150_000, rate: 0 },
    { upTo: 300_000, rate: 0.05 },
    { upTo: 500_000, rate: 0.1 },
    { upTo: 750_000, rate: 0.15 },
    { upTo: 1_000_000, rate: 0.2 },
    { upTo: 2_000_000, rate: 0.25 },
    { upTo: 5_000_000, rate: 0.3 },
    { upTo: Infinity, rate: 0.35 },
  ],

  /** ภาษีขั้นต่ำ 0.5% ของเงินได้ที่ไม่ใช่ 40(1) เมื่อเงินได้ส่วนนั้น ≥ 120,000; ถ้าคำนวณได้ ≤ 5,000 ได้รับยกเว้น */
  minimumTax: { threshold: 120_000, rate: 0.005, exemptIfAtMost: 5_000 },

  /** เงินได้ยกเว้นสำหรับผู้อายุ 65 ปีขึ้นไป หรือผู้พิการ */
  seniorExemption: 190_000,

  expenses: {
    employment: { rate: 0.5, cap: 100_000 }, // 40(1)+40(2) รวมกัน
    royalty: { rate: 0.5, cap: 100_000 }, // 40(3)
    rent: { rate: 0.3 }, // 40(5) อัตราทั่วไป (บ้าน/อาคาร)
    professional: { rate: 0.3 }, // 40(6) (วิชาชีพการแพทย์ 60%)
    contract: { rate: 0.6 }, // 40(7)
    other: { rate: 0.6 }, // 40(8) อัตราทั่วไป
  },

  allowances: {
    personal: 60_000,
    spouse: 60_000,
    child: 30_000,
    childSecondPlusBorn2561: 60_000,
    parent: 30_000, // ต่อคน สูงสุด 4 คน
    maxParents: 4,
    disabled: 60_000, // ต่อคน
    pregnancy: 60_000, // ต่อการตั้งครรภ์
  },

  insurance: {
    socialSecurity: 10_500, // 875 × 12
    socialSecurityWageCeiling: 17_500, // ฐานค่าจ้างสูงสุดต่อเดือน ม.33 ปี 2569
    socialSecurityRate: 0.05,
    lifeAndHealthCombined: 100_000,
    life: 100_000,
    health: 25_000,
    spouseLife: 10_000,
    parentsHealth: 15_000,
    pension: { rate: 0.15, cap: 200_000 },
  },

  retirement: {
    groupCap: 500_000,
    pvd: { rate: 0.15, cap: 500_000 }, // PVD / กบข. / กองทุนสงเคราะห์ครูฯ (% ของค่าจ้าง)
    gpf: { rate: 0.3, cap: 500_000 }, // กบข.
    teacherFund: { rate: 0.15, cap: 500_000 },
    nsf: 30_000, // กอช.
    rmf: { rate: 0.3, cap: 500_000 },
  },

  funds: {
    thaiEsg: { rate: 0.3, cap: 300_000 }, // ThaiESG + ThaiESGX เงินใหม่ แยกจากกลุ่มเกษียณ
    esgxFromLtf: 50_000, // ส่วนที่ย้ายจาก LTF ปี 2568 ใช้ได้ปีละไม่เกิน 50,000 (2569–2572)
  },

  other: {
    homeLoanInterest: 100_000,
    socialEnterprise: 100_000,
    politicalDonation: 10_000,
    art: 100_000, // ซื้อ 1 ม.ค. 2568 – 31 ธ.ค. 2570
    solar: 200_000, // ติดตั้ง 3 มี.ค. 2569 – 31 ธ.ค. 2571 ใช้สิทธิได้ครั้งเดียว
    floodHouseRepair: 100_000,
    floodCarRepair: 30_000,
  },

  donation: { rate: 0.1, educationMultiplier: 2 },
} as const;

export type Rules = typeof RULES_2569;
