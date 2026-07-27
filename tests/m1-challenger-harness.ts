import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { execSync } from 'child_process';

const prisma = new PrismaClient();

// CUID regex pattern (standard CUID v1 starts with 'c' followed by 24 alphanumeric chars)
const CUID_REGEX = /^c[a-z0-9]{24,}$/i;

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
  error?: string;
}

const results: TestResult[] = [];

function recordResult(name: string, passed: boolean, details: string, error?: string) {
  results.push({ name, passed, details, error });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status}: ${name}`);
  console.log(`   Details: ${details}`);
  if (error) console.log(`   Error: ${error}`);
}

async function runSeedScript(): Promise<void> {
  execSync('npm run db:seed', { stdio: 'pipe' });
}

async function getTableCounts() {
  const [users, characters, conversations, messages, missions, userMissions, checkins, gifts, coinTransactions] =
    await Promise.all([
      prisma.user.count(),
      prisma.character.count(),
      prisma.conversation.count(),
      prisma.message.count(),
      prisma.mission.count(),
      prisma.userMission.count(),
      prisma.checkin.count(),
      prisma.gift.count(),
      prisma.coinTransaction.count(),
    ]);

  return {
    users,
    characters,
    conversations,
    messages,
    missions,
    userMissions,
    checkins,
    gifts,
    coinTransactions,
  };
}

async function main() {
  console.log('====================================================');
  console.log('🧪 STRESS TEST HARNESS — MILESTONE 1 DATABASE & SEED');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // TEST 1: Seed Script Execution & Idempotency
  // ----------------------------------------------------
  console.log('--- TEST 1: Seed Script Idempotency ---');
  try {
    // First run
    await runSeedScript();
    const countsRun1 = await getTableCounts();

    // Second consecutive run
    await runSeedScript();
    const countsRun2 = await getTableCounts();

    const countsMatch = JSON.stringify(countsRun1) === JSON.stringify(countsRun2);
    const expectedCounts = {
      users: 2,
      characters: 8,
      conversations: 4,
      messages: 16,
      missions: 5,
      userMissions: 1,
      checkins: 2,
      gifts: 3,
      coinTransactions: 6,
    };

    const matchesExpected = JSON.stringify(countsRun2) === JSON.stringify(expectedCounts);

    if (countsMatch && matchesExpected) {
      recordResult(
        'Seed Script Idempotency & Exact Row Counts',
        true,
        `Run 1 & Run 2 counts match expected: ${JSON.stringify(countsRun2)}`
      );
    } else {
      recordResult(
        'Seed Script Idempotency & Exact Row Counts',
        false,
        `Mismatch detected. Run 1: ${JSON.stringify(countsRun1)}, Run 2: ${JSON.stringify(countsRun2)}, Expected: ${JSON.stringify(expectedCounts)}`
      );
    }
  } catch (err: any) {
    recordResult('Seed Script Idempotency', false, 'Failed during seed execution', err.message);
  }

  // ----------------------------------------------------
  // TEST 1B: Seed Teardown Safety with Extra Records
  // ----------------------------------------------------
  console.log('\n--- TEST 1B: Seed Teardown Safety under Dirty DB State ---');
  try {
    // Insert custom user, character, conversation, message to pollute DB
    const dirtyUser = await prisma.user.create({
      data: {
        username: 'dirty_user',
        email: 'dirty@example.com',
        passwordHash: 'dummy_hash',
      },
    });
    const dirtyChar = await prisma.character.create({
      data: {
        name: 'dirty_char',
        personality: 'dirty',
        background: 'dirty',
        creatorId: dirtyUser.id,
      },
    });
    const dirtyConv = await prisma.conversation.create({
      data: {
        userId: dirtyUser.id,
        characterId: dirtyChar.id,
      },
    });
    await prisma.message.create({
      data: {
        conversationId: dirtyConv.id,
        role: 'USER',
        content: 'dirty message',
      },
    });

    // Re-run seed to test if teardown handles extra records without error
    await runSeedScript();
    const countsAfterDirtySeed = await getTableCounts();
    const expectedCounts = {
      users: 2,
      characters: 8,
      conversations: 4,
      messages: 16,
      missions: 5,
      userMissions: 1,
      checkins: 2,
      gifts: 3,
      coinTransactions: 6,
    };

    if (JSON.stringify(countsAfterDirtySeed) === JSON.stringify(expectedCounts)) {
      recordResult(
        'Seed Teardown under Dirty Database State',
        true,
        'Teardown correctly cleaned dirty state and re-seeded exact row counts'
      );
    } else {
      recordResult(
        'Seed Teardown under Dirty Database State',
        false,
        `Unexpected count after dirty seed: ${JSON.stringify(countsAfterDirtySeed)}`
      );
    }
  } catch (err: any) {
    recordResult('Seed Teardown under Dirty State', false, 'Teardown failed on dirty database', err.message);
  }

  // ----------------------------------------------------
  // TEST 2: User Authentication Hashing (bcryptjs)
  // ----------------------------------------------------
  console.log('\n--- TEST 2: User Password Hash Verification ---');
  try {
    const user1 = await prisma.user.findUnique({ where: { email: 'user1@example.com' } });
    const user2 = await prisma.user.findUnique({ where: { email: 'user2@example.com' } });

    if (!user1 || !user2) {
      recordResult('User Password Hash Verification', false, 'user1 or user2 not found in seeded database');
    } else {
      const user1PassMatch = await bcrypt.compare('password123', user1.passwordHash);
      const user2PassMatch = await bcrypt.compare('password123', user2.passwordHash);
      const invalidPassMatch = await bcrypt.compare('wrongpassword', user1.passwordHash);
      const emptyPassMatch = await bcrypt.compare('', user1.passwordHash);

      const passCheck = user1PassMatch && user2PassMatch && !invalidPassMatch && !emptyPassMatch;

      recordResult(
        'Bcryptjs Password Hash Comparison',
        passCheck,
        `user1(password123)=${user1PassMatch}, user2(password123)=${user2PassMatch}, invalidPass=${!invalidPassMatch}, emptyPass=${!emptyPassMatch}`
      );
    }
  } catch (err: any) {
    recordResult('Bcryptjs Password Hash Comparison', false, 'Bcrypt comparison error', err.message);
  }

  // ----------------------------------------------------
  // TEST 3: CUID Generation Verification
  // ----------------------------------------------------
  console.log('\n--- TEST 3: CUID Generation Verification ---');
  try {
    const users = await prisma.user.findMany();
    const characters = await prisma.character.findMany();
    const conversations = await prisma.conversation.findMany();
    const messages = await prisma.message.findMany();
    const missions = await prisma.mission.findMany();

    const allIds = [
      ...users.map((u) => u.id),
      ...characters.map((c) => c.id),
      ...conversations.map((c) => c.id),
      ...messages.map((m) => m.id),
      ...missions.map((m) => m.id),
    ];

    const invalidIds = allIds.filter((id) => !CUID_REGEX.test(id));

    if (invalidIds.length === 0 && allIds.length > 0) {
      recordResult(
        'CUID Format Compliance Across All Models',
        true,
        `Verified ${allIds.length} IDs across User, Character, Conversation, Message, Mission. All match CUID pattern.`
      );
    } else {
      recordResult(
        'CUID Format Compliance Across All Models',
        false,
        `Found ${invalidIds.length} invalid IDs: ${invalidIds.slice(0, 5).join(', ')}`
      );
    }
  } catch (err: any) {
    recordResult('CUID Format Compliance', false, 'Failed to fetch/verify IDs', err.message);
  }

  // ----------------------------------------------------
  // TEST 4: Foreign Key Constraints Enforcement
  // ----------------------------------------------------
  console.log('\n--- TEST 4: Foreign Key Constraint Enforcement ---');
  // 4a. Invalid User ID in Conversation
  try {
    let caughtFkError = false;
    try {
      const validChar = await prisma.character.findFirst();
      await prisma.conversation.create({
        data: {
          userId: 'non_existent_user_id_99999',
          characterId: validChar!.id,
        },
      });
    } catch (e: any) {
      caughtFkError = true;
    }
    recordResult(
      'FK Constraint: Invalid userId in Conversation',
      caughtFkError,
      caughtFkError ? 'Database rejected invalid userId' : 'Database allowed conversation with non-existent userId'
    );
  } catch (err: any) {
    recordResult('FK Constraint: Invalid userId', false, 'Unexpected error', err.message);
  }

  // 4b. Invalid Character ID in Conversation
  try {
    let caughtFkError = false;
    try {
      const validUser = await prisma.user.findFirst();
      await prisma.conversation.create({
        data: {
          userId: validUser!.id,
          characterId: 'non_existent_character_id_99999',
        },
      });
    } catch (e: any) {
      caughtFkError = true;
    }
    recordResult(
      'FK Constraint: Invalid characterId in Conversation',
      caughtFkError,
      caughtFkError ? 'Database rejected invalid characterId' : 'Database allowed conversation with non-existent characterId'
    );
  } catch (err: any) {
    recordResult('FK Constraint: Invalid characterId', false, 'Unexpected error', err.message);
  }

  // 4c. Unique Constraint on UserMission (userId, missionId)
  try {
    let caughtUniqueError = false;
    const user = await prisma.user.findFirst();
    const mission = await prisma.mission.findFirst();

    if (user && mission) {
      // First ensure clean state for this pair
      await prisma.userMission.deleteMany({
        where: { userId: user.id, missionId: mission.id },
      });

      // Create first link
      await prisma.userMission.create({
        data: { userId: user.id, missionId: mission.id },
      });

      // Try creating duplicate link
      try {
        await prisma.userMission.create({
          data: { userId: user.id, missionId: mission.id },
        });
      } catch (e: any) {
        caughtUniqueError = true;
      }
    }
    recordResult(
      'Unique Constraint: Duplicate UserMission (userId, missionId)',
      caughtUniqueError,
      caughtUniqueError ? 'Database rejected duplicate UserMission link' : 'Database allowed duplicate UserMission'
    );
  } catch (err: any) {
    recordResult('Unique Constraint: UserMission', false, 'Unexpected error', err.message);
  }

  // ----------------------------------------------------
  // TEST 5: Cascade Deletes Verification
  // ----------------------------------------------------
  console.log('\n--- TEST 5: Cascade Deletes Verification ---');
  
  // 5a. Delete User -> Cascade to Conversations, Messages, Checkins, Gifts, CoinTransactions, UserMissions, SetNull on Characters
  try {
    // Create test setup
    const testUser = await prisma.user.create({
      data: {
        username: 'cascade_test_user',
        email: 'cascade_user@example.com',
        passwordHash: 'hash',
      },
    });

    const testChar = await prisma.character.create({
      data: {
        name: 'test_char',
        personality: 'test',
        background: 'test',
        creatorId: testUser.id,
      },
    });

    const testConv = await prisma.conversation.create({
      data: {
        userId: testUser.id,
        characterId: testChar.id,
      },
    });

    const testMsg = await prisma.message.create({
      data: {
        conversationId: testConv.id,
        role: 'USER',
        content: 'hello cascade',
      },
    });

    const testCheckin = await prisma.checkin.create({
      data: {
        userId: testUser.id,
        streakDay: 1,
        coinsEarned: 10,
      },
    });

    const testGift = await prisma.gift.create({
      data: {
        senderId: testUser.id,
        characterId: testChar.id,
        amount: 5,
      },
    });

    const testTx = await prisma.coinTransaction.create({
      data: {
        userId: testUser.id,
        amount: 100,
        type: 'PURCHASE',
      },
    });

    const testMission = await prisma.mission.findFirst();
    const testUserMission = await prisma.userMission.create({
      data: {
        userId: testUser.id,
        missionId: testMission!.id,
      },
    });

    // Now delete the User
    await prisma.user.delete({ where: { id: testUser.id } });

    // Verify cascaded items
    const remainingConv = await prisma.conversation.findUnique({ where: { id: testConv.id } });
    const remainingMsg = await prisma.message.findUnique({ where: { id: testMsg.id } });
    const remainingCheckin = await prisma.checkin.findUnique({ where: { id: testCheckin.id } });
    const remainingGift = await prisma.gift.findUnique({ where: { id: testGift.id } });
    const remainingTx = await prisma.coinTransaction.findUnique({ where: { id: testTx.id } });
    const remainingUserMission = await prisma.userMission.findUnique({ where: { id: testUserMission.id } });
    const updatedChar = await prisma.character.findUnique({ where: { id: testChar.id } });

    const userCascadePassed =
      !remainingConv &&
      !remainingMsg &&
      !remainingCheckin &&
      !remainingGift &&
      !remainingTx &&
      !remainingUserMission &&
      updatedChar !== null &&
      updatedChar.creatorId === null;

    recordResult(
      'Cascade Delete: User deletion cascades to conversations, messages, checkins, gifts, transactions, userMissions AND sets character.creatorId to null',
      userCascadePassed,
      `Conv=${!remainingConv}, Msg=${!remainingMsg}, Checkin=${!remainingCheckin}, Gift=${!remainingGift}, Tx=${!remainingTx}, UserMission=${!remainingUserMission}, CharCreatorNull=${updatedChar?.creatorId === null}`
    );

    // Clean up created test character
    await prisma.character.delete({ where: { id: testChar.id } });
  } catch (err: any) {
    recordResult('Cascade Delete: User', false, 'Failed during User cascade delete test', err.message);
  }

  // 5b. Delete Character -> Cascade to Conversations, Messages, Gifts
  try {
    const tempUser = await prisma.user.create({
      data: {
        username: 'char_cascade_user',
        email: 'char_cascade@example.com',
        passwordHash: 'hash',
      },
    });

    const tempChar = await prisma.character.create({
      data: {
        name: 'temp_char',
        personality: 'test',
        background: 'test',
        creatorId: tempUser.id,
      },
    });

    const tempConv = await prisma.conversation.create({
      data: {
        userId: tempUser.id,
        characterId: tempChar.id,
      },
    });

    const tempMsg = await prisma.message.create({
      data: {
        conversationId: tempConv.id,
        role: 'ASSISTANT',
        content: 'reply',
      },
    });

    const tempGift = await prisma.gift.create({
      data: {
        senderId: tempUser.id,
        characterId: tempChar.id,
        amount: 20,
      },
    });

    // Delete Character
    await prisma.character.delete({ where: { id: tempChar.id } });

    const remConv = await prisma.conversation.findUnique({ where: { id: tempConv.id } });
    const remMsg = await prisma.message.findUnique({ where: { id: tempMsg.id } });
    const remGift = await prisma.gift.findUnique({ where: { id: tempGift.id } });
    const remUser = await prisma.user.findUnique({ where: { id: tempUser.id } });

    const charCascadePassed = !remConv && !remMsg && !remGift && remUser !== null;

    recordResult(
      'Cascade Delete: Character deletion cascades to conversations, messages, received gifts',
      charCascadePassed,
      `Conv=${!remConv}, Msg=${!remMsg}, Gift=${!remGift}, UserStillExists=${remUser !== null}`
    );

    // Clean up tempUser
    await prisma.user.delete({ where: { id: tempUser.id } });
  } catch (err: any) {
    recordResult('Cascade Delete: Character', false, 'Failed during Character cascade delete test', err.message);
  }

  // Restore seeded state clean at end of tests
  console.log('\n--- Restoring clean database state via seed ---');
  await runSeedScript();
  console.log('✨ Clean seed restored successfully.');

  // Summary
  console.log('\n====================================================');
  console.log('SUMMARY OF TEST RESULTS');
  console.log('====================================================');
  const passedCount = results.filter((r) => r.passed).length;
  console.log(`Total Tests: ${results.length} | Passed: ${passedCount} | Failed: ${results.length - passedCount}`);
  
  if (passedCount === results.length) {
    console.log('🎉 ALL STRESS TESTS PASSED EMPIRICALLY!');
  } else {
    console.log('⚠️ SOME STRESS TESTS FAILED!');
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error('Fatal harness error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
