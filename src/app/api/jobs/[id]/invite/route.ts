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

  try {
    const { candidateId } = await req.json();
    if (typeof candidateId !== 'string' || !candidateId.trim()) {
      return NextResponse.json({ error: 'Select a candidate for this interview invitation.' }, { status: 400 });
    }

    const job = await prisma.job.findUnique({ where: { id: (await params).id }, include: { organization: true } });
    if (!job) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });

    if (session.role !== 'ADMIN') {
      const ownsJob = job.recruiter_id === session.id;
      const sharesOrganization = Boolean(session.organization_id && job.organization_id === session.organization_id);
      if (!ownsJob && !sharesOrganization) {
        return NextResponse.json({ error: 'You can only invite candidates to jobs in your organization.' }, { status: 403 });
      }
    }

    const [candidate, application] = await Promise.all([
      prisma.user.findUnique({ where: { id: candidateId }, select: { id: true, name: true, email: true, role: true } }),
      prisma.application.findUnique({ where: { job_id_candidate_id: { job_id: job.id, candidate_id: candidateId } } }),
    ]);
    if (!candidate || candidate.role !== 'CANDIDATE') return NextResponse.json({ error: 'Candidate account not found.' }, { status: 404 });
    if (!application) return NextResponse.json({ error: 'This candidate must apply for the job before receiving an interview invitation.' }, { status: 409 });
    const profile = await getCandidateProfileReadiness(candidate.id);
    if (!profile.complete) {
      return NextResponse.json({ error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE, code: 'PROFILE_INCOMPLETE' }, { status: 409 });
    }
    if (['REJECTED', 'SELECTED'].includes(application.status)) {
      return NextResponse.json({ error: `This application is already marked ${application.status.toLowerCase()}.` }, { status: 409 });
    }

    const runningInterviews = await prisma.interview.findMany({
      where: {
        application_id: application.id,
        status: { in: ['STARTED', 'IN_PROGRESS'] },
      },
      select: { id: true, title: true },
    });
    const runningTheoryInterview = runningInterviews.find((item) => !isTechnicalCodingRound(item.title));
    if (runningTheoryInterview) {
      return NextResponse.json({
        error: 'The candidate has already started the theory interview for this application.',
        interviewId: runningTheoryInterview.id,
      }, { status: 409 });
    }

    const activeInterviews = await prisma.interview.findMany({
      where: { application_id: application.id, status: { in: ['SCHEDULED', 'SENT'] } },
      orderBy: { created_at: 'desc' },
    });
    let interview = activeInterviews.find((item) => !isTechnicalCodingRound(item.title)) || null;
    if (!interview) {
      interview = await prisma.interview.create({
        data: {
          application_id: application.id,
          candidate_id: candidate.id,
          recruiter_id: session.id,
          job_id: job.id,
          title: `AI Interview: ${job.title} [ROUND 1: THEORY]`,
          type: 'REAL',
          status: 'SCHEDULED',
          question_count: 5,
          current_difficulty: 'MEDIUM',
          duration_minutes: 30,
          scheduled_at: new Date(),
        },
      });
    } else if (!interview.title.includes('[ROUND 1: THEORY]')) {
      interview = await prisma.interview.update({
        where: { id: interview.id },
        data: { title: `AI Interview: ${job.title} [ROUND 1: THEORY]` },
      });
    }

    await prisma.interviewInvitation.updateMany({
      where: { interview_id: interview.id, status: { in: ['SENT', 'CREATED', 'OPENED'] } },
      data: { status: 'CANCELLED' },
    });

    const { rawToken, tokenHash } = generateInterviewToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const appUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || req.headers.get('origin') || 'http://localhost:3000';
    const invitationUrl = `${appUrl.replace(/\/$/, '')}/interview/${rawToken}`;
    const invitation = await prisma.interviewInvitation.create({
      data: {
        interview_id: interview.id,
        candidate_id: candidate.id,
        job_id: job.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        status: 'CREATED',
        sent_at: null,
        max_attempts: 1,
      },
    });
    const emailResult = await sendInterviewEmail({
      to: candidate.email,
      candidateName: candidate.name,
      jobTitle: job.title,
      organizationName: job.organization?.name || 'Hiring Organization',
      invitationUrl,
      durationMinutes: interview.duration_minutes,
      expiresAt,
      interviewId: interview.id,
    });
    await prisma.interviewInvitation.update({
      where: { id: invitation.id },
      data: {
        status: emailResult.success ? 'SENT' : 'CREATED',
        sent_at: emailResult.success ? new Date() : null,
      },
    });

    await prisma.interview.update({
      where: { id: interview.id },
      data: { status: emailResult.success ? 'SENT' : 'SCHEDULED', expires_at: expiresAt },
    });
    await prisma.application.update({ where: { id: application.id }, data: { status: 'INTERVIEW_INVITED' } });
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: candidate.id,
          title: 'Interview Invitation',
          message: `You have been invited to interview for ${job.title}.`,
        },
      },
      update: { is_read: false, created_at: new Date() },
      create: {
        user_id: candidate.id,
        title: 'Interview Invitation',
        message: `You have been invited to interview for ${job.title}.`,
      },
    });
    await logAuditEvent({
      userId: session.id,
      action: emailResult.success ? 'INTERVIEW_SENT' : 'INTERVIEW_INVITATION_CREATED',
      entityType: 'INVITATION',
      entityId: invitation.id,
      metadata: { jobId: job.id, candidateId: candidate.id, emailSent: emailResult.success },
    });

    return NextResponse.json({
      success: true,
      emailSent: emailResult.success,
      message: emailResult.success
        ? `Interview invitation emailed to ${candidate.name}.`
        : `Interview invitation added to ${candidate.name}'s dashboard. Add SMTP settings to send email invitations.`,
      interviewId: interview.id,
      interviewLink: `/candidate/interviews/${interview.id}`,
      invitationUrl: emailResult.success ? undefined : invitationUrl,
    }, { status: 201 });
  } catch (error) {
    console.error('Could not create interview invitation:', error);
    return NextResponse.json({ error: 'Unable to create this interview invitation. Please try again.' }, { status: 500 });
  }
}
