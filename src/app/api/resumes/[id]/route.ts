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

  const { id } = await params;

  // Search by resume ID or candidate ID
  const resume = await prisma.resume.findFirst({
    where: {
      OR: [{ id }, { candidate_id: id }],
    },
    include: { skills: true },
    orderBy: { created_at: 'desc' },
  });

  if (!resume) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
  }

  // Security Check 1: Candidate can ONLY access their own resume
  if (session.role === 'CANDIDATE' && resume.candidate_id !== session.id) {
    return NextResponse.json(
      { error: 'Forbidden. Candidates may only view their own resume.' },
      { status: 403 }
    );
  }

  // Security Check 2: Recruiter can ONLY access a candidate's resume if candidate applied to recruiter's job/org
  if (session.role === 'RECRUITER') {
    const isAuthorized = await prisma.application.findFirst({
      where: {
        candidate_id: resume.candidate_id,
        job: {
          OR: [
            { recruiter_id: session.id },
            ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
          ],
        },
      },
    });

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to view this candidate resume.' },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ resume });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  const targetResume = await prisma.resume.findFirst({
    where: {
      OR: [{ id }, { candidate_id: id }],
    },
  });

  if (!targetResume) {
    return NextResponse.json({ error: 'Resume record not found' }, { status: 404 });
  }

  // Security Check: Candidate can ONLY update their own resume. Recruiters cannot edit candidate resumes.
  if (session.role === 'CANDIDATE' && targetResume.candidate_id !== session.id) {
    return NextResponse.json(
      { error: 'Forbidden. You cannot modify another candidate resume.' },
      { status: 403 }
    );
  }

  if (session.role === 'RECRUITER') {
    return NextResponse.json(
      { error: 'Forbidden. Recruiters are not authorized to edit candidate resumes.' },
      { status: 403 }
    );
  }

  const body = await req.json();
  const { structured_json, rawText } = body;

  const updatedJsonString =
    typeof structured_json === 'string'
      ? structured_json
      : JSON.stringify(structured_json);

  const updated = await prisma.resume.update({
    where: { id: targetResume.id },
    data: {
      structured_json: updatedJsonString,
      ...(rawText ? { extracted_text: rawText } : {}),
    },
    include: { skills: true },
  });

  return NextResponse.json({
    message: 'Resume structured JSON updated successfully',
    resume: updated,
  });
}
