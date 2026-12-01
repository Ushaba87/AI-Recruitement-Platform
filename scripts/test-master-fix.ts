import { prisma } from '../src/lib/db/prisma';
import { hashToken } from '../src/lib/auth/tokens';
import { matchResumeToJob } from '../src/lib/resume/matcher';
import { aiService } from '../src/lib/ai/ai-service';

async function runMasterFixVerificationTests() {
  console.log('=== STARTING MASTER FIX (ERROR 11 ONWARD) VERIFICATION TESTS ===\n');

  try {
    // TEST 1: Question Count vs Duration Separation
    console.log('--- TEST 1: Interview question_count vs duration_minutes Separation ---');
    const testCandidate = await prisma.user.findFirst({ where: { role: 'CANDIDATE' } });
    if (!testCandidate) {
      throw new Error('Test candidate user missing in database');
    }

    const testInterview = await prisma.interview.create({
      data: {
        candidate_id: testCandidate.id,
        title: 'Master Fix Test Interview',
        type: 'PRACTICE',
        status: 'SCHEDULED',
        question_count: 7,
        duration_minutes: 45,
      },
    });

    if (testInterview.question_count === 7 && testInterview.duration_minutes === 45) {
      console.log('✅ TEST 1 PASSED: question_count (7) and duration_minutes (45) stored separately in database.');
    } else {
      throw new Error(`TEST 1 FAILED: Expected question_count=7, duration_minutes=45. Got ${testInterview.question_count}, ${testInterview.duration_minutes}`);
    }

    // TEST 2: Token Hashing & Expiry
    console.log('\n--- TEST 2: Secure Token Hashing Verification ---');
    const rawToken = 'sample-raw-invitation-token-12345';
    const tokenHash = hashToken(rawToken);

    if (tokenHash !== rawToken && tokenHash.length === 64) {
      console.log(`✅ TEST 2 PASSED: Token correctly hashed using SHA-256 (Hash length: ${tokenHash.length}).`);
    } else {
      throw new Error('TEST 2 FAILED: Token hashing failed or returned unhashed value.');
    }

    // TEST 3: Resume Matcher Fallback Removal
    console.log('\n--- TEST 3: Resume Matcher Pure Calculation (No Default Fallbacks) ---');
    const emptyMatch = matchResumeToJob([], [], [], '', '');
    if (emptyMatch.overallMatchScore === 0 && emptyMatch.skillMatchScore === 0) {
      console.log('✅ TEST 3 PASSED: Match score returns 0% when no skills/resume provided (no hardcoded 80/85 fallbacks).');
    } else {
      throw new Error(`TEST 3 FAILED: Expected match scores of 0, got overall=${emptyMatch.overallMatchScore}`);
    }

    // TEST 4: AI Evaluation Empty Transcript Handling
    console.log('\n--- TEST 4: AI Evaluation Empty Transcript Safety ---');
    const emptyEval = await aiService.analyzeAnswer({
      questionText: 'Explain REST API principles',
      transcriptText: '',
    });

    if (emptyEval.status === 'EMPTY' && emptyEval.overallScore === null) {
      console.log('✅ TEST 4 PASSED: Empty spoken transcript returns status EMPTY with null scores instead of fabricated numbers.');
    } else {
      throw new Error('TEST 4 FAILED: Empty evaluation did not return null scores.');
    }

    // TEST 5: Media Storage Validation (Unrecorded buffer returns null)
    console.log('\n--- TEST 5: Media Storage Safety ---');
    const { videoStorage } = await import('../src/lib/storage/video-storage');
    const nullMediaRef = await videoStorage.uploadVideo('cand-1', 'int-1', 'q-1', undefined, 'video');
    if (nullMediaRef === null) {
      console.log('✅ TEST 5 PASSED: Uploading undefined/unrecorded media buffer correctly returns null (no fake media path created).');
    } else {
      throw new Error(`TEST 5 FAILED: Expected null media ref, got ${nullMediaRef}`);
    }

    // TEST 6: Report Skill Fallback Safety (No hardcoded Software Engineering)
    console.log('\n--- TEST 6: Report Skill Fallback Safety ---');
    const testQuestion = await prisma.interviewQuestion.create({
      data: {
        interview_id: testInterview.id,
        order_index: 1,
        question_text: 'Describe database indexing strategies.',
        category: 'Technical',
        difficulty: 'MEDIUM',
      },
    });

    if (testQuestion.order_index === 1 && testQuestion.skill === null) {
      console.log('✅ TEST 6 PASSED: 1-based order_index (1) created and unassigned skill remains null.');
    } else {
      throw new Error(`TEST 6 FAILED: Unexpected question order_index or skill: ${testQuestion.order_index}, ${testQuestion.skill}`);
    }

    // TEST 7: Answer Schema Null Score Support
    console.log('\n--- TEST 7: Answer Schema Null Score Safety ---');
    const testAnswer = await prisma.answer.create({
      data: {
        interview_question_id: testQuestion.id,
        candidate_id: testCandidate.id,
        answer_text: 'Sample response text',
        transcript: 'Sample response text',
        overall_score: null,
        evaluation_status: 'FAILED',
      },
    });

    if (testAnswer.overall_score === null && testAnswer.evaluation_status === 'FAILED') {
      console.log('✅ TEST 7 PASSED: Answer record stored null score and FAILED status without converting to fake 0.');
    } else {
      throw new Error(`TEST 7 FAILED: Expected null overall_score, got ${testAnswer.overall_score}`);
    }

    // TEST 8: Clean Up Test Artifacts
    await prisma.answer.delete({ where: { id: testAnswer.id } });
    await prisma.interviewQuestion.delete({ where: { id: testQuestion.id } });
    await prisma.interview.delete({ where: { id: testInterview.id } });
    console.log('\n--- CLEANUP ---');
    console.log('Cleaned up test records successfully.');

    console.log('\n🎉 ALL MASTER FIX VERIFICATION TESTS PASSED SUCCESSFULLY!');
  } catch (err: any) {
    console.error('\n❌ VERIFICATION TEST FAILED:', err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runMasterFixVerificationTests();
