import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';
import { getCandidateProfileReadiness, INCOMPLETE_CANDIDATE_PROFILE_MESSAGE } from '@/lib/resume/application-matching';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const whereClause: any = {};
  if (session.role === 'CANDIDATE') {
    whereClause.candidate_id = session.id;
  } else if (session.role === 'RECRUITER') {
    whereClause.OR = [
      { recruiter_id: session.id },
      ...(session.organization_id ? [{ job: { organization_id: session.organization_id } }] : []),
    ];
  }

  // The candidate dashboard displays invitation details only. Return a small
  // summary instead of loading every answer and recomputing scorecards on each poll.
  if (req.nextUrl.searchParams.get('view') === 'dashboard') {
    if (session.role !== 'CANDIDATE') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const dashboardInterviews = await prisma.interview.findMany({
      where: { candidate_id: session.id },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        current_difficulty: true,
        question_count: true,
        duration_minutes: true,
        created_at: true,
        job: { select: { title: true } },
        recruiter: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({ interviews: dashboardInterviews });
  }

  const interviews = await prisma.interview.findMany({
    where: whereClause,
    include: {
      candidate: { select: { id: true, name: true, email: true } },
      recruiter: { select: { id: true, name: true } },
      job: { select: { id: true, title: true, organization_id: true } },
      application: { select: { id: true, status: true } },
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
      _count: { select: { questions: true } },
    },
    orderBy: { created_at: 'desc' },
  });

  return NextResponse.json({
    interviews: interviews.map((interview) => {
      const { questions, ...interviewDetails } = interview;
      const answers = questions.flatMap((question) => question.answers);
      const scoreSummary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
      const { score: computedScore, ...scoreDetails } = scoreSummary;
      const score = computedScore ? {
        ...(interview.score || {}),
        overall_score: computedScore.overallScore,
        technical_score: computedScore.technicalScore,
        communication_score: isTechnicalCodingRound(interview.title) ? null : computedScore.communicationScore,
        problem_solving_score: computedScore.problemSolvingScore,
        confidence_score: computedScore.confidenceScore,
        summary_feedback: computedScore.summaryFeedback,
        strengths: JSON.stringify(computedScore.strengths),
        improvement_areas: JSON.stringify(computedScore.improvementAreas),
      } : null;

      return {
        ...interviewDetails,
        score,
        overall_score: computedScore?.overallScore ?? null,
        ...scoreDetails,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { jobId, candidateId, type, title, totalQuestions, question_count, questionCount, durationMinutes, duration_minutes, difficulty = 'MEDIUM' } = body;
    const qCount = Number(question_count || questionCount || totalQuestions) || 5;
    const durMins = Number(duration_minutes || durationMinutes) || 30;

    let targetCandidateId = session.id;
    let isPractice = type === 'PRACTICE' || session.role === 'CANDIDATE';
    let job = null;
    let applicationId: string | null = null;

    if (session.role === 'RECRUITER' || session.role === 'ADMIN') {
      if (isPractice) {
        return NextResponse.json({ error: 'Recruiters create candidate interviews from an application. Candidates can create practice sessions in their own dashboard.' }, { status: 403 });
      }
      if (!isPractice) {
        if (!candidateId || !jobId) {
          return NextResponse.json(
            { error: 'candidateId and jobId are required to schedule a real candidate interview' },
            { status: 400 }
          );
        }

        job = await prisma.job.findUnique({ where: { id: jobId } });
        if (!job) {
          return NextResponse.json({ error: 'Job not found' }, { status: 404 });
        }

        // Authorization check: Recruiter can only create interviews for jobs in their own organization
        if (session.role !== 'ADMIN') {
          const isOwner = job.recruiter_id === session.id;
          const isSameOrg = session.organization_id && job.organization_id === session.organization_id;
          if (!isOwner && !isSameOrg) {
            return NextResponse.json(
              { error: 'Forbidden. You cannot create an interview for a job posting from another organization.' },
              { status: 403 }
            );
          }
        }

        targetCandidateId = candidateId;
        const candidate = await prisma.user.findUnique({ where: { id: candidateId }, select: { id: true, role: true } });
        if (!candidate || candidate.role !== 'CANDIDATE') {
          return NextResponse.json({ error: 'Select a candidate account for this interview.' }, { status: 400 });
        }
        const candidateProfile = await getCandidateProfileReadiness(candidateId);
        if (!candidateProfile.complete) {
          return NextResponse.json({ error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE, code: 'PROFILE_INCOMPLETE' }, { status: 409 });
        }
        const application = await prisma.application.findUnique({
          where: { job_id_candidate_id: { job_id: jobId, candidate_id: candidateId } },
          select: { id: true },
        });
        if (!application) {
          return NextResponse.json({ error: 'The candidate must apply for this job before an interview can be scheduled.' }, { status: 409 });
        }
        applicationId = application.id;
      }
    } else {
      // Candidates can ONLY create practice interviews for themselves
      isPractice = true;
      targetCandidateId = session.id;
    }

    // Create Interview session record in database without pre-generating questions.
    // Questions will be generated dynamically on-the-fly when candidate starts and answers each question.
    const interview = await prisma.interview.create({
      data: {
        application_id: applicationId,
        candidate_id: targetCandidateId,
        recruiter_id: session.role === 'RECRUITER' ? session.id : null,
        job_id: jobId || null,
        title: title || (job ? `AI Video Interview for ${job.title}` : 'AI Practice Interview'),
        type: isPractice ? 'PRACTICE' : 'REAL',
        status: 'SCHEDULED',
        current_difficulty: difficulty,
        question_count: qCount,
        duration_minutes: durMins,
        scheduled_at: new Date(),
      },
    });

    return NextResponse.json(
      { message: 'Interview session created successfully', interviewId: interview.id, interview },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Error creating interview session:', err);
    return NextResponse.json(
      { error: 'Failed to create interview session: ' + err.message },
      { status: 500 }
    );
  }
}
