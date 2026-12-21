/**
 * Seeds every piece of site content the UI used to hardcode: banners, the tag
 * catalog, card badges, explore rails, coin bundles and horoscope copy.
 *
 * Run: npm run db:seed:site
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const BANNERS = [
  { placement: 'HERO', title: 'เช็คอินรายวัน', description: 'รับคอยน์ฟรี! และร่วมกิจกรรมแจกคอยน์อื่นๆ', href: '/profile', gradientFrom: '#EE4036', gradientTo: '#FAAF40' },
  { placement: 'HERO', title: 'สร้างตัวละครของคุณเอง', description: 'ออกแบบบุคลิก เรื่องราว และปล่อยให้คนอื่นได้คุย', href: '/creator', gradientFrom: '#8B5CF6', gradientTo: '#6366F1' },
  { placement: 'HERO', title: 'ดูดวงไพ่ทาโรต์ประจำวัน', description: 'เปิดไพ่ดูดวงความรัก การงาน และความสัมพันธ์', href: '/horoscope', gradientFrom: '#0EA5E9', gradientTo: '#22C55E' },
  { placement: 'SIDEBAR', title: 'ดูดวงไพ่ทาโรต์ประจำวัน', description: 'ไม่ว่าจะเป็นดวงของคุณ หรือ ความสัมพันธ์ของคุณและตัวละคร', href: '/horoscope', gradientFrom: '#EE4036', gradientTo: '#FAAF40' },
  { placement: 'SIDEBAR', title: 'เช็คอินรายวัน', description: 'รับคอยน์ฟรี! และร่วมกิจกรรมแจกคอยน์อื่นๆ', href: '/profile', gradientFrom: '#F4B208', gradientTo: '#EE4036' },
  { placement: 'SIDEBAR', title: 'จัดอันดับของขวัญ', description: 'ดูว่าตัวละครไหนได้รับของขวัญมากที่สุด', href: '/leaderboard', gradientFrom: '#8B5CF6', gradientTo: '#EC4899' },
];

/** key, label (ไทย), group (7-facet Thai novel & RP taxonomy), filterRow shown on the explore page */
const TAGS: [string, string, string, string | null][] = [
  // 1. ระดับเนื้อหา & ธง
  ['PG', 'PG', 'ระดับเนื้อหา & ธง', 'type'],
  ['NC', 'NC', 'ระดับเนื้อหา & ธง', 'type'],
  ['18+', '18+', 'ระดับเนื้อหา & ธง', null],
  ['ธงเขียว', 'ธงเขียว', 'ระดับเนื้อหา & ธง', 'type'],
  ['ธงเหลือง', 'ธงเหลือง', 'ระดับเนื้อหา & ธง', 'type'],
  ['ธงแดง', 'ธงแดง', 'ระดับเนื้อหา & ธง', 'type'],
  ['ธงดำ', 'ธงดำ', 'ระดับเนื้อหา & ธง', null],
  ['ธงขาว', 'ธงขาว', 'ระดับเนื้อหา & ธง', null],
  ['นอกกาย', 'นอกกาย', 'ระดับเนื้อหา & ธง', 'type'],
  ['นอกใจ', 'นอกใจ', 'ระดับเนื้อหา & ธง', 'type'],

  // 2. เพศและอัตลักษณ์ (รวม BL/GL/Sapphic)
  ['Male', 'ชาย', 'เพศและอัตลักษณ์', 'type'],
  ['Female', 'หญิง', 'เพศและอัตลักษณ์', 'type'],
  ['mlm', 'BL / mlm', 'เพศและอัตลักษณ์', null],
  ['wlw', 'GL / wlw', 'เพศและอัตลักษณ์', null],
  ['แซฟฟิก', 'แซฟฟิก', 'เพศและอัตลักษณ์', null],
  ['อัลฟ่า', 'อัลฟ่า', 'เพศและอัตลักษณ์', null],
  ['โอเมก้า', 'โอเมก้า', 'เพศและอัตลักษณ์', null],
  ['อินิกม่า', 'อินิกม่า', 'เพศและอัตลักษณ์', null],

  // 3. บทบาทและอาชีพ
  ['ท่านประธาน', 'ท่านประธาน', 'บทบาท', 'role'],
  ['นักธุรกิจ', 'นักธุรกิจ', 'บทบาท', 'role'],
  ['มาเฟีย', 'มาเฟีย', 'บทบาท', 'role'],
  ['วิศวะ', 'วิศวะ', 'บทบาท', 'role'],
  ['หมอ', 'หมอ', 'บทบาท', 'role'],
  ['นักแข่ง F1', 'นักแข่ง F1', 'บทบาท', 'role'],
  ['สตรีมเมอร์', 'สตรีมเมอร์', 'บทบาท', null],
  ['ตำรวจ', 'ตำรวจ', 'บทบาท', null],
  ['ทหาร', 'ทหาร', 'บทบาท', null],
  ['นักศึกษา', 'นักศึกษา', 'บทบาท', 'role'],
  ['ตัวร้าย', 'ตัวร้าย', 'บทบาท', 'role'],
  ['ขุนนาง', 'ขุนนาง', 'บทบาท', 'role'],
  ['นักกีฬา', 'นักกีฬา', 'บทบาท', 'role'],
  ['ไอดอล', 'ไอดอล', 'บทบาท', 'role'],
  ['ฮีโร่', 'ฮีโร่', 'บทบาท', null],
  ['ศิลปิน', 'ศิลปิน', 'บทบาท', null],
  ['ช่างสัก', 'ช่างสัก', 'บทบาท', null],
  ['นักแสดง', 'นักแสดง', 'บทบาท', null],
  ['พนักงานออฟฟิศ', 'พนักงานออฟฟิศ', 'บทบาท', null],
  ['บาร์เทนเดอร์', 'บาร์เทนเดอร์', 'บทบาท', null],
  ['อัศวิน', 'อัศวิน', 'บทบาท', null],
  ['เจ้าหญิง', 'เจ้าหญิง', 'บทบาท', null],
  ['รัชทายาท', 'รัชทายาท', 'บทบาท', null],
  ['แม่มด', 'แม่มด', 'บทบาท', null],
  ['พ่อมด', 'พ่อมด', 'บทบาท', null],
  ['เทพเจ้า', 'เทพเจ้า', 'บทบาท', null],

  // 4. แนวเรื่อง & โลกนิยาย
  ['โอเมก้าเวิร์ส', 'โอเมก้าเวิร์ส', 'แนวเรื่อง', null],
  ['ไทยไสยศาสตร์', 'ไทยไสยศาสตร์', 'แนวเรื่อง', null],
  ['พญานาค', 'พญานาค', 'แนวเรื่อง', null],
  ['ไทยโบราณ', 'ไทยโบราณ', 'แนวเรื่อง', null],
  ['จีนย้อนยุค', 'จีนย้อนยุค', 'แนวเรื่อง', null],
  ['เทพเซียน', 'เทพเซียน', 'แนวเรื่อง', null],
  ['แนวระบบ', 'แนวระบบ', 'แนวเรื่อง', null],
  ['ทะลุมิติ', 'ทะลุมิติ', 'แนวเรื่อง', null],
  ['เกิดใหม่', 'เกิดใหม่', 'แนวเรื่อง', null],
  ['แฟนตาซี', 'แฟนตาซี', 'แนวเรื่อง', null],
  ['ไซไฟ', 'ไซไฟ', 'แนวเรื่อง', null],
  ['อนิเมะ', 'อนิเมะ', 'แนวเรื่อง', null],
  ['ดราม่า', 'ดราม่า', 'แนวเรื่อง', null],
  ['ตลก', 'ตลก', 'แนวเรื่อง', null],
  ['ลึกลับ', 'ลึกลับ', 'แนวเรื่อง', null],
  ['วิญญาณ', 'วิญญาณ', 'แนวเรื่อง', null],
  ['มนุษย์สัตว์', 'มนุษย์สัตว์', 'แนวเรื่อง', null],

  // 5. บุคลิกและนิสัย
  ['คลั่งรัก', 'คลั่งรัก', 'บุคลิก', null],
  ['ฮอตเนิร์ด', 'ฮอตเนิร์ด', 'บุคลิก', null],
  ['ร้ายลึก', 'ร้ายลึก', 'บุคลิก', null],
  ['ปากแซ่บ', 'ปากแซ่บ', 'บุคลิก', null],
  ['ซึนเดเระ', 'ซึนเดเระ', 'บุคลิก', null],
  ['ยันเดเระ', 'ยันเดเระ', 'บุคลิก', null],
  ['เย็นชา', 'เย็นชา', 'บุคลิก', null],
  ['ขี้อาย', 'ขี้อาย', 'บุคลิก', null],
  ['ร่าเริง', 'ร่าเริง', 'บุคลิก', null],
  ['ปากร้าย', 'ปากร้าย', 'บุคลิก', null],
  ['สุขุม', 'สุขุม', 'บุคลิก', null],
  ['เจ้าเล่ห์', 'เจ้าเล่ห์', 'บุคลิก', null],
  ['สเปคในฝัน', 'สเปคในฝัน', 'บุคลิก', null],

  // 6. ความสัมพันธ์
  ['แฟน', 'แฟน', 'ความสัมพันธ์', null],
  ['แฟนเก่า', 'แฟนเก่า', 'ความสัมพันธ์', null],
  ['เพื่อนสนิท', 'เพื่อนสนิท', 'ความสัมพันธ์', null],
  ['เฟรนด์โซน', 'เฟรนด์โซน', 'ความสัมพันธ์', null],
  ['คนในความลับ', 'คนในความลับ', 'ความสัมพันธ์', null],
  ['รุ่นพี่', 'รุ่นพี่', 'ความสัมพันธ์', null],
  ['คลุมถุงชน', 'คลุมถุงชน', 'ความสัมพันธ์', null],
  ['คู่หมั้น', 'คู่หมั้น', 'ความสัมพันธ์', null],
  ['พี่ชาย', 'พี่ชาย', 'ความสัมพันธ์', null],
  ['พี่สาว', 'พี่สาว', 'ความสัมพันธ์', null],
  ['ฝาแฝด', 'ฝาแฝด', 'ความสัมพันธ์', null],
  ['ศัตรู', 'ศัตรู', 'ความสัมพันธ์', null],

  // 7. รูปลักษณ์และเสน่ห์
  ['หนุ่มตี๋', 'หนุ่มตี๋', 'รูปลักษณ์', null],
  ['สาวแว่น', 'สาวแว่น', 'รูปลักษณ์', null],
  ['โบ้', 'โบ้', 'รูปลักษณ์', null],
  ['ทรงเอ', 'ทรงเอ', 'รูปลักษณ์', null],
];

