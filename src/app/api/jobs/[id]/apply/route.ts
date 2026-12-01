import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import {
  calculateJobResumeMatchScore,
  getCandidateProfileReadiness,
  INCOMPLETE_CANDIDATE_PROFILE_MESSAGE,
} from '@/lib/resume/application-matching';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  if (session.role !== 'CANDIDATE') {
    return NextResponse.json(
      { error: 'Only candidate accounts can submit job applications.' },
      { status: 403 }
    );
  }

  const jobId = (await params).id;
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { skills: true, organization: true },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job requisition not found' }, { status: 404 });
  }

  if (job.status !== 'OPEN') {
    return NextResponse.json({ error: 'This job is no longer accepting applications.' }, { status: 409 });
  }

  const profile = await getCandidateProfileReadiness(session.id);
  if (!profile.complete || !profile.resume || !profile.parsedResume) {
    return NextResponse.json(
      { error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE, code: 'PROFILE_INCOMPLETE' },
      { status: 409 }
    );
  }

  // Check if candidate already applied
  const existingApp = await prisma.application.findUnique({
    where: {
      job_id_candidate_id: {
        job_id: jobId,
        candidate_id: session.id,
      },
    },
  });

  if (existingApp) {
    return NextResponse.json({
      message: 'You have already applied for this role.',
      application: existingApp,
      alreadyApplied: true,
    });
  }

  const matchScore = calculateJobResumeMatchScore(profile.resume, profile.parsedResume, job);

  // Create real application in database
  let application;
  try {
    application = await prisma.application.create({
      data: {
        job_id: jobId,
        candidate_id: session.id,
        status: 'APPLIED',
        match_score: matchScore,
      },
    });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const existing = await prisma.application.findUnique({
        where: { job_id_candidate_id: { job_id: jobId, candidate_id: session.id } },
      });
      return NextResponse.json({ message: 'You have already applied for this role.', application: existing, alreadyApplied: true });
    }
    throw error;
  }

  return NextResponse.json({
    success: true,
    message: `Successfully applied to ${job.title} at ${job.organization?.name || 'Company'}!`,
    application,
  });
  } catch (error) {
    console.error('Job application could not be saved:', error);
    return NextResponse.json(
      { error: 'The application could not be saved right now. Please try again.' },
      { status: 500 }
    );
  }
}
