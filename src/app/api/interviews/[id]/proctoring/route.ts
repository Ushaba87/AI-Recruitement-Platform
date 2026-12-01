import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isProctoringEventType, recordProctoringEvent } from '@/lib/proctoring/events';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Candidate access is required.' }, { status: 403 });
  }

  const interview = await prisma.interview.findUnique({
    where: { id: (await params).id },
    select: { id: true, candidate_id: true },
  });
  if (!interview) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });
  if (interview.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You may only view your own interview events.' }, { status: 403 });
  }

  const events = await prisma.proctoringEvent.findMany({
    where: { interview_id: interview.id },
    orderBy: { timestamp: 'asc' },
  });
  return NextResponse.json({ events, eventCount: events.length });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Candidate access is required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  if (!isProctoringEventType(body.eventType)) {
    return NextResponse.json({ error: 'Unsupported proctoring event.' }, { status: 400 });
  }

  const interview = await prisma.interview.findUnique({
    where: { id: (await params).id },
    select: { id: true, candidate_id: true, status: true, expires_at: true },
  });
  if (!interview) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });
  if (interview.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You may only report events for your own interview.' }, { status: 403 });
  }
  if (!['STARTED', 'IN_PROGRESS'].includes(interview.status)) {
    return NextResponse.json({ error: 'Start the interview before reporting proctoring events.' }, { status: 409 });
  }
  if (interview.expires_at && interview.expires_at.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This interview has expired.' }, { status: 410 });
  }

  const event = await recordProctoringEvent(interview.id, body.eventType);
  return NextResponse.json({ message: 'Proctoring event recorded.', event });
}