const BADGES = [
  { emoji: '☺️', label: 'มีอีโมจิ' },
  { emoji: '🎹', label: 'มีเพลงประกอบ' },
];

const SECTIONS = [
  { key: 'for-you', emoji: '✨', title: 'สำหรับคุณ', source: 'FOR_YOU', tagKey: null },
  { key: 'exclusive', emoji: '🏠', title: 'ยอดนิยมบน Khui AI เท่านั้น', source: 'EXCLUSIVE', tagKey: null },
  { key: 'dream', emoji: '✨', title: 'ตัวละครสเปคในฝัน', source: 'TAG', tagKey: 'สเปคในฝัน' },
  { key: 'drama', emoji: '💔', title: 'ดราม่าน้ำตาแตก', source: 'TAG', tagKey: 'ดราม่า' },
];

const COIN_PACKAGES = [
  { coins: 100, priceThb: 29, bonus: 0, label: 'เริ่มต้น' },
  { coins: 300, priceThb: 79, bonus: 30, label: 'ยอดนิยม' },
  { coins: 500, priceThb: 119, bonus: 70, label: 'คุ้มค่า' },
  { coins: 1000, priceThb: 199, bonus: 200, label: 'พิเศษ' },
  { coins: 3000, priceThb: 499, bonus: 700, label: 'พรีเมียม' },
  { coins: 10000, priceThb: 1499, bonus: 3000, label: 'VIP' },
];

