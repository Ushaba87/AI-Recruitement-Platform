import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashToken } from '@/lib/auth/tokens';
import { logAuditEvent } from '@/lib/audit/audit-service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await params;
  const tokenHash = hashToken(rawToken);

  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: tokenHash },
    include: {
      candidate: { select: { id: true, name: true, email: true } },
      job: {
        select: {
          id: true,
          title: true,
          department: true,
          location: true,
          description: true,
          organization: { select: { name: true } },
        },
      },
      interview: {
        include: {
          questions: { orderBy: { order_index: 'asc' } },
        },
      },
    },
  });

  if (!invitation) {
    return NextResponse.json({ error: 'Invalid or non-existent interview link token' }, { status: 404 });
  }

  // Check expiration
  if (new Date() > new Date(invitation.expires_at)) {
    return NextResponse.json({ error: 'This interview link has expired' }, { status: 410 });
  }

  // Check max attempts
  if (invitation.attempt_count >= invitation.max_attempts && invitation.status === 'COMPLETED') {
    return NextResponse.json({ error: 'This candidate interview has already been submitted and completed' }, { status: 403 });
  }

  // Mark status OPENED if SENT
  if (invitation.status === 'SENT') {
    await prisma.interviewInvitation.update({
      where: { id: invitation.id },
      data: { status: 'OPENED', opened_at: new Date() },
    });

    await logAuditEvent({
      userId: invitation.candidate_id,
      action: 'CANDIDATE_OPENED_LINK',
      entityType: 'INVITATION',
      entityId: invitation.id,
    });
  }

  return NextResponse.json({
    invitation: {
      id: invitation.id,
      status: invitation.status,
      expires_at: invitation.expires_at,
      candidate: invitation.candidate,
      job: invitation.job,
      interview: {
        id: invitation.interview.id,
        title: invitation.interview.title,
        type: invitation.interview.type,
        durationMinutes: invitation.interview.duration_minutes || 30,
        questionCount: invitation.interview.question_count || 5,
        totalQuestions: invitation.interview.question_count || 5,
        currentDifficulty: invitation.interview.current_difficulty || 'MEDIUM',
      },
    },
  });
}
