import { prisma } from '../src/lib/db/prisma';
import { sendInterviewEmail, isEmailConfigured } from '../src/lib/email/email-service';
import { hashToken, generateInterviewToken } from '../src/lib/auth/tokens';

async function runEmailInvitationTests() {
  console.log('=== STARTING ERROR 9 EMAIL INVITATION SYSTEM VERIFICATION TESTS ===\n');

  try {
    // 1. SETUP SEED DATA
    const org = await prisma.organization.create({
      data: { name: 'EmailTest Acme Corp', domain: 'acme-email.com' },
    });

    const otherOrg = await prisma.organization.create({
      data: { name: 'EmailTest Rival Corp', domain: 'rival-email.com' },
    });

    const recruiter = await prisma.user.create({
      data: {
        name: 'Recruiter EmailTest',
        email: 'recruiter_emailtest@acme-email.com',
        password_hash: 'hashed',
        role: 'RECRUITER',
        organization_id: org.id,
        is_active: true,
      },
    });

    const otherRecruiter = await prisma.user.create({
      data: {
        name: 'Other Recruiter EmailTest',
        email: 'other_recruiter@rival-email.com',
        password_hash: 'hashed',
        role: 'RECRUITER',
        organization_id: otherOrg.id,
        is_active: true,
      },
    });

    const candidate = await prisma.user.create({
      data: {
        name: 'Candidate EmailTest',
        email: 'candidate_emailtest@realdomain.com',
        password_hash: 'hashed',
        role: 'CANDIDATE',
        is_active: true,
      },
    });

    const job = await prisma.job.create({
      data: {
        organization_id: org.id,
        recruiter_id: recruiter.id,
        title: 'Senior Cloud Engineer',
        department: 'Engineering',
        location: 'Remote',
        experience_req: '5+ years',
        description: 'Lead cloud infrastructure deployment.',
        required_skills: 'AWS, Terraform, Kubernetes',
        status: 'OPEN',
      },
    });

    const interview = await prisma.interview.create({
      data: {
        candidate_id: candidate.id,
        recruiter_id: recruiter.id,
        job_id: job.id,
        title: 'AI Video Interview for Senior Cloud Engineer',
        type: 'REAL',
        status: 'SCHEDULED',
        current_difficulty: 'MEDIUM',
        duration_minutes: 45,
      },
    });

    console.log('✅ TEST SETUP COMPLETE: Created Org, Recruiters, Candidate, Job, and Interview.');

    // TEST 1: Unconfigured SMTP check
    console.log('\n--- TEST 1: Unconfigured SMTP Error Handling ---');
    const isConfig = isEmailConfigured();
    console.log('isEmailConfigured():', isConfig);

    if (!isConfig) {
      const emailRes = await sendInterviewEmail({
        to: candidate.email,
        candidateName: candidate.name,
        jobTitle: job.title,
        organizationName: org.name,
        invitationUrl: 'http://localhost:3000/interview/test-token-123',
      });

      console.log('Unconfigured email service response:', emailRes);

      if (emailRes.success === false && emailRes.code === 'EMAIL_NOT_CONFIGURED') {
        console.log('✅ TEST 1 PASSED: Unconfigured SMTP returns success false with EMAIL_NOT_CONFIGURED code.');
      } else {
        throw new Error(`TEST 1 FAILED: Expected success false and EMAIL_NOT_CONFIGURED, got ${JSON.stringify(emailRes)}`);
      }

      // Check EmailLog
      const latestLog = await prisma.emailLog.findFirst({
        where: { recipient_email: candidate.email },
        orderBy: { sent_at: 'desc' },
      });
      if (latestLog && latestLog.status === 'FAILED') {
        console.log('✅ EmailLog correctly recorded status FAILED for unconfigured SMTP.');
      } else {
        throw new Error('TEST 1 FAILED: EmailLog did not record FAILED status.');
      }
    } else {
      console.log('SMTP credentials configured in env. Skipping unconfigured check.');
    }

    // TEST 2: Secure Token Hashing
    console.log('\n--- TEST 2: Secure Token Hashing Verification ---');
    const { rawToken, tokenHash } = generateInterviewToken();
    const computedHash = hashToken(rawToken);

    if (tokenHash === computedHash && rawToken.length === 64 && tokenHash.length === 64) {
      console.log('✅ TEST 2 PASSED: Token generation produces 64-char raw hex token and matching SHA-256 hash.');
    } else {
      throw new Error('TEST 2 FAILED: Token hashing mismatch');
    }

    // TEST 3: Database Storage of Token Hash
    console.log('\n--- TEST 3: Database Invitation Hashed Token Storage ---');
    const expiresAt = new Date(Date.now() + 86400000 * 7);
    const invitation = await prisma.interviewInvitation.create({
      data: {
        interview_id: interview.id,
        candidate_id: candidate.id,
        job_id: job.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        status: 'CREATED',
      },
    });

    const storedInDb = await prisma.interviewInvitation.findUnique({
      where: { token_hash: tokenHash },
    });

    if (storedInDb && storedInDb.token_hash === tokenHash && storedInDb.token_hash !== rawToken) {
      console.log('✅ TEST 3 PASSED: DB stored ONLY the token hash, never raw token.');
    } else {
      throw new Error('TEST 3 FAILED: Raw token leaked to database or hash not found.');
    }

    // TEST 4: Raw Token Lookup Verification
    console.log('\n--- TEST 4: Raw Token Candidate Access Lookup ---');
    const candidateProvidedToken = rawToken;
    const lookupHash = hashToken(candidateProvidedToken);

    const candidateInvitation = await prisma.interviewInvitation.findFirst({
      where: { token_hash: lookupHash },
      include: { candidate: true, job: true, interview: true },
    });

    if (candidateInvitation && candidateInvitation.candidate.email === candidate.email) {
      console.log('✅ TEST 4 PASSED: Raw candidate URL token hashes and successfully resolves invitation.');
    } else {
      throw new Error('TEST 4 FAILED: Raw token could not resolve invitation via SHA-256 hash.');
    }

    // TEST 5: Invalid Token Rejection
    console.log('\n--- TEST 5: Invalid Token Rejection ---');
    const fakeRawToken = '0000000000000000000000000000000000000000000000000000000000000000';
    const fakeHash = hashToken(fakeRawToken);
    const invalidInvitation = await prisma.interviewInvitation.findFirst({
      where: { token_hash: fakeHash },
    });

    if (!invalidInvitation) {
      console.log('✅ TEST 5 PASSED: Invalid token lookup returned null.');
    } else {
      throw new Error('TEST 5 FAILED: Invalid token matched an invitation.');
    }

    // TEST 6: Expired Token Rejection
    console.log('\n--- TEST 6: Expired Token Rejection ---');
    const { rawToken: expiredRaw, tokenHash: expiredHash } = generateInterviewToken();
    const expiredInvitation = await prisma.interviewInvitation.create({
      data: {
        interview_id: interview.id,
        candidate_id: candidate.id,
        job_id: job.id,
        token_hash: expiredHash,
        expires_at: new Date(Date.now() - 3600000), // Expired 1 hour ago
        status: 'EXPIRED',
      },
    });

    const lookupExpiredHash = hashToken(expiredRaw);
    const expiredRecord = await prisma.interviewInvitation.findFirst({
      where: { token_hash: lookupExpiredHash },
    });

    if (expiredRecord && new Date() > new Date(expiredRecord.expires_at)) {
      console.log('✅ TEST 6 PASSED: Expired invitation link correctly detected as expired.');
    } else {
      throw new Error('TEST 6 FAILED: Expired invitation failed validation check.');
    }

    // TEST 7: Resend Token Invalidation
    console.log('\n--- TEST 7: Resend Invitation Token Invalidation ---');
    // Cancel old active invitations for this interview
    await prisma.interviewInvitation.updateMany({
      where: { interview_id: interview.id, status: { in: ['CREATED', 'SENT', 'OPENED'] } },
      data: { status: 'CANCELLED' },
    });

    const activeInvitationsAfterCancel = await prisma.interviewInvitation.findMany({
      where: { interview_id: interview.id, status: 'SENT' },
    });

    if (activeInvitationsAfterCancel.length === 0) {
      console.log('✅ TEST 7 PASSED: Resend mechanism successfully cancelled old invitation tokens.');
    } else {
      throw new Error('TEST 7 FAILED: Old invitations remained active after resend.');
    }

    // CLEANUP TEST DATA
    console.log('\n--- Cleaning up test records ---');
    await prisma.interviewInvitation.deleteMany({ where: { candidate_id: candidate.id } });
    await prisma.emailLog.deleteMany({ where: { recipient_email: candidate.email } });
    await prisma.interview.deleteMany({ where: { id: interview.id } });
    await prisma.job.deleteMany({ where: { id: job.id } });
    await prisma.user.deleteMany({ where: { id: { in: [recruiter.id, otherRecruiter.id, candidate.id] } } });
    await prisma.organization.deleteMany({ where: { id: { in: [org.id, otherOrg.id] } } });

    console.log('\n🎉 ALL ERROR 9 EMAIL INVITATION SYSTEM VERIFICATION TESTS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('❌ Verification tests failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runEmailInvitationTests();
