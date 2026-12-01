import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { generateInterviewToken } from '@/lib/auth/tokens';
import { prisma } from '@/lib/db/prisma';
import { logAuditEvent } from '@/lib/audit/audit-service';
import { sendInterviewEmail } from '@/lib/email/sender';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { getCandidateProfileReadiness, INCOMPLETE_CANDIDATE_PROFILE_MESSAGE } from '@/lib/resume/application-matching';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Recruiter access is required to invite a candidate.' }, { status: 403 });
  }

  const firstRound = await prisma.interview.findUnique({
    where: { id: (await params).id },
    include: {
      candidate: { select: { id: true, name: true, email: true } },
      job: { include: { organization: true } },
      application: { select: { status: true } },
    },
  });
  if (!firstRound?.job || !firstRound.candidate || !firstRound.application_id) {
    return NextResponse.json({ error: 'A job application is required to create the next round.' }, { status: 404 });
  }
  if (firstRound.type !== 'REAL' || firstRound.status !== 'COMPLETED' || isTechnicalCodingRound(firstRound.title)) {
    return NextResponse.json({ error: 'Complete the first theory interview before inviting the candidate to the coding round.' }, { status: 409 });
  }
  if (firstRound.application?.status !== 'SHORTLISTED') {
    return NextResponse.json({ error: 'Shortlist the candidate after the theory round before inviting them to the coding round.' }, { status: 409 });
  }
  const candidateProfile = await getCandidateProfileReadiness(firstRound.candidate_id);
  if (!candidateProfile.complete) {
    return NextResponse.json({ error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE, code: 'PROFILE_INCOMPLETE' }, { status: 409 });
  }
  if (session.role !== 'ADMIN') {
    const ownsJob = firstRound.job.recruiter_id === session.id;
    const ownsInterview = firstRound.recruiter_id === session.id;
    const sharesOrganization = Boolean(session.organization_id && firstRound.job.organization_id === session.organization_id);
    if (!ownsJob && !ownsInterview && !sharesOrganization) {
      return NextResponse.json({ error: 'You can only invite candidates for interviews in your organization.' }, { status: 403 });
    }
  }

  const priorRounds = await prisma.interview.findMany({
    where: { application_id: firstRound.application_id, type: 'REAL' },
    orderBy: { created_at: 'desc' },
  });
  const existingCodingRound = priorRounds.find((item) => isTechnicalCodingRound(item.title));
  if (existingCodingRound?.status === 'COMPLETED') {
    return NextResponse.json({ error: 'The technical coding round is already completed.', interviewId: existingCodingRound.id }, { status: 409 });
  }
  if (existingCodingRound && ['IN_PROGRESS', 'STARTED'].includes(existingCodingRound.status)) {
    return NextResponse.json({ error: 'The candidate has already started the technical coding round.', interviewId: existingCodingRound.id }, { status: 409 });
  }
  if (existingCodingRound && !['SCHEDULED', 'SENT'].includes(existingCodingRound.status)) {
    return NextResponse.json({ error: 'A technical coding round already exists for this application.', interviewId: existingCodingRound.id }, { status: 409 });
  }

  let codingRound = existingCodingRound;
  if (!codingRound) {
    codingRound = await prisma.interview.create({
      data: {
        application_id: firstRound.application_id,
        candidate_id: firstRound.candidate_id,
        recruiter_id: session.id,
        job_id: firstRound.job_id,
        title: `AI Technical Coding Interview: ${firstRound.job.title} [ROUND 2]`,
        type: 'REAL',
        status: 'SCHEDULED',
        question_count: 3,
        current_difficulty: 'MEDIUM',
        duration_minutes: 45,
        scheduled_at: new Date(),
      },
    });
  }

  await prisma.interviewInvitation.updateMany({
    where: { interview_id: codingRound.id, status: { in: ['SENT', 'CREATED', 'OPENED'] } },
    data: { status: 'CANCELLED' },
  });

  const { rawToken, tokenHash } = generateInterviewToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const appUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || req.headers.get('origin') || 'http://localhost:3000';
  const invitationUrl = `${appUrl.replace(/\/$/, '')}/interview/${rawToken}`;
  const invitation = await prisma.interviewInvitation.create({
    data: {
      interview_id: codingRound.id,
      candidate_id: firstRound.candidate_id,
      job_id: firstRound.job_id!,
      token_hash: tokenHash,
      expires_at: expiresAt,
      status: 'CREATED',
      sent_at: null,
      max_attempts: 1,
    },
  });
  const emailResult = await sendInterviewEmail({
    to: firstRound.candidate.email,
    candidateName: firstRound.candidate.name,
    jobTitle: `Technical Coding Round: ${firstRound.job.title}`,
    organizationName: firstRound.job.organization?.name || 'Hiring Organization',
    invitationUrl,
    durationMinutes: codingRound.duration_minutes,
    expiresAt,
    subject: `Technical Coding Interview Invitation for ${firstRound.job.title}`,
    interviewId: codingRound.id,
  });
  await prisma.interviewInvitation.update({
    where: { id: invitation.id },
    data: {
      status: emailResult.success ? 'SENT' : 'CREATED',
      sent_at: emailResult.success ? new Date() : null,
    },
  });
  await prisma.interview.update({
    where: { id: codingRound.id },
    data: { status: emailResult.success ? 'SENT' : 'SCHEDULED', expires_at: expiresAt },
  });
  await prisma.application.update({
    where: { id: firstRound.application_id },
    data: { status: 'INTERVIEW_INVITED' },
  });
  await prisma.notification.upsert({
    where: {
      user_id_title_message: {
        user_id: firstRound.candidate_id,
        title: 'Technical Coding Interview Invitation',
        message: `You have been invited to the technical coding round for ${firstRound.job.title}.`,
      },
    },
    update: { is_read: false, created_at: new Date() },
    create: {
      user_id: firstRound.candidate_id,
      title: 'Technical Coding Interview Invitation',
      message: `You have been invited to the technical coding round for ${firstRound.job.title}.`,
    },
  });
  await logAuditEvent({
    userId: session.id,
    action: emailResult.success ? 'TECHNICAL_CODING_INTERVIEW_SENT' : 'TECHNICAL_CODING_INTERVIEW_CREATED',
    entityType: 'INVITATION',
    entityId: invitation.id,
    metadata: { jobId: firstRound.job.id, candidateId: firstRound.candidate_id, emailSent: emailResult.success },
  });

  return NextResponse.json({
    success: true,
    emailSent: emailResult.success,
    message: emailResult.success
      ? 'Technical coding round invitation sent; it is also available on the candidate dashboard.'
      : 'Technical coding round created and added to the candidate dashboard. Email could not be sent with the current mail settings.',
    invitationUrl,
    interviewId: codingRound.id,
  });
}
