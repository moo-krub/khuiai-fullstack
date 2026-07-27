/**
 * Seeds the shared worlds shown under the "จักรวาล" tab.
 * Cover art starts as a remote URL; `npm run images:universes` pulls each file
 * into public/universes/ and rewrites the row to the local path.
 *
 * Run: npm run db:seed:universes
 */
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const CDN = 'https://img.khuiai.com/khuiai.appspot.com/';

interface Seed {
  name: string;
  tagline: string;
  characters: number;
  chats: number;
  image: string;
  tags: string;
}

const UNIVERSES: Seed[] = [
  { name: 'Aethrion: The Shattered Chronicles', tagline: 'สร้างตำนานของคุณใน Aethrion โลกที่ทุกการตัดสินใจมีราคาต้องจ่าย', characters: 5, chats: 314, image: 'universes/0qEttuQfdbd23aKoL2uNrbxp3ob2_1784986086462.jpeg', tags: 'แฟนตาซี,ผจญภัย,ดันเจี้ยน' },
  { name: 'เมื่อคุณได้เกิดใหม่เป็นอันเดส', tagline: 'ถูกอัญเชิญเป็นผู้กล้าแต่ถูกฆ่าในฐานะส่วนเกิน ก่อนเกิดใหม่เป็นอันเดสต่ำสุดพร้อมวิวัฒนาการไร้ขีดจำกัด', characters: 5, chats: 3900, image: 'universes/gL8IJhYU26dWYcwtHtn8zYVvMj82_1784873032247.jpeg', tags: 'เกิดใหม่,แฟนตาซี,ผจญภัย' },
  { name: 'มหาดาราจักร E.L. มนตราตัณหาเทพ', tagline: 'แดนเทพ E.L. สุดมั่งคั่ง รักใสๆ หัวใจฟู แต่ฉาก NC ร้อนแรงตัณหาดุเดือดระดับพริกสิบสวน', characters: 5, chats: 0, image: 'universes/q7mcQkk3i2PEzRS0HEfjqAErAn83_1784577616574.jpeg', tags: 'แฟนตาซี,NC,เทพเจ้า' },
  { name: 'เสวียนเทียน (玄天) - shadonic', tagline: 'ดินแห่งยุทธภพ', characters: 4, chats: 0, image: 'universe-drafts/main/pePTQbjRRUfqtRAE34tJiUUdkK73_main_image_1784690523055_45342tdm.jpeg', tags: 'จีนย้อนยุค,ผจญภัย' },
  { name: 'Cyberpunk Edgerunner', tagline: 'โลกแห่งอนาคตที่วิปริต', characters: 5, chats: 1500, image: 'universes/hPMznTOWgCOq09ZkpkpIDfDnr6T2_1784563383011.jpeg', tags: 'ไซไฟ,โลกอนาคต,แอคชัน' },
  { name: 'solo leveling', tagline: '', characters: 4, chats: 426, image: 'universes/wqaUV1ZYOedHw4hQY5TI4FJD2BS2_1784719410030.jpeg', tags: 'แอคชัน,ดันเจี้ยน,เกิดใหม่' },
  { name: 'CoL;Link', tagline: '"Onile คงต้องฝากเธอให้ลองมาดูแลสาว ๆ กลุ่มนี้แล้วล่ะ"', characters: 5, chats: 589, image: 'universes/mZjRcLlhr4NnbtrVu9fRtXdB8Gi1_1785070117377.jpeg', tags: 'ไซไฟ,ชีวิตประจำวัน' },
  { name: 'BLACK VEIL', tagline: 'คุกดำที่ขังอาชญากรทั้งห้า… และคุณคือผู้คุมเพียงคนเดียวที่รู้ความจริง', characters: 5, chats: 3200, image: 'universe-drafts/main/eGYsyDpjwhTUprGYRmnhnHAOwUr1_main_image_1784940804355_8dvzr896.jpeg', tags: 'ลึกลับ,ดราม่า,ตัวร้าย' },
  { name: 'Sword art online', tagline: 'คุณคือผู้ร่วมกลุ่มคนล่าสุดของ Sword art online survival และในนี้ไม่เกี่ยวกับเนื้อเรื่องในอนิเมะ', characters: 5, chats: 257, image: 'universe-drafts/main/3kb19tXqzRbrkNq2Btgu5e8P61A3_main_image_1784857357043_l8llfqqi.jpeg', tags: 'อนิเมะ,ไซไฟ,เอาชีวิตรอด' },
  { name: 'Game of Thrones: บัลลังก์เหล็กแห่ง Weste', tagline: 'ในมหาศึกชิงบัลลังก์... ไม่ชนะก็ตาย ไม่มีทางเลือกอื่น', characters: 5, chats: 573, image: 'universes/mkSbwqqq71TF6UbPeKAHAmNoFCz2_1784739693369.jpeg', tags: 'ยุคกลาง,ขุนนาง,ดราม่า' },
  { name: 'Eclipse of Illusion: คราสมายา หวนสู่สังห', tagline: 'เมื่อหนี้เลือดต้องล้างด้วยชีวิต หกสิบปีแห่งความแค้นสู่นักฆ่าพญายมแห่งศาลเงียบ', characters: 5, chats: 0, image: 'universe-drafts/main/TWjFNDI6mVgJxqNryYiBjnw16S53_main_image_1784840368274_flv86frn.jpeg', tags: 'จีนย้อนยุค,ดราม่า,ตัวร้าย' },
  { name: 'THE SEAL | ผนึกแห่งวิญญาณ', tagline: '“ตราผนึกที่หลับใหล… กำลังรอผู้ที่คู่ควรจะปลุกพลังของมัน”', characters: 5, chats: 1100, image: 'universe-drafts/main/ZeDBIZX2mQPXcUTHs5HUMf4q8mx1_main_image_1784834861678_38uyycn1.jpeg', tags: 'แฟนตาซี,วิญญาณ,ลึกลับ' },
  { name: 'Tokyo Ghoul', tagline: 'ในโตเกียวที่เต็มไปด้วยกูล คุณจะเป็นผู้ล่า หรือผู้ถูกล่า?', characters: 4, chats: 3700, image: 'universes/7eMN7UzxPmdCl4IRwczKLUDkCIF3_1784954548557.jpeg', tags: 'อนิเมะ,ดราม่า,แอคชัน' },
  { name: 'ดาราจักรรักลำนำใจ (Love Like the Galaxy)', tagline: 'ท่ามกลางไฟสงครามและการชิงดีชิงเด่นในราชสำนัก หัวใจที่เย็นชาจะถูกหลอมละลายด้วยรักแท้', characters: 4, chats: 1100, image: 'universes/drFsu2ax9ueUfyZV6fSlr2Z68HG3_1784716825816.jpeg', tags: 'จีนย้อนยุค,ขุนนาง,ดราม่า' },
  { name: 'Zyuohger x Gokaiger: ศึกจ้าวสรรพสัตว์และ', tagline: 'เมื่อเกมทำลายล้างของเดธกัลเลี่ยนปะทะกับศรัทธาของโจรสลัดผู้พิชิต!', characters: 4, chats: 272, image: 'universes/xfdKLUSx93T1pjWgumdR1CKmqdv1_1785002353490.jpeg', tags: 'แอคชัน,ฮีโร่,ไซไฟ' },
  { name: 'ภัยพิบัติทั้ง 12', tagline: 'เมื่อเด็กวัยรุ่นธรรมดากลายเป็นสิ่งมีชีวิตอมตะลำดับที่ 12 ที่ต่างถูกเรียกว่าภัยพิบัติ', characters: 5, chats: 0, image: 'universe-drafts/main/3ZQYJjyHueTVHQMpeCXGD3J7DMv2_main_image_1784616502152_2chd2k0b.jpeg', tags: 'แฟนตาซี,แอคชัน,ลึกลับ' },
  { name: 'โปเกม่อน(Pokémon) คันโต', tagline: '', characters: 3, chats: 483, image: 'universes/7oW5XGxBoVNtBtDuiz7NZxnNGGl1_1784687524003.jpeg', tags: 'อนิเมะ,ผจญภัย' },
  { name: 'THE GIFTED ห้องเรียนพลังกิฟท์ 🪄🎁[Fanm]', tagline: 'ห้องเรียนเฉพาะยอดคน...ถ้าได้ยินเสียง...คุณคือเด็กกิฟท์', characters: 5, chats: 513, image: 'universes/hPMznTOWgCOq09ZkpkpIDfDnr6T2_1785047413116.jpeg', tags: 'ลึกลับ,นักศึกษา,ดราม่า' },
  { name: 'HOUSE OF ASAVAPAK', tagline: 'เมื่อโชคชะตาพาคุณกลับมาพบสามพี่น้องอัศวภักดิ์ ความทรงจำในอดีต... อาจเปลี่ยนทุกความสัมพันธ์', characters: 3, chats: 719, image: 'universes/q9WBLrOIOMRHYzvojhJH7XjCtqy2_1785113916513.jpeg', tags: 'ดราม่า,นักธุรกิจ,แฟน' },
  { name: 'โลกของโดราเอม่อน', tagline: 'โลกในจักรวาลโดราเอม่อนที่มีโนบิตะเป็นตัวละครหลัก', characters: 5, chats: 1200, image: 'universes/sQTgCnran0Yjv654RPFzb3Ifhe83_1784732265442.jpeg', tags: 'อนิเมะ,ตลก,ชีวิตประจำวัน' },
  { name: 'Hogwarts (1990s)', tagline: 'เปิดประตูสู่โรงเรียนคาถาพ่อมดแม่มดและเวทมนตร์ศาสตร์ฮอกวอตส์ ที่ซึ่งความลับและโชคชะตารอคุณอยู่', characters: 5, chats: 4000, image: 'universes/Xo2p9CoAlbhzwrc2iajifcEc1g53_1784576352276.jpeg', tags: 'แฟนตาซี,นักศึกษา,พ่อมด' },
  { name: 'ผ่าพิภพไททัน (Attack on Titan) V.2🏰', tagline: 'ในโลกที่มนุษยชาติเป็นเพียงปศุสัตว์ในกรงขัง…การต่อสู้เพื่อเสรีภาพคือทางเดียวที่จะรอด🏰', characters: 5, chats: 3400, image: 'universes/EzLzErJCPScN2oxEVZQOBXpgVMb2_1784907279510.jpeg', tags: 'อนิเมะ,แอคชัน,เอาชีวิตรอด' },
  { name: 'รหัสลับสี่สาว: ปริศนาพี่รหัสลึกลับ', tagline: "เมื่อสี่สาวสายรหัสเดียวกันต้องตามหา 'พี่รหัส' คนเดียวที่หายตัวไปพร้อมคำใบ้สุดกวน", characters: 4, chats: 4600, image: 'universes/5JwCXGzB5xbuC6xNKHbuoF7VaBA3_1785002076636.jpeg', tags: 'นักศึกษา,ลึกลับ,ตลก' },
  { name: 'Toaru Kagaku no Railgun: The Regenerator', tagline: "ในเมืองแห่งการศึกษาที่วัดค่าทุกอย่างด้วยพลังทำลายล้าง คุณคือ Level 5 ที่ถูกตราหน้าว่า 'ไร้ค่า' ที่สุด", characters: 5, chats: 868, image: 'universes/UlDIeVVNXSh5zJNNayJ1wTtTBZp2_1785002510502.jpeg', tags: 'อนิเมะ,ไซไฟ,นักศึกษา' },
  { name: 'โลกแห่งไคล์ไนล์', tagline: 'จงให้คำพยากรแห่งอียิปต์ทั้งปวงธิดาแห่งวิหารจันทรา', characters: 5, chats: 3300, image: 'universes/j57hJqLYHfRntp1S4ZorfYvy96X2_1784805862915.jpeg', tags: 'แฟนตาซี,ลึกลับ,เทพเจ้า' },
  { name: 'เพื่อนคนแรกคือสาวสวยอันดับ 2 ของห้อง', tagline: 'แนะนำให้ผู้เล่นพิมพ์ว่าชอบหนังเกรดBนะครับ', characters: 4, chats: 3100, image: 'universes/wqaUV1ZYOedHw4hQY5TI4FJD2BS2_1784606511468.jpeg', tags: 'ชีวิตประจำวัน,นักศึกษา,ตลก' },
  { name: 'Sakamoto days', tagline: 'อดีตอันดำมืดที่ไม่สิ้นสุด', characters: 5, chats: 2600, image: 'universes/S1MDVvIGtJhbHgcv1Ae9SkdbqQz2_1784954006444.jpeg', tags: 'อนิเมะ,แอคชัน,ตลก' },
  { name: '⚜️ สำนักงานสวรรค์ | Celestial Bureau', tagline: '“เบื้องหลังความสงบของทุกโลก คือเหล่าเจ้าหน้าที่ที่ไม่มีใครเคยรู้จัก”', characters: 5, chats: 1900, image: 'universe-drafts/main/ZeDBIZX2mQPXcUTHs5HUMf4q8mx1_main_image_1784593985461_90c5mp5z.jpeg', tags: 'แฟนตาซี,ตลก,เทพเจ้า' },
  { name: 'Fairy Tail: มนตราแห่งผู้ต่างโลก', tagline: "เมื่อกิลด์ที่วุ่นวายที่สุดในฟีโอเร่ ดันอัญเชิญ 'ตัวบั๊ก' จากต่างโลกมาเข้าพวก!", characters: 5, chats: 1200, image: 'universes/UlDIeVVNXSh5zJNNayJ1wTtTBZp2_1784771918524.jpeg', tags: 'อนิเมะ,แฟนตาซี,ทะลุมิติ' },
  { name: 'Mushoku Tensei: ชีวิตรักในอาณาจักรอาเชรา', tagline: 'เมื่อรูเดียส เกรย์แรท กลับมาพักผ่อนในบ้านที่เต็มไปด้วยความรักและความอบอุ่นของภรรยาทั้งสาม', characters: 3, chats: 1000, image: 'universes/N4dhLrZuoGQicNoDOQkyYtFdERH3_1784569154981.jpeg', tags: 'อนิเมะ,เกิดใหม่,แฟนตาซี' },
];

