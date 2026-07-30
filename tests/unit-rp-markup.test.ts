/**
 * Unit cover for the roleplay markup parser. This is a pure function, so unlike the rest
 * of the suite it needs no server — but it is the one piece every message passes through,
 * and the streaming cases are the ones that would be invisible in an opaque-box test.
 */

import { describe, test, assertOk, assertEquals } from './helpers/test-runner';
import { parseRoleplay, plainText, spokenText } from '../src/lib/rp-markup';

export function registerRoleplayMarkupTests() {
  describe('Unit - Roleplay markup', () => {
    test('M.1 Narration and dialogue split apart', async () => {
      const nodes = parseRoleplay('*เขายืนพิงกำแพง* "กลับดึกจังนะ"');
      assertEquals(nodes.length, 3);
      assertEquals(nodes[0].type, 'narration');
      assertEquals(nodes[0].value, 'เขายืนพิงกำแพง');
      assertEquals(nodes[1].type, 'text');
      assertEquals(nodes[2].type, 'speech');
      assertEquals(nodes[2].value, 'กลับดึกจังนะ');
    });

    test('M.2 The site\'s richer markup is recognised', async () => {
      const nodes = parseRoleplay('/grad{สำคัญ}/ และ /underline{ขีดเส้นใต้}/');
      assertEquals(nodes[0].type, 'gradient');
      assertEquals(nodes[0].value, 'สำคัญ');
      assertEquals(nodes[2].type, 'underline');
      assertEquals(nodes[2].value, 'ขีดเส้นใต้');
    });

    test('M.3 An inner thought drops its marker', async () => {
      const nodes = parseRoleplay('[💭 เขาคิดในใจว่าไม่ควรพูด]');
      assertEquals(nodes.length, 1);
      assertEquals(nodes[0].type, 'thought');
      assertEquals(nodes[0].value, 'เขาคิดในใจว่าไม่ควรพูด');
    });

    test('M.4 An unclosed marker stays literal instead of swallowing the rest', async () => {
      // This is the streaming case: a reply arrives a token at a time, so half-written
      // markup is the normal state. Consuming to end-of-string would make the text
      // reflow on every chunk as the closing marker lands.
      const partial = parseRoleplay('*เขายืนพิงกำ');
      assertEquals(partial.length, 1);
      assertEquals(partial[0].type, 'text');
      assertEquals(partial[0].value, '*เขายืนพิงกำ');

      // And once the marker closes, the same text parses as narration.
      const complete = parseRoleplay('*เขายืนพิงกำแพง*');
      assertEquals(complete[0].type, 'narration');
    });

    test('M.5 Empty pairs are punctuation, not markup', async () => {
      for (const input of ['**', '""', '/grad{}/']) {
        const nodes = parseRoleplay(input);
        assertOk(
          nodes.every((n) => n.type === 'text'),
          `${input} must stay literal`
        );
      }
    });

    test('M.6 Plain text keeps only the words', async () => {
      assertEquals(plainText('*ยืนพิงกำแพง* "สวัสดี"'), 'ยืนพิงกำแพง สวัสดี');
    });

    test('M.7 Speech synthesis skips inner thoughts', async () => {
      // A thought is what the prose is deliberately withholding; reading it aloud would
      // give it away.
      const spoken = spokenText('*ยิ้ม* "สบายดีไหม" [💭 จริงๆ ไม่อยากเจอเลย]');
      assertOk(!spoken.includes('ไม่อยากเจอ'), 'the thought must not be spoken');
      assertOk(spoken.includes('สบายดีไหม'), 'the dialogue must be spoken');
    });

    test('M.8 Ordinary text passes through untouched', async () => {
      const nodes = parseRoleplay('ข้อความธรรมดาไม่มีมาร์กอัป');
      assertEquals(nodes.length, 1);
      assertEquals(nodes[0].type, 'text');
      assertEquals(nodes[0].value, 'ข้อความธรรมดาไม่มีมาร์กอัป');
    });
  });
}
