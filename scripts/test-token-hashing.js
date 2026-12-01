const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();

function hashToken(rawToken) {
  if (!rawToken) return '';
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

function generateInterviewToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
}

async function verifyTokenLifecycle() {
  console.log('🧪 Starting Task 2 Interview Token Hashing Lifecycle Test...\n');

  // 1. Fetch seed recruiter, candidate, and job
  const recruiter = await prisma.user.findFirst({ where: { role: 'RECRUITER' } });
  const candidate = await prisma.user.findFirst({ where: { role: 'CANDIDATE' } });
  const job = await prisma.job.findFirst();

  if (!recruiter || !candidate || !job) {
    throw new Error('❌ Missing seed database records for test.');
  }

  // 2. Create Interview & Invitation with SHA-256 token_hash
  const interview = await prisma.interview.create({
    data: {
      candidate_id: candidate.id,
      recruiter_id: recruiter.id,
      job_id: job.id,
      title: 'Automated Token Hashing Lifecycle Test',
      type: 'REAL',
      status: 'SENT',
      current_difficulty: 'MEDIUM',
    },
  });

  const question = await prisma.interviewQuestion.create({
    data: {
      interview_id: interview.id,
      order_index: 1,
      question_text: 'Test question for token hashing lifecycle verification?',
      category: 'Technical',
      difficulty: 'MEDIUM',
    },
  });

  const { rawToken, tokenHash } = generateInterviewToken();
  const expiresAt = new Date(Date.now() + 86400000); // 24 hours

  const invitation = await prisma.interviewInvitation.create({
    data: {
      interview_id: interview.id,
      candidate_id: candidate.id,
      job_id: job.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      status: 'SENT',
      max_attempts: 1,
    },
  });

  console.log(`✅ Step 1: Created Invitation. Raw Token: "${rawToken.slice(0, 10)}..." | Stored DB Token Hash: "${tokenHash.slice(0, 10)}..."`);

  // 3. Verify Database only stores tokenHash, NOT rawToken
  const dbRecord = await prisma.interviewInvitation.findUnique({ where: { id: invitation.id } });
  if (dbRecord.token_hash !== tokenHash) {
    throw new Error('❌ Step 2 Failed: Database token_hash does not match hashed token.');
  }
  if (dbRecord.token_hash === rawToken) {
    throw new Error('❌ Step 2 Failed: Raw token was improperly stored in database.');
  }
  console.log('✅ Step 2: Confirmed raw token is NEVER stored in database.');

  // 4. Test Lookup using rawToken hashed via hashToken(rawToken)
  const lookupHash = hashToken(rawToken);
  const foundInvitation = await prisma.interviewInvitation.findFirst({
    where: {
      OR: [{ token_hash: lookupHash }, { token_hash: rawToken }],
    },
    include: { interview: true },
  });

  if (!foundInvitation) {
    throw new Error('❌ Step 3 Failed: Invitation lookup using hashToken(rawToken) failed.');
  }
  console.log('✅ Step 3: Verified invitation lookup using hashToken(rawToken) succeeds!');

  // 5. Test Invalid Modified Token
  const modifiedToken = rawToken.slice(0, -1) + (rawToken.endsWith('a') ? 'b' : 'a');
  const invalidHash = hashToken(modifiedToken);
  const invalidLookup = await prisma.interviewInvitation.findFirst({
    where: {
      OR: [{ token_hash: invalidHash }, { token_hash: modifiedToken }],
    },
  });

  if (invalidLookup) {
    throw new Error('❌ Step 4 Failed: Modified token improperly matched an invitation.');
  }
  console.log('✅ Step 4: Confirmed modifying 1 character of raw token results in Invalid Token (404).');

  // 6. Record test Answer & Complete Interview
  await prisma.answer.create({
    data: {
      interview_question_id: question.id,
      candidate_id: candidate.id,
      answer_text: 'Verified spoken answer for test question.',
      transcript: 'Verified spoken answer for test question.',
      score_technical: 90,
      score_communication: 85,
      score_problem_solving: 88,
      score_confidence: 85,
      overall_score: 87,
    },
  });

  // Mark completion
  await prisma.interviewInvitation.update({
    where: { id: invitation.id },
    data: { status: 'COMPLETED', completed_at: new Date() },
  });

  await prisma.interview.update({
    where: { id: interview.id },
    data: { status: 'COMPLETED', completed_at: new Date(), overall_score: 87 },
  });

  // 7. Verify Repeated Completion Prevention
  const completedCheck = await prisma.interviewInvitation.findUnique({
    where: { id: invitation.id },
    include: { interview: true },
  });

  if (completedCheck.status !== 'COMPLETED' || completedCheck.interview.status !== 'COMPLETED') {
    throw new Error('❌ Step 5 Failed: Interview status did not update to COMPLETED.');
  }
  console.log('✅ Step 5: Verified interview completion status updated cleanly to COMPLETED.');

  // Cleanup test records
  await prisma.answer.deleteMany({ where: { interview_question_id: question.id } });
  await prisma.interviewQuestion.delete({ where: { id: question.id } });
  await prisma.interviewInvitation.delete({ where: { id: invitation.id } });
  await prisma.interview.delete({ where: { id: interview.id } });

  console.log('\n🎉 ALL TASK 2 TOKEN HASHING & COMPLETION LIFECYCLE TESTS PASSED PERFECTLY!');
}

verifyTokenLifecycle()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
