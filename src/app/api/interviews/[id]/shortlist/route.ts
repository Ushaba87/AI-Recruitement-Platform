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

  const application = await prisma.application.findUnique({
    where: { job_id_candidate_id: { job_id: interview.job_id, candidate_id: interview.candidate_id } },
  });
  if (!application) {
    return NextResponse.json({ error: 'Candidate application was not found for this job.' }, { status: 404 });
  }

  if (application.status !== 'SHORTLISTED') {
    await prisma.application.update({
      where: { id: application.id },
      data: { status: 'SHORTLISTED' },
    });

    await prisma.candidateStatusHistory.create({
      data: {
        candidate_id: interview.candidate_id,
        changed_by: session.id,
        old_status: application.status,
        new_status: 'SHORTLISTED',
        reason: 'Candidate shortlisted by recruiter',
      },
    });
  }

  // Notify candidate
  const shortlistMessage = `Congratulations! Your application for "${interview.job.title}" has been shortlisted by the recruiting team.`;
  await prisma.notification.upsert({
    where: { user_id_title_message: { user_id: interview.candidate_id, title: 'Application Shortlisted!', message: shortlistMessage } },
    update: { is_read: false, created_at: new Date() },
    create: { user_id: interview.candidate_id, title: 'Application Shortlisted!', message: shortlistMessage },
  });

  await logAuditEvent({
    userId: session.id,
    action: 'CANDIDATE_SHORTLISTED',
    entityType: 'APPLICATION',
    entityId: interview.candidate_id,
  });

  return NextResponse.json({ message: 'Candidate shortlisted successfully' });
}
