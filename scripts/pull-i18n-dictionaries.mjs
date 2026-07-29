/**
 * Pulls the real UI translations out of khuiai.com's public pages.
 *
 * Every public page ships the full translation dictionary for its locale inside the
 * React Server Components payload (`self.__next_f`). That is the site's own copy in
 * all ten languages — far better than translating strings in this repo by hand or,
 * worse, machine-translating them into code.
 *
 * Writes one JSON file per locale to src/lib/i18n/dictionaries/.
 *
 *   node scripts/pull-i18n-dictionaries.mjs
 *   SOURCE_PATH=/explore node scripts/pull-i18n-dictionaries.mjs
 *
 * Uses only Node built-ins so it runs even when node_modules is unavailable.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ORIGIN = process.env.SOURCE_ORIGIN || 'https://www.khuiai.com';
const SOURCE_PATH = process.env.SOURCE_PATH || '/explore';
const OUT_DIR = path.join(process.cwd(), 'src', 'lib', 'i18n', 'dictionaries');
const LOCALES = ['th', 'en', 'vn', 'ph', 'ja', 'es', 'pt', 'zh', 'zh-tw', 'ko'];
/** One page at a time with a pause — this is someone's production origin. */
const DELAY_MS = Number(process.env.DELAY_MS) || 1200;

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * The payload arrives as JS string literals inside script tags, so quotes and
 * unicode are escaped twice over. Unescape, then recover the dictionary objects.
 */
function unescapePayload(html) {
  return html
    .replace(/\\"/g, '"')
    .replace(/\\\\u/g, '\\u')
    .replace(/\\u0026/g, '&')
    .replace(/\\n/g, ' ');
}

/**
 * Collect "key":"value" pairs, keeping only plain string entries. Nested structure is
 * deliberately flattened away: what is wanted here is the label for each key, and a
 * flat map is what the app's dictionary needs.
 */
function extractStrings(text) {
  const out = {};
  const pattern = /"([a-zA-Z][a-zA-Z0-9_.]{1,60})"\s*:\s*"((?:[^"\\]|\\.){0,400})"/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const [, key, rawValue] = match;
    // Skip HTML/meta plumbing that lives in the same payload.
    if (/^(content|name|property|href|rel|src|type|charSet|id|className|dangerouslySetInnerHTML)$/.test(key)) continue;
    let value;
    try {
      value = JSON.parse(`"${rawValue}"`);
    } catch {
      continue;
    }
    if (!value || value.length > 400) continue;
    if (/^https?:\/\//.test(value)) continue;
    // First occurrence wins: later ones are usually re-renders of the same key.
    if (!(key in out)) out[key] = value;
  }
  return out;
}

async function pull(locale) {
  const url = `${ORIGIN}/${locale}${SOURCE_PATH}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'khuiai-selfhost-i18n-sync (+local development)' },
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const dictionary = extractStrings(unescapePayload(await res.text()));
  return { url, dictionary };
}

await mkdir(OUT_DIR, { recursive: true });

const summary = [];
for (const locale of LOCALES) {
  try {
    const { url, dictionary } = await pull(locale);
    const keys = Object.keys(dictionary).sort();
    const ordered = Object.fromEntries(keys.map(k => [k, dictionary[k]]));

    await writeFile(
      path.join(OUT_DIR, `${locale}.json`),
      JSON.stringify(ordered, null, 2) + '\n',
      'utf8'
    );
    summary.push({ locale, keys: keys.length, url });
    console.log(`  ${locale.padEnd(5)} ${String(keys.length).padStart(4)} key`);
  } catch (error) {
    summary.push({ locale, keys: 0, error: String(error) });
    console.log(`  ${locale.padEnd(5)} ล้มเหลว — ${error}`);
  }
  await sleep(DELAY_MS);
}

const ok = summary.filter(s => s.keys > 0);
console.log(`\nสำเร็จ ${ok.length}/${LOCALES.length} ภาษา -> ${path.relative(process.cwd(), OUT_DIR)}`);

// A locale that comes back far smaller than the others usually means the page shape
// changed and the extraction missed a block, which is worth knowing immediately.
if (ok.length > 1) {
  const counts = ok.map(s => s.keys);
  const max = Math.max(...counts);
  const thin = ok.filter(s => s.keys < max * 0.8);
  if (thin.length) {
    console.log('เตือน: บางภาษาได้ key น้อยกว่าที่ควร -> ' + thin.map(s => `${s.locale}(${s.keys})`).join(', '));
  }
}

process.exit(ok.length === LOCALES.length ? 0 : 1);
