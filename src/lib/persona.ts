'use client';

export interface StoredPersona {
  id: string;
  name: string;
  pronouns: string;
  traits: string;
  bio: string;
  emoji: string;
}

const PERSONAS_KEY = 'khuiai:personas:v1';
const ACTIVE_KEY = 'khuiai:active-persona:v1';
export const MAX_PERSONAS = 6;

export const STARTER_PERSONAS: StoredPersona[] = [
  {
    id: 'starter-self',
    name: 'ตัวฉันเอง',
    pronouns: 'ผม/ฉัน – คุณ',
    traits: 'เป็นกันเอง ช่างสังเกต ชอบคุยแลกเปลี่ยนความรู้สึก',
    bio: 'ตัวตนปกติของผู้เล่น พร้อมปรับเข้ากับทุกสถานการณ์',
    emoji: '✨',
  },
  {
    id: 'starter-junior',
    name: 'รุ่นน้องสายอ้อน',
    pronouns: 'หนู/ผม – พี่',
    traits: 'ขี้อ้อน สดใส พูดตรง ชอบชวนคุยและแอบเขินเวลาโดนแกล้ง',
    bio: 'รุ่นน้องที่มักจะเข้าหาอย่างจริงใจและทำให้บรรยากาศอบอุ่นขึ้น',
    emoji: '🐰',
  },
  {
    id: 'starter-vip',
    name: 'คุณหนู/คุณชายสายเปย์',
    pronouns: 'ฉัน/ผม – เธอ/คุณ',
    traits: 'มั่นใจ รสนิยมดี ปากแข็งนิดๆ แต่พร้อมดูแลคนสำคัญเสมอ',
    bio: 'ผู้มาพร้อมออร่าความมั่นใจ ชอบบทสนทนาที่มีชั้นเชิงและท้าทาย',
    emoji: '👑',
  },
];

export function questRarity(rewardCoins: number): 'SSR' | 'SR' | 'R' {
  if (rewardCoins >= 250) return 'SSR';
  if (rewardCoins >= 100) return 'SR';
  return 'R';
}

export function loadPersonas(): StoredPersona[] {
  if (typeof window === 'undefined') return STARTER_PERSONAS;
  try {
    const raw = localStorage.getItem(PERSONAS_KEY);
    if (!raw) return STARTER_PERSONAS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore corrupt storage
  }
  return STARTER_PERSONAS;
}

export function savePersonas(list: StoredPersona[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PERSONAS_KEY, JSON.stringify(list.slice(0, MAX_PERSONAS)));
}

export function loadActivePersonaId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACTIVE_KEY);
}

export function saveActivePersonaId(id: string | null): void {
  if (typeof window === 'undefined') return;
  if (id) localStorage.setItem(ACTIVE_KEY, id);
  else localStorage.removeItem(ACTIVE_KEY);
}

export function getActivePersona(): StoredPersona | null {
  const id = loadActivePersonaId();
  if (!id) return null;
  const list = loadPersonas();
  return list.find((p) => p.id === id) ?? null;
}