const HOROSCOPES = [
  { sign: 'aries', thaiName: 'เมษ', title: '♈ ราศีเมษ', description: 'วันนี้พลังงานของคุณสูงมาก! เป็นเวลาที่ดีในการเริ่มต้นโปรเจคใหม่ ความกล้าหาญของคุณจะนำพาความสำเร็จมาให้ ระวังเรื่องการตัดสินใจเร็วเกินไปนะ', luckyNumber: 7, luckyColor: 'แดง', compatibility: 'ราศีสิงห์', advice: 'ใช้พลังงานที่มีในทางสร้างสรรค์' },
  { sign: 'taurus', thaiName: 'พฤษภ', title: '♉ ราศีพฤษภ', description: 'ความมั่นคงและความอดทนของคุณจะได้รับรางวัลในวันนี้ เรื่องการเงินมีแนวโน้มดีขึ้น ควรพักผ่อนให้เพียงพอและเพลิดเพลินกับสิ่งเล็กๆ น้อยๆ รอบตัว', luckyNumber: 4, luckyColor: 'เขียว', compatibility: 'ราศีกันย์', advice: 'อย่าเร่งรีบ ค่อยๆ เป็นค่อยๆ ไป' },
  { sign: 'gemini', thaiName: 'เมถุน', title: '♊ ราศีเมถุน', description: 'ความคิดสร้างสรรค์ของคุณเป็นประกาย! วันนี้เหมาะกับการสื่อสารและเชื่อมต่อกับผู้คน ความเป็นคู่ในตัวคุณจะช่วยให้เข้าใจมุมมองต่างๆ ได้ดี', luckyNumber: 5, luckyColor: 'เหลือง', compatibility: 'ราศีตุลย์', advice: 'โฟกัสกับเป้าหมายหนึ่งอย่างก่อน' },
  { sign: 'cancer', thaiName: 'กรกฎ', title: '♋ ราศีกรกฎ', description: 'ความรู้สึกและสัญชาตญาณของคุณแม่นยำมากในวันนี้ ให้ใส่ใจกับคนที่คุณรักและสร้างบรรยากาศที่อบอุ่น บ้านและครอบครัวคือแหล่งพลังงานของคุณ', luckyNumber: 2, luckyColor: 'ขาว', compatibility: 'ราศีพิจิก', advice: 'เปิดใจรับสิ่งใหม่ๆ บ้าง' },
  { sign: 'leo', thaiName: 'สิงห์', title: '♌ ราศีสิงห์', description: 'คุณเปล่งแสงได้อย่างงดงามในวันนี้! ความมั่นใจและเสน่ห์ของคุณดึงดูดคนรอบข้าง เป็นเวลาดีในการแสดงความสามารถและรับการยอมรับ', luckyNumber: 1, luckyColor: 'ทอง', compatibility: 'ราศีเมษ', advice: 'แบ่งปันความสำเร็จกับผู้อื่นด้วย' },
  { sign: 'virgo', thaiName: 'กันย์', title: '♍ ราศีกันย์', description: 'ความละเอียดรอบคอบของคุณจะช่วยแก้ปัญหาได้อย่างดีเยี่ยม วันนี้เหมาะกับการจัดระเบียบชีวิตและวางแผนอนาคต สุขภาพดีขึ้นเมื่อดูแลตัวเองสม่ำเสมอ', luckyNumber: 6, luckyColor: 'น้ำตาล', compatibility: 'ราศีพฤษภ', advice: 'อย่าสมบูรณ์แบบจนเกินไป' },
  { sign: 'libra', thaiName: 'ตุลย์', title: '♎ ราศีตุลย์', description: 'ความสมดุลและความยุติธรรมคือแก่นแท้ของคุณ วันนี้ความสัมพันธ์มีความสำคัญมาก พยายามหาจุดกึ่งกลางในทุกสถานการณ์ ความงามรอบตัวจะสร้างแรงบันดาลใจ', luckyNumber: 3, luckyColor: 'ชมพู', compatibility: 'ราศีเมถุน', advice: 'ตัดสินใจด้วยตัวเองบ้าง อย่าลังเล' },
  { sign: 'scorpio', thaiName: 'พิจิก', title: '♏ ราศีพิจิก', description: 'พลังแห่งการเปลี่ยนแปลงอยู่ในมือคุณ! ความเข้มแข็งภายในและสัญชาตญาณลึกของคุณจะนำทางไปสู่ความจริง วันนี้เหมาะกับการค้นหาตัวเองอย่างลึกซึ้ง', luckyNumber: 8, luckyColor: 'แดงเข้ม', compatibility: 'ราศีกรกฎ', advice: 'วางใจผู้อื่นบ้าง ไม่ต้องแบกทุกอย่างคนเดียว' },
  { sign: 'sagittarius', thaiName: 'ธนู', title: '♐ ราศีธนู', description: 'จิตวิญญาณนักผจญภัยของคุณตื่นขึ้นแล้ว! วันนี้เป็นเวลาดีในการเรียนรู้สิ่งใหม่และขยายขอบเขตความคิด การเดินทางหรือการพบผู้คนใหม่จะเปิดประสบการณ์ดีๆ', luckyNumber: 9, luckyColor: 'ม่วง', compatibility: 'ราศีเมษ', advice: 'ให้ความสำคัญกับรายละเอียดด้วย' },
  { sign: 'capricorn', thaiName: 'มังกร', title: '♑ ราศีมังกร', description: 'ความพากเพียรและความทะเยอทะยานของคุณจะออกผลในวันนี้ การทำงานหนักกำลังจะได้รับการยอมรับ อย่าลืมพักผ่อนและชมเชยตัวเองด้วย', luckyNumber: 10, luckyColor: 'ดำ', compatibility: 'ราศีพฤษภ', advice: 'สร้างสมดุลระหว่างงานกับชีวิตส่วนตัว' },
  { sign: 'aquarius', thaiName: 'กุมภ์', title: '♒ ราศีกุมภ์', description: 'ความคิดล้ำสมัยของคุณทำให้โดดเด่นในสังคม! วันนี้เหมาะกับการมีส่วนร่วมในกิจกรรมกลุ่มและช่วยเหลือสังคม ความเป็นตัวของตัวเองคือจุดแข็งที่ดีที่สุด', luckyNumber: 11, luckyColor: 'ฟ้า', compatibility: 'ราศีเมถุน', advice: 'รับฟังความเห็นของผู้อื่นบ้าง' },
  { sign: 'pisces', thaiName: 'มีน', title: '♓ ราศีมีน', description: 'จินตนาการและความเห็นอกเห็นใจของคุณเป็นพรพิเศษในวันนี้ ให้ใช้ความรู้สึกและศิลปะในการแสดงออก การภาวนาหรือการทำสมาธิจะเสริมพลังจิตใจ', luckyNumber: 12, luckyColor: 'เขียวอมฟ้า', compatibility: 'ราศีกรกฎ', advice: 'อยู่กับปัจจุบัน อย่าหมกมุ่นกับอดีต' },
];

