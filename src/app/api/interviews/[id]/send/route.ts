import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { generateInterviewToken } from '@/lib/auth/tokens';
import { sendInterviewEmail } from '@/lib/email/sender';
import { logAuditEvent } from '@/lib/audit/audit-service';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized. Recruiter access required.' }, { status: 403 });
  }

  const { id: interviewId } = await params;
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: {
      candidate: true,
      job: {
        include: { organization: true },
      },
    },
  });

  if (!interview || !interview.job || !interview.candidate) {
    return NextResponse.json({ error: 'Interview, candidate, or job record not found' }, { status: 404 });
  }

  // Security & Authorization Check: Verify recruiter owns job/interview or belongs to same organization
  if (session.role !== 'ADMIN') {
    const isOwner = interview.recruiter_id === session.id;
    const isSameOrg = session.organization_id && interview.job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to send invitations for another organization.' },
        { status: 403 }
      );
    }
  }

  // Invalidate any previous invitation tokens for this interview session to prevent duplicate/uncontrolled tokens
  await prisma.interviewInvitation.updateMany({
    where: { interview_id: interviewId, status: { in: ['SENT', 'CREATED', 'OPENED'] } },
    data: { status: 'CANCELLED' },
  });

  // Generate cryptographically secure raw token and SHA-256 tokenHash
  const { rawToken, tokenHash } = generateInterviewToken();
  const expiresAt = new Date(Date.now() + 86400000 * 7); // 7 days expiration

  const appUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || req.headers.get('origin') || 'http://localhost:3000';
  const invitationUrl = `${appUrl}/interview/${rawToken}`;
  const invitation = await prisma.interviewInvitation.create({
    data: {
      interview_id: interviewId,
      candidate_id: interview.candidate_id,
      job_id: interview.job_id!,
      token_hash: tokenHash,
      expires_at: expiresAt,
      sent_at: null,
      status: 'CREATED',
      max_attempts: 1,
    },
  });

  // Candidate email taken strictly from authoritative database record
  const candidateEmail = interview.candidate.email;

  // Attempt real email delivery using configured server SMTP credentials
  const emailResult = await sendInterviewEmail({
    to: candidateEmail,
    candidateName: interview.candidate.name,
    jobTitle: interview.job.title,
    organizationName: interview.job.organization?.name || 'Hiring Organization',
    invitationUrl,
    durationMinutes: interview.duration_minutes || 30,
    expiresAt,
    interviewId,
  });
  await prisma.interviewInvitation.update({
    where: { id: invitation.id },
    data: {
      status: emailResult.success ? 'SENT' : 'CREATED',
      sent_at: emailResult.success ? new Date() : null,
    },
  });

  if (emailResult.success) {
    // Update interview status to SENT
    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'SENT', expires_at: expiresAt },
    });

    // Update Application status to INTERVIEW_INVITED
    await prisma.application.updateMany({
      where: { job_id: interview.job_id!, candidate_id: interview.candidate_id },
      data: { status: 'INTERVIEW_INVITED' },
    });

    await logAuditEvent({
      userId: session.id,
      action: 'INTERVIEW_SENT',
      entityType: 'INVITATION',
      entityId: invitation.id,
      metadata: { invitationUrl, emailResult },
    });

    return NextResponse.json({
      success: true,
      emailSent: true,
      message: emailResult.message,
      invitationUrl,
      token: rawToken,
      invitationId: invitation.id,
    });
  } else {
    await logAuditEvent({
      userId: session.id,
      action: 'INTERVIEW_SEND_FAILED',
      entityType: 'INVITATION',
      entityId: invitation.id,
      metadata: { invitationUrl, error: emailResult.error },
    });

    const statusCode = emailResult.code === 'EMAIL_NOT_CONFIGURED' ? 400 : 500;

    return NextResponse.json(
      {
        success: false,
        emailSent: false,
        error: emailResult.code,
        message: emailResult.message,
        invitationUrl,
        token: rawToken,
        invitationId: invitation.id,
      },
      { status: statusCode }
    );
  }
}
