/**
 * Tier 2: Boundary & Corner Case E2E Test Suite for Khui AI Platform.
 * Tests edge cases, validation rules, error handling, unauthorized access,
 * and input limits across Auth, Characters, Economy, Horoscope, and Chat.
 */

import { TestClient } from './helpers/test-client';
import { describe, test, assertOk, assertEquals, assertStatus } from './helpers/test-runner';

const clientA = new TestClient();
const clientB = new TestClient();

let userAToken = '';
let userBToken = '';
let userAEmail = `boundary_user_a_${Date.now()}@example.com`;
let userBEmail = `boundary_user_b_${Date.now()}@example.com`;

let privateCharId = '';
let userAConvId = '';

export function registerTier2Tests() {

  // Setup helper suite for test isolation
  describe('Tier 2 - Setup & Pre-conditions', () => {
    test('Setup User A and User B tokens', async () => {
      const resA = await clientA.post('/api/auth/register', {
        name: 'Boundary User A',
        email: userAEmail,
        password: 'Password123!',
      });
      await assertStatus(resA, [200, 201]);
      const dataA = await clientA.json(resA);
      userAToken = dataA.token;
      clientA.setToken(userAToken);

      const resB = await clientB.post('/api/auth/register', {
        name: 'Boundary User B',
        email: userBEmail,
        password: 'Password123!',
      });
      await assertStatus(resB, [200, 201]);
      const dataB = await clientB.json(resB);
      userBToken = dataB.token;
      clientB.setToken(userBToken);
    });
  });

  // ==========================================
  // 1. AUTH BOUNDARIES
  // ==========================================
  describe('Tier 2 - Auth Boundaries', () => {
    test('1.1 Login with non-existent email returns error status', async () => {
      const res = await clientA.post('/api/auth/login', {
        email: 'nobody_exists_987654321@example.com',
        password: 'Password123!',
      });
      await assertStatus(res, [400, 401, 404]);
    });

    test('1.2 Registration with missing required email field rejected', async () => {
      const res = await clientA.post('/api/auth/register', {
        name: 'No Email User',
        password: 'Password123!',
      });
      await assertStatus(res, 400);
    });

    test('1.3 Registration with missing password field rejected', async () => {
      const res = await clientA.post('/api/auth/register', {
        name: 'No Password User',
        email: `nopass_${Date.now()}@example.com`,
      });
      await assertStatus(res, 400);
    });

    test('1.4 Request with malformed Bearer token returns 401 Unauthorized', async () => {
      const badClient = new TestClient();
      badClient.setToken('invalid.jwt.token.format');
      const res = await badClient.get('/api/auth/me');
      await assertStatus(res, 401);
    });

    test('1.5 Duplicate email registration returns error status', async () => {
      const res = await clientA.post('/api/auth/register', {
        name: 'Duplicate Attempt',
        email: userAEmail,
        password: 'Password123!',
      });
      await assertStatus(res, [400, 409]);
    });
  });

  // ==========================================
  // 2. CHARACTER BOUNDARIES
  // ==========================================
  describe('Tier 2 - Character Boundaries', () => {
    test('2.1 Empty character name rejection on creation', async () => {
      const res = await clientA.post('/api/characters', {
        name: '',
        personality: 'Valid personality',
      });
      await assertStatus(res, 400);
    });

    test('2.2 Personality exceeding 1000 characters limit rejection', async () => {
      const longPersonality = 'A'.repeat(1005);
      const res = await clientA.post('/api/characters', {
        name: 'Overly Verbose Character',
        personality: longPersonality,
      });
      await assertStatus(res, 400);
    });

    test('2.3 Non-existent character ID lookup returns 404 Not Found', async () => {
      const res = await clientA.get('/api/characters/non_existent_char_9999');
      await assertStatus(res, 404);
    });

    test('2.4 Unauthorized deletion of another user character rejected', async () => {
      // User A creates a character
      const charRes = await clientA.post('/api/characters', {
        name: 'User A Private Character',
        personality: 'Secret personality',
        is_public: false,
      });
      await assertStatus(charRes, [200, 201]);
      const charData = await clientA.json(charRes);
      privateCharId = (charData.character || charData).id;

      // User B attempts to delete User A's character
      const deleteRes = await clientB.delete(`/api/characters/${privateCharId}`);
      await assertStatus(deleteRes, [401, 403, 404]);
    });

    test('2.5 Private character access by non-owner user rejected', async () => {
      assertOk(privateCharId, 'Private character ID required');
      const res = await clientB.get(`/api/characters/${privateCharId}`);
      await assertStatus(res, [403, 404]);
    });
  });

  // ==========================================
  // 3. ECONOMY & COINS BOUNDARIES
  // ==========================================
  describe('Tier 2 - Economy & Coins Boundaries', () => {
    test('3.1 Verify 0 coins balance handling / check', async () => {
      const res = await clientB.get('/api/users/me');
      await assertStatus(res, 200);
      const data = await clientB.json(res);
      const coins = data.coins !== undefined ? data.coins : data.user?.coins;
      assertOk(typeof coins === 'number' && coins >= 0, 'Balance must be a valid number');
    });

    test('3.2 Purchase with negative or invalid coin amounts rejected', async () => {
      const res = await clientA.post('/api/coins/purchase', {
        packageId: 'custom',
        amount: -50,
      });
      await assertStatus(res, [400, 422]);
    });

    test('3.3 Purchase attempt with non-existent package ID returns 400/404', async () => {
      const res = await clientA.post('/api/coins/purchase', {
        packageId: 'invalid_package_id_abc_123',
      });
      await assertStatus(res, [400, 404]);
    });

    test('3.4 Re-checkin on the same day is rejected / idempotent', async () => {
      // First checkin today
      await clientA.post('/api/checkin');

      // Second checkin attempt today
      const res2 = await clientA.post('/api/checkin');
      await assertStatus(res2, [200, 400, 409]);
      const data2 = await clientA.json(res2);
      assertOk(
        data2.success === false || data2.checkedInToday === true || data2.message?.includes('already') || data2.error !== undefined,
        'Second checkin should indicate already checked in or fail gracefully'
      );
    });
  });

  // ==========================================
  // 4. HOROSCOPE BOUNDARIES
  // ==========================================
  describe('Tier 2 - Horoscope Boundaries', () => {
    test('4.1 Invalid horoscope sign parameter returns 400/404', async () => {
      const res = await clientA.get('/api/horoscope/invalid_zodiac_sign_xyz');
      await assertStatus(res, [400, 404]);
    });

    test('4.2 Verify boundary request for all 12 valid zodiac sign names', async () => {
      const signs = [
        'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
        'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
      ];
      for (const sign of signs) {
        const resUpper = await clientA.get(`/api/horoscope/${sign.toUpperCase()}`);
        await assertStatus(resUpper, [200, 301, 302, 307, 308]); // Case insensitivity or standard lookup
      }
    });
  });

  // ==========================================
  // 5. CHAT BOUNDARIES
  // ==========================================
  describe('Tier 2 - Chat Boundaries', () => {
    test('5.1 Empty message content sending rejection', async () => {
      // Setup conversation first
      const charRes = await clientA.get('/api/characters');
      await assertStatus(charRes, 200);
      const chars = (await clientA.json(charRes)).characters || (await clientA.json(charRes));
      const charId = Array.isArray(chars) && chars.length > 0 ? chars[0].id : privateCharId;

      const convRes = await clientA.post('/api/conversations', { character_id: charId });
      await assertStatus(convRes, [200, 201]);
      userAConvId = ((await clientA.json(convRes)).conversation || (await clientA.json(convRes))).id;

      const sendRes = await clientA.post(`/api/conversations/${userAConvId}/messages`, {
        content: '',
      });
      await assertStatus(sendRes, 400);
    });

    test('5.2 Conversation creation with invalid character ID returns 404', async () => {
      const res = await clientA.post('/api/conversations', {
        character_id: 'non_existent_character_999',
      });
      await assertStatus(res, 404);
    });

    test('5.3 Unauthorized access to another user conversation message history rejected', async () => {
      assertOk(userAConvId, 'User A conversation ID required');
      const res = await clientB.get(`/api/conversations/${userAConvId}/messages`);
      await assertStatus(res, [401, 403, 404]);
    });
  });
}