async function main() {
  await db.banner.deleteMany();
  for (const [i, b] of BANNERS.entries()) await db.banner.create({ data: { ...b, sortOrder: i } });
  console.log(`Banners: ${BANNERS.length}`);

  for (const [i, [key, label, group, filterRow]] of TAGS.entries()) {
    await db.tag.upsert({
      where: { key },
      update: { label, group, filterRow, sortOrder: i },
      create: { key, label, group, filterRow, sortOrder: i },
    });
  }
  console.log(`Tags: ${TAGS.length}`);

  for (const [i, b] of BADGES.entries()) {
    await db.badge.upsert({ where: { emoji: b.emoji }, update: { ...b, sortOrder: i }, create: { ...b, sortOrder: i } });
  }
  console.log(`Badges: ${BADGES.length}`);

  for (const [i, s] of SECTIONS.entries()) {
    await db.homeSection.upsert({ where: { key: s.key }, update: { ...s, sortOrder: i }, create: { ...s, sortOrder: i } });
  }
  console.log(`Home sections: ${SECTIONS.length}`);

  await db.coinPackage.deleteMany();
  for (const [i, p] of COIN_PACKAGES.entries()) await db.coinPackage.create({ data: { ...p, sortOrder: i } });
  console.log(`Coin packages: ${COIN_PACKAGES.length}`);

  for (const h of HOROSCOPES) {
    await db.horoscope.upsert({ where: { sign: h.sign }, update: h, create: h });
  }
  console.log(`Horoscopes: ${HOROSCOPES.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
