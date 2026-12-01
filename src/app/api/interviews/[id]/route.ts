import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const interview = await prisma.interview.findUnique({
    where: { id: (await params).id },
    include: {
      candidate: { select: { id: true, name: true, email: true } },
      recruiter: { select: { id: true, name: true, email: true } },
      job: true,
      score: true,
      proctoring_events: true,
      questions: {
        include: {
          answers: true,
        },
        orderBy: { order_index: 'asc' },
      },
    },
  });

  if (!interview) {
    return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
  }

  // Security Check 1: Candidate can ONLY view their own interview
  if (session.role === 'CANDIDATE' && interview.candidate_id !== session.id) {
    return NextResponse.json(
      { error: 'Forbidden. Candidates may only access their own interview data.' },
      { status: 403 }
    );
  }

  // Security Check 2: Recruiter can ONLY view interviews in their own organization or created by them
  if (session.role === 'RECRUITER') {
    const isOwner = interview.recruiter_id === session.id;
    const isSameOrg = session.organization_id && interview.job?.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to view another organization interview.' },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ interview });
}
