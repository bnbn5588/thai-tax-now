# คำนวณภาษีเงินได้บุคคลธรรมดา ปี 2569

เว็บคำนวณภาษีและวางแผนลดหย่อน สำหรับปีภาษี 2569 (ยื่นแบบ ม.ค.–มี.ค. 2570)
คำนวณในเบราว์เซอร์ทั้งหมด ไม่มี backend และไม่ส่งข้อมูลออกไป (จำค่าไว้ใน localStorage ของผู้ใช้)

## คำสั่ง

```bash
npm install
npm run dev     # เปิดเครื่อง dev
npm test        # unit tests ของ engine คำนวณภาษี
npm run build   # build ไปที่ dist/
```

## โครงสร้าง

- `src/rules/2569.ts` — อัตราภาษี เพดานค่าลดหย่อน และแหล่งอ้างอิง (ปีใหม่ให้เพิ่มไฟล์ `2570.ts`)
- `src/tax/calc.ts` — engine คำนวณ + ตัววางแผนลดหย่อน
- `src/tax/calc.test.ts` — ตัวอย่างที่ตรวจคำตอบด้วยมือ
- `src/App.tsx` — หน้าเว็บ

## Deploy

Import repo นี้ใน Vercel (Framework: Vite) ค่าเริ่มต้นใช้ได้เลย: build `npm run build`, output `dist`

> ใช้เพื่อประมาณการเท่านั้น ไม่ใช่คำแนะนำทางภาษี
