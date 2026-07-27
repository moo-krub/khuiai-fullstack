---
name: add-api-route
description: เพิ่ม API endpoint ใหม่ใน Khui AI ตามแพทเทิร์นของโปรเจกต์ (auth guard, error shape, select, ownership check) พร้อม test ใน tier1/tier2. ใช้เมื่อผู้ใช้ขอ "เพิ่ม API", "สร้าง endpoint", "ทำ route ใหม่", "add API route".
---

# เพิ่ม API route ใน Khui AI

## ขั้นตอน

1. **หา route ใกล้เคียงที่มีอยู่แล้ว** ใน `src/app/api/` แล้วอ่านก่อนเขียน — เลียนแบบไฟล์นั้น
   - ต้องมี auth → ดู `src/app/api/characters/route.ts` (POST)
   - เป็น public read → ดู `src/app/api/horoscope/[sign]/route.ts`
   - ตรวจสิทธิ์เจ้าของ → ดู `src/app/api/conversations/[id]/messages/route.ts`
2. ถ้าต้องเพิ่ม field/model → แก้ `prisma/schema.prisma` แล้ว `npx prisma format` + `npx prisma validate`
   (**ถามผู้ใช้ก่อน** ทุกครั้งที่จะ `db push` / `migrate` เพราะ `prisma/dev.db` มีข้อมูลจริงอยู่)
3. เขียน route ตามโครงนี้
4. เพิ่ม test อย่างน้อย 1 happy path ใน `tests/tier1-feature-coverage.test.ts` และ 1 edge case ใน `tests/tier2-boundary-corner.test.ts`
5. รัน `npx tsc --noEmit` แล้ว `npm test` (ต้องมี `npm run dev` รันอยู่)
6. อัปเดต endpoint list ใน `PROJECT.md` ถ้าเป็น contract ใหม่

## โครงมาตรฐาน

```ts
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { field } = await request.json();
    if (!field) return NextResponse.json({ error: 'field is required' }, { status: 400 });

    const record = await db.thing.findUnique({ where: { id: params.id } });
    if (!record) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (record.userId !== authUser.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updated = await db.thing.update({
      where: { id: params.id },
      data: { field },
      select: { id: true, field: true, createdAt: true },
    });
    return NextResponse.json({ thing: updated });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```

## กฎที่ห้ามพลาด

- **ใส่ `select` ทุก query** — ห้ามหลุด `passwordHash` หรือ field ภายในออกไป
- error shape ต้องเป็น `{ error: string }` เท่านั้น + status code ตามตาราง 400/401/403/404/500
- ตอบสำเร็จ: single resource ห่อเป็น object (`{ character }`), list คืน array ตรงๆ
- auth = `Authorization: Bearer <token>` เท่านั้น (ไม่มี cookie auth ฝั่ง API)
- อย่าเปลี่ยน SSE wire format (`data: {"content":"..."}\n\n` + `data: [DONE]\n\n`) — tests ผูกกับมัน
- ไม่ต้อง log error ออก console ใน catch — โปรเจกต์นี้ใช้ `catch {}` เปล่าทั้งหมด
