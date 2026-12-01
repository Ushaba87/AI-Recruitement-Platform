import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const jobScope: any = session.role === 'RECRUITER'
    ? {
        OR: [
          { recruiter_id: session.id },
          ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
        ],
      }
    : {};
  const interviewScope: any = session.role === 'RECRUITER'
    ? {
        OR: [
          { recruiter_id: session.id },
          ...(session.organization_id ? [{ job: { organization_id: session.organization_id } }] : []),
        ],
      }
    : {};
  const candidateScope: any = session.role === 'RECRUITER'
    ? { applications: { some: { job: jobScope } } }
    : {};

  const [openJobs, completedInterviews, candidates] = await Promise.all([
    prisma.job.count({ where: { status: 'OPEN', ...jobScope } }),
    prisma.interview.count({ where: { status: 'COMPLETED', ...interviewScope } }),
    prisma.user.findMany({
      where: { role: 'CANDIDATE', ...candidateScope },
      select: {
        id: true,
        name: true,
        email: true,
        applications: {
          where: session.role === 'RECRUITER' ? { job: jobScope } : undefined,
          orderBy: { created_at: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            match_score: true,
            job: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    }),
  ]);

  const pipelineCounts: Record<string, number> = {
    APPLIED: 0,
    INTERVIEW_INVITED: 0,
    INTERVIEW_COMPLETED: 0,
    SHORTLISTED: 0,
    REJECTED: 0,
  };
  for (const candidate of candidates) {
    const status = candidate.applications[0]?.status || 'APPLIED';
    if (status === 'SHORTLISTED' || status === 'SELECTED') {
      pipelineCounts.SHORTLISTED += 1;
    } else if (Object.prototype.hasOwnProperty.call(pipelineCounts, status)) {
      pipelineCounts[status] += 1;
    }
  }

  const recentCandidates = candidates.slice(0, 5);
  const recentCandidateRows = await Promise.all(recentCandidates.map(async (candidate) => {
    const interview = await prisma.interview.findFirst({
      where: { candidate_id: candidate.id, ...interviewScope },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        application_id: true,
        title: true,
        type: true,
        status: true,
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
                video_ref: true,
                audio_ref: true,
              },
            },
          },
        },
      },
    });

    if (!interview) {
      return { ...candidate, applicationStatus: candidate.applications[0]?.status || 'APPLIED', interviews: [] };
    }

    const answers = interview.questions.flatMap((question) => question.answers);
    const hasVideoRecording = answers.some((answer) => Boolean(answer.video_ref));
    const hasAudioRecording = answers.some((answer) => Boolean(answer.audio_ref));
    const { score, ...scoreDetails } = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
    const { questions, ...interviewDetails } = interview;
    return {
      ...candidate,
      applicationStatus: candidate.applications[0]?.status || 'APPLIED',
      interviews: [{
        ...interviewDetails,
        hasVideoRecording,
        hasAudioRecording,
        score: score ? { overall_score: score.overallScore } : null,
        overall_score: score?.overallScore ?? null,
        ...scoreDetails,
      }],
    };
  }));

  return NextResponse.json({
    stats: {
      openJobs,
      totalCandidates: candidates.length,
      completedInterviews,
    },
    pipelineData: [
      { stage: 'Applied', candidates: pipelineCounts.APPLIED },
      { stage: 'Interview Invited', candidates: pipelineCounts.INTERVIEW_INVITED },
      { stage: 'Interview Completed', candidates: pipelineCounts.INTERVIEW_COMPLETED },
      { stage: 'Shortlisted', candidates: pipelineCounts.SHORTLISTED },
      { stage: 'Rejected', candidates: pipelineCounts.REJECTED },
    ],
    candidates: recentCandidateRows,
  });
}
