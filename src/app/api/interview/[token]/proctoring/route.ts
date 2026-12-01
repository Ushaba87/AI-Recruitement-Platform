import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashToken } from '@/lib/auth/tokens';
import { isProctoringEventType, recordProctoringEvent } from '@/lib/proctoring/events';

async function getActiveInvitation(rawToken: string) {
  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: hashToken(rawToken) },
    include: { interview: { select: { id: true, status: true } } },
  });
  if (!invitation) return { response: NextResponse.json({ error: 'Invalid interview link.' }, { status: 404 }) };
  if (invitation.expires_at.getTime() < Date.now()) {
    return { response: NextResponse.json({ error: 'This interview link has expired.' }, { status: 410 }) };
  }
  if (invitation.status !== 'STARTED' || ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(invitation.interview.status)) {
    return { response: NextResponse.json({ error: 'Start an active interview before using proctoring.' }, { status: 409 }) };
  }
  return { invitation };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const result = await getActiveInvitation(token);
  if (!result.invitation) return result.response!;

  const events = await prisma.proctoringEvent.findMany({
    where: { interview_id: result.invitation.interview_id },
    orderBy: { timestamp: 'asc' },
  });
  return NextResponse.json({ events, eventCount: events.length });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const result = await getActiveInvitation(token);
  if (!result.invitation) return result.response!;

  const body = await req.json().catch(() => ({}));
  if (!isProctoringEventType(body.eventType)) {
    return NextResponse.json({ error: 'Unsupported proctoring event.' }, { status: 400 });
  }

  const event = await recordProctoringEvent(result.invitation.interview_id, body.eventType);
  return NextResponse.json({ message: 'Proctoring event recorded.', event });
}
