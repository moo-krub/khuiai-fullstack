import { REPORT_CATEGORIES, IMAGE_REASONS, COPYRIGHT_RELATIONSHIPS } from './reports';

/**
 * Thai labels for the report taxonomy. The keys come from the live site's own dictionary
 * (see src/lib/reports.ts), so this file only supplies the wording — never the set.
 */
export const CATEGORY_LABELS: Record<(typeof REPORT_CATEGORIES)[number], string> = {
  sexualContent: 'เนื้อหาทางเพศ',
  violence: 'ความรุนแรง',
  hateSpeech: 'ถ้อยคำสร้างความเกลียดชัง',
  underageContent: 'เนื้อหาเกี่ยวกับผู้เยาว์',
  animalAbuse: 'ทารุณกรรมสัตว์',
  inappropriateImage: 'รูปภาพไม่เหมาะสม',
  copyright: 'ละเมิดลิขสิทธิ์',
  impersonation: 'แอบอ้างเป็นผู้อื่น',
  spam: 'สแปม',
  abuse: 'คุกคาม/กลั่นแกล้ง',
  inappropriateContent: 'เนื้อหาไม่เหมาะสม',
  availableOnOtherPlatform: 'มีอยู่บนแพลตฟอร์มอื่น',
  other: 'อื่นๆ',
};

export const IMAGE_REASON_LABELS: Record<(typeof IMAGE_REASONS)[number], string> = {
  realPerson: 'เป็นรูปบุคคลจริง',
  explicit: 'ภาพโป๊เปลือย',
  violent: 'ภาพความรุนแรง',
  other: 'อื่นๆ',
};

export const RELATIONSHIP_LABELS: Record<(typeof COPYRIGHT_RELATIONSHIPS)[number], string> = {
  owner: 'ฉันเป็นเจ้าของลิขสิทธิ์',
  licensee: 'ฉันได้รับอนุญาตให้ใช้สิทธิ์',
  witness: 'ฉันเป็นผู้พบเห็น',
};
