import type { DeductionKey, Income } from './tax/calc';

export const LABELS: Record<DeductionKey | 'personal' | 'spouse', string> = {
  personal: 'ส่วนตัว', spouse: 'คู่สมรส (ไม่มีเงินได้)', children: 'บุตร', childrenSecondPlus2561: 'บุตรคนที่ 2+ (เกิดตั้งแต่ 2561)',
  parents: 'อุปการะบิดามารดา', disabled: 'อุปการะผู้พิการ', pregnancy: 'ฝากครรภ์และคลอดบุตร',
  socialSecurity: 'ประกันสังคม', lifeInsurance: 'ประกันชีวิต', healthInsurance: 'ประกันสุขภาพตนเอง',
  spouseLifeInsurance: 'ประกันชีวิตคู่สมรส', parentsHealthInsurance: 'ประกันสุขภาพบิดามารดา',
  pensionInsurance: 'ประกันชีวิตแบบบำนาญ', pvd: 'กองทุนสำรองเลี้ยงชีพ (PVD)', gpf: 'กบข.',
  teacherFund: 'กองทุนสงเคราะห์ครูโรงเรียนเอกชน', nsf: 'กอช.', rmf: 'RMF', thaiEsg: 'ThaiESG / ThaiESGX (เงินใหม่)',
  esgxFromLtf: 'ThaiESGX ส่วนที่ย้ายจาก LTF', homeLoanInterest: 'ดอกเบี้ยเงินกู้ซื้อบ้าน',
  socialEnterprise: 'ลงทุนวิสาหกิจเพื่อสังคม', politicalDonation: 'บริจาคพรรคการเมือง', art: 'ซื้องานศิลปะ',
  solar: 'ติดตั้งโซลาร์เซลล์', floodHouseRepair: 'ซ่อมบ้านจากน้ำท่วม', floodCarRepair: 'ซ่อมรถจากน้ำท่วม',
  donationEducation: 'บริจาคการศึกษา/กีฬา/รพ.รัฐ (2 เท่า)', donationGeneral: 'บริจาคทั่วไป',
};

export const INCOME_LABELS: Record<keyof Income, string> = {
  salary: 'เงินเดือน โบนัส (40(1))', freelance: 'ค่าจ้างฟรีแลนซ์ ค่าคอมมิชชั่น (40(2))', royalty: 'ค่าลิขสิทธิ์ (40(3))',
  interest: 'ดอกเบี้ย/ปันผล (40(4))', rent: 'ค่าเช่า (40(5))', professional: 'วิชาชีพอิสระ (40(6))',
  contract: 'รับเหมา (40(7))', other: 'เงินได้อื่น ๆ (40(8))',
};
