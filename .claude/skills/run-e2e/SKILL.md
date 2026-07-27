---
name: run-e2e
description: รัน E2E test suite ของ Khui AI ให้ถูกวิธี (ต้องมี dev server ก่อน) และอ่านผลแบบ 4-tier. ใช้เมื่อผู้ใช้ขอ "รันเทส", "test", "เช็คว่าพัง", "npm test", "E2E", "verify".
---

# รัน E2E ของ Khui AI

Test suite นี้เป็น **opaque-box** — ยิง HTTP จริงใส่เซิร์ฟเวอร์จริง และ **เขียน `prisma/dev.db` จริง**
ไม่ใช่ mock ดังนั้นต้องมี server รันอยู่ก่อนเสมอ ไม่งั้น fail ทุกเคส

## ลำดับที่ถูกต้อง

1. เช็คว่ามี dev server อยู่แล้วหรือไม่ (`http://localhost:3000`)
2. ถ้าไม่มี — สตาร์ตแบบ background/preview ไม่ใช่ foreground:
   ```bash
   npm run dev
   ```
   รอจนขึ้น `Ready` ก่อน
3. รันเทส
   ```bash
   npm test
   ```
   custom port (PowerShell):
   ```bash
   $env:TEST_BASE_URL="http://localhost:8080"; npm test
   ```

## อ่านผล

| Tier | ไฟล์ | ครอบคลุม |
|---|---|---|
| 1 | `tests/tier1-feature-coverage.test.ts` | happy path 9 feature area (>=5 เคส/area) |
| 2 | `tests/tier2-boundary-corner.test.ts` | edge case, malformed input, authz, idempotency |
| 3 | `tests/tier3-cross-feature.test.ts` | cross-feature integration |
| 4 | `tests/tier4-real-world.test.ts` | real-world / stress |

Helper: `tests/helpers/test-client.ts` (fetch + `readSSEStream`), `tests/helpers/test-runner.ts`
รายละเอียด design เต็มอยู่ใน `TEST_INFRA.md`

## เวลาเทสแดง

- อ่าน error จริงจาก output ก่อน — **ห้ามแก้ test ให้ผ่าน** ถ้าไม่ได้พิสูจน์ว่า test ผิด
- แดงทั้งไฟล์พร้อมกัน = ปกติคือ server ไม่ได้รัน / port ผิด ไม่ใช่โค้ดพัง
- แดงเรื่อง check-in หรือ mission ซ้ำ = state ค้างใน `dev.db` จากรอบก่อน (idempotency by design)
  แจ้งผู้ใช้ก่อนจะ reseed — อย่า reset DB เอง