/** Two worlds sharing one cover would be a copy-paste slip — fail loudly. */
function assertUnique() {
  const names = new Set<string>();
  const images = new Set<string>();
  for (const u of UNIVERSES) {
    if (names.has(u.name)) throw new Error(`Duplicate universe name: ${u.name}`);
    names.add(u.name);
    if (images.has(u.image)) console.warn(`⚠ Reused artwork: ${u.image}`);
    images.add(u.image);
  }
}

async function main() {
  assertUnique();

  // Drop worlds that are no longer in the list (renamed or removed).
  const removed = await db.universe.deleteMany({
    where: { NOT: { name: { in: UNIVERSES.map((u) => u.name) } } },
  });
  if (removed.count) console.log(`Removed ${removed.count} stale rows.`);

  const base = Date.now();
  for (const [i, u] of UNIVERSES.entries()) {
    const data = {
      name: u.name,
      tagline: u.tagline || null,
      description: u.tagline || u.name,
      imageUrl: CDN + u.image,
      characterCount: u.characters,
      chatCount: u.chats,
      tags: u.tags,
      createdAt: new Date(base - i * 3_600_000),
    };
    const existing = await db.universe.findFirst({ where: { name: u.name } });
    if (existing) await db.universe.update({ where: { id: existing.id }, data });
    else await db.universe.create({ data });
  }
  console.log(`Done. ${UNIVERSES.length} universes in the database.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
