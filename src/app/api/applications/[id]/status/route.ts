import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { logAuditEvent } from '@/lib/audit/audit-service';

// Keep this aligned with the application workflow. INTERVIEW and COMPLETED
// are retained because existing records and older screens still use them.
const APPLICATION_STATUSES = new Set([
  'APPLIED',
  'INTERVIEW_INVITED',
  'INTERVIEW_STARTED',
  'INTERVIEW_COMPLETED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'REJECTED',
  'SELECTED',
  'HIRED',
  'INTERVIEW',
  'COMPLETED',
]);

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionUser(req);
    if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized. Recruiter access required.' }, { status: 403 });
    }

    const applicationId = (await params).id;
    if (!applicationId) {
      return NextResponse.json({ error: 'Application ID is required' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'A valid status update is required' }, { status: 400 });
    }
    const { status: requestedStatus, reason } = body;

    if (typeof requestedStatus !== 'string' || !requestedStatus.trim()) {
      return NextResponse.json({ error: 'Valid status is required' }, { status: 400 });
    }

    const newStatus = requestedStatus.trim().toUpperCase();
    if (!APPLICATION_STATUSES.has(newStatus)) {
      return NextResponse.json(
        { error: `Unsupported application status. Choose one of: ${[...APPLICATION_STATUSES].join(', ')}.` },
        { status: 400 }
      );
    }

    const statusReason = typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : `Status updated by recruiter to ${newStatus}`;

    // Find application and job
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: true,
        candidate: { select: { id: true, name: true, email: true } },
      },
    });

    if (!application) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    // Authorization check: recruiter must own job or belong to same org
    if (session.role !== 'ADMIN') {
      const isOwner = application.job.recruiter_id === session.id;
      const isSameOrg = session.organization_id && application.job.organization_id === session.organization_id;
      if (!isOwner && !isSameOrg) {
        return NextResponse.json(
          { error: 'You do not have permission to modify applications for this job' },
          { status: 403 }
        );
      }
    }

    const oldStatus = application.status;

    // Update application status
    const updatedApplication = await prisma.application.update({
      where: { id: applicationId },
      data: { status: newStatus },
    });

    // Only add history when the status actually changes.
    if (oldStatus !== newStatus) {
      await prisma.candidateStatusHistory.create({
        data: {
          candidate_id: application.candidate_id,
          changed_by: session.id,
          old_status: oldStatus,
          new_status: newStatus,
          reason: statusReason,
        },
      });
    }

    // Create notification for candidate
    let notifTitle = 'Application Status Update';
    let notifMessage = `Your application status for position "${application.job.title}" has been updated to ${newStatus}.`;

    if (newStatus === 'SELECTED' || newStatus === 'HIRED') {
      notifTitle = 'Job Offer Received!';
      notifMessage = `Congratulations! You have been selected for the position of "${application.job.title}".`;
    } else if (newStatus === 'SHORTLISTED') {
      notifTitle = 'Application Shortlisted!';
      notifMessage = `Congratulations! Your application for "${application.job.title}" has been shortlisted by the recruiting team.`;
    } else if (newStatus === 'REJECTED') {
      notifTitle = 'Application Status Update';
      notifMessage = `Thank you for your interest in the "${application.job.title}" position. Your application is no longer under active consideration.`;
    }

    await prisma.notification.upsert({
      where: { user_id_title_message: { user_id: application.candidate_id, title: notifTitle, message: notifMessage } },
      update: { is_read: false, created_at: new Date() },
      create: { user_id: application.candidate_id, title: notifTitle, message: notifMessage },
    });

    // Log audit event
    await logAuditEvent({
      userId: session.id,
      action: `CANDIDATE_STATUS_UPDATED_${newStatus}`,
      entityType: 'APPLICATION',
      entityId: application.id,
    });

    return NextResponse.json({
      message: `Status updated from ${oldStatus} to ${newStatus}`,
      application: updatedApplication,
    });
  } catch (error: any) {
    console.error('Error updating candidate application status:', error);
    return NextResponse.json({ error: 'Failed to update candidate application status' }, { status: 500 });
  }
}
