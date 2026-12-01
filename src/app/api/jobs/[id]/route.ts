import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  if (req.nextUrl.searchParams.get('view') === 'applicants') {
    if (session.role !== 'RECRUITER' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const access = await prisma.job.findUnique({
      where: { id },
      select: { id: true, recruiter_id: true, organization_id: true },
    });
    if (!access) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }
    if (session.role === 'RECRUITER') {
      const isOwner = access.recruiter_id === session.id;
      const isSameOrg = session.organization_id && access.organization_id === session.organization_id;
      if (!isOwner && !isSameOrg) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const job = await prisma.job.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        department: true,
        location: true,
        salary_range: true,
        required_skills: true,
        recruiter_id: true,
        organization_id: true,
        applications: {
          orderBy: { created_at: 'desc' },
          select: {
            id: true,
            status: true,
            match_score: true,
            candidate: { select: { id: true, name: true, email: true } },
            interviews: {
              orderBy: { created_at: 'desc' },
              take: 1,
              select: {
                id: true,
                title: true,
                status: true,
                score: true,
                questions: {
                  select: {
                    answers: {
                      select: {
                        evaluation_status: true,
                        overall_score: true,
                        score_technical: true,
                        score_communication: true,
                        score_problem_solving: true,
                        score_confidence: true,
                        relevance_score: true,
                        feedback: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

    const { recruiter_id, organization_id, ...jobDetails } = job;
    const applications = job.applications.map((application) => ({
      ...application,
      interviews: application.interviews.map((interview) => {
        const { questions, ...interviewDetails } = interview;
        const answers = questions.flatMap((question) => question.answers);
        const { score } = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
        return {
          ...interviewDetails,
          score: score ? { ...(interview.score || {}), overall_score: score.overallScore } : null,
        };
      }),
    }));

    return NextResponse.json({ job: { ...jobDetails, applications } });
  }

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      recruiter: { select: { name: true, email: true } },
      organization: { select: { name: true } },
      skills: true,
      applications: {
        include: {
          candidate: {
            select: {
              id: true,
              name: true,
              email: true,
              candidate_profile: true,
            },
          },
          interviews: {
            include: { score: true, questions: { include: { answers: true } } },
          },
        },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  // Security Check 1: Candidate role can view basic job details for application, but MUST NOT receive applicant lists or candidate profiles
  if (session.role === 'CANDIDATE') {
    const { applications, ...publicJob } = job;
    return NextResponse.json({ job: publicJob });
  }

  // Security Check 2: Recruiter can ONLY view their own organization's full job details and applications
  if (session.role === 'RECRUITER') {
    const isOwner = job.recruiter_id === session.id;
    const isSameOrg = session.organization_id && job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to access another organization job listing.' },
        { status: 403 }
      );
    }
  }

  const jobWithReliableScores = {
    ...job,
    applications: job.applications.map((application) => ({
      ...application,
      interviews: application.interviews.map((interview) => {
        const { questions, ...interviewDetails } = interview;
        const answers = questions.flatMap((question) => question.answers);
        const summary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
        const { score, ...scoreDetails } = summary;
        return {
          ...interviewDetails,
          score: score ? {
            ...(interview.score || {}),
            overall_score: score.overallScore,
            technical_score: score.technicalScore,
            communication_score: isTechnicalCodingRound(interview.title) ? null : score.communicationScore,
            problem_solving_score: score.problemSolvingScore,
          } : null,
          overall_score: score?.overallScore ?? null,
          ...scoreDetails,
        };
      }),
    })),
  };

  return NextResponse.json({ job: jobWithReliableScores });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const job = await prisma.job.findUnique({ where: { id: (await params).id } });
  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  // Authorization Check: Recruiter can ONLY update jobs in their own organization
  if (session.role !== 'ADMIN') {
    const isOwner = job.recruiter_id === session.id;
    const isSameOrg = session.organization_id && job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You cannot modify a job posting from another organization.' },
        { status: 403 }
      );
    }
  }

  const body = await req.json();
  const updated = await prisma.job.update({
    where: { id: (await params).id },
    data: body,
  });

  return NextResponse.json({ message: 'Job updated successfully', job: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const job = await prisma.job.findUnique({ where: { id: (await params).id } });
  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  // Authorization Check: Recruiter can ONLY delete jobs in their own organization
  if (session.role !== 'ADMIN') {
    const isOwner = job.recruiter_id === session.id;
    const isSameOrg = session.organization_id && job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'Forbidden. You cannot delete a job posting from another organization.' },
        { status: 403 }
      );
    }
  }

  await prisma.job.delete({ where: { id: (await params).id } });
  return NextResponse.json({ message: 'Job deleted successfully' });
}
