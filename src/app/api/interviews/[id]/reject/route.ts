import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { logAuditEvent } from '@/lib/audit/audit-service';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const interviewId = (await params).id;
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: { job: true },
  });

  if (!interview || !interview.job_id || !interview.job) {
    return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
  }
  const jobId = interview.job_id;

  // Security Check: Verify recruiter authorization for job
  if (session.role !== 'ADMIN') {
    const isOwner = interview.recruiter_id === session.id;
    const isSameOrg = session.organization_id && interview.job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to modify applications for another organization.' },
        { status: 403 }
      );
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({
      where: {
        job_id_candidate_id: {
          job_id: jobId,
          candidate_id: interview.candidate_id,
        },
      },
    });

    if (!application || application.status === 'REJECTED') {
      return { changed: false, applicationFound: !!application };
    }

    // Only transition from the status we actually read. This prevents a repeat
    // rejection request from creating a second history entry.
    const update = await tx.application.updateMany({
      where: { id: application.id, status: application.status },
      data: { status: 'REJECTED' },
    });

    if (update.count !== 1) {
      return { changed: false, applicationFound: true };
    }

    await tx.candidateStatusHistory.create({
      data: {
        candidate_id: interview.candidate_id,
        changed_by: session.id,
        old_status: application.status,
        new_status: 'REJECTED',
        reason: 'Candidate application rejected by recruiter',
      },
    });

    return { changed: true, applicationFound: true };
  });

  if (!result.applicationFound) {
    return NextResponse.json({ error: 'Candidate application was not found for this job.' }, { status: 404 });
  }

  // A concurrent status change should not be overwritten by a stale rejection.
  if (!result.changed) {
    const currentApplication = await prisma.application.findUnique({
      where: {
        job_id_candidate_id: {
          job_id: jobId,
          candidate_id: interview.candidate_id,
        },
      },
      select: { status: true },
    });

    if (currentApplication && currentApplication.status !== 'REJECTED') {
      return NextResponse.json(
        { error: 'The application status changed before it could be rejected. Refresh and try again.' },
        { status: 409 }
      );
    }
  }

  if (result.changed) {
    await logAuditEvent({
      userId: session.id,
      action: 'CANDIDATE_REJECTED',
      entityType: 'APPLICATION',
      entityId: interview.candidate_id,
    });
  }

  return NextResponse.json({ message: 'Candidate application rejected' });
}
