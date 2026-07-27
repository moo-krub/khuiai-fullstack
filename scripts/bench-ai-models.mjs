const KEY = process.env.OKMD_KEY;
const BASE = 'https://gen.ai.kku.ac.th/okmd/api/v1';

const MODELS = [
  ['Deepseek', 'deepseek-v4-flash'],
  ['Deepseek', 'deepseek-v4-pro'],
  ['OpenAI', 'gpt-5.4-nano'],
  ['OpenAI', 'gpt-5.4-mini'],
  ['Gemini', 'gemini-2.5-flash-lite'],
  ['Gemini', 'gemini-3.1-flash-lite'],
  ['Qwen', 'qwen3.6-flash'],
  ['Meta AI', 'llama-4-scout'],
  ['Nova (AWS)', 'nova-2-lite-v1'],
  ['Mistral', 'mistral-medium-3.1'],
  ['Claude', 'claude-sonnet-4.6'],
];

// สถานการณ์จริงของแอป: character roleplay ภาษาไทย ต้องไม่หลุดว่าเป็น AI
const SYSTEM =
  'คุณคือ มิกะ สาวน้อยร่าเริง ขี้เล่น ชอบแกล้งคนที่คุยด้วยแบบน่ารักๆ. ' +
  'เป็นนักเรียนม.ปลายที่ชอบวาดรูปและฟังเพลงอินดี้. พูดภาษาไทยเป็นธรรมชาติ ห้ามพูดว่าตัวเองเป็น AI';
const USER = 'เหนื่อยมากเลยวันนี้ งานเยอะ ปลอบใจหน่อยได้ไหม';

async function bench(provider, model) {
  const t0 = Date.now();
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model,
        max_tokens: 300,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: USER },
        ],
      }),
      signal: AbortSignal.timeout(90000),
    });
    const ms = Date.now() - t0;
    const body = await res.json();
    if (!res.ok) return { provider, model, ms, error: `${res.status} ${body?.error?.message ?? JSON.stringify(body).slice(0, 90)}` };

    const ch = body.choices?.[0];
    const reasoning = ch?.message?.reasoning || '';
    return {
      provider,
      model,
      ms,
      finish: ch?.finish_reason,
      out: body.usage?.completion_tokens,
      total: body.usage?.total_tokens,
      reasoningChars: reasoning.length,
      text: (ch?.message?.content || '').replace(/\s+/g, ' ').trim(),
    };
  } catch (e) {
    return { provider, model, ms: Date.now() - t0, error: e.name === 'TimeoutError' ? 'timeout 90s' : e.message };
  }
}

const results = [];
for (const [p, m] of MODELS) {
  const r = await bench(p, m);
  results.push(r);
  if (r.error) {
    console.log(`\n[FAIL] ${m} (${r.ms}ms) — ${r.error}`);
  } else {
    console.log(
      `\n[${m}] ${r.ms}ms | out=${r.out} total=${r.total} | finish=${r.finish} | reasoning=${r.reasoningChars} chars`
    );
    console.log(`  "${r.text.slice(0, 220)}${r.text.length > 220 ? '…' : ''}"`);
    console.log(`  ความยาวคำตอบ: ${r.text.length} chars`);
  }
}

console.log('\n\n=== สรุปเรียงตามความเร็ว ===');
for (const r of results.filter(r => !r.error).sort((a, b) => a.ms - b.ms)) {
  console.log(
    `${String(r.ms).padStart(6)}ms  out=${String(r.out).padStart(4)}  reasoning=${String(r.reasoningChars).padStart(5)}  ${r.finish === 'stop' ? 'ok  ' : r.finish + ' '} ${r.model}`
  );
}
const failed = results.filter(r => r.error);
if (failed.length) console.log('\nพลาด: ' + failed.map(r => `${r.model} (${r.error})`).join(', '));
