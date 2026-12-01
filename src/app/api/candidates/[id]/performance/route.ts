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

  const candidateId = (await params).id;

  // Security Check 1: Candidate can ONLY view their own performance metrics
  if (session.role === 'CANDIDATE' && session.id !== candidateId) {
    return NextResponse.json(
      { error: 'Forbidden. Candidates may only access their own performance data.' },
      { status: 403 }
    );
  }

  // Security Check 2: Recruiter can ONLY view candidate performance if candidate applied to recruiter's job/organization
  if (session.role === 'RECRUITER') {
    const isAssociatedWithRecruiter = await prisma.application.findFirst({
      where: {
        candidate_id: candidateId,
        job: {
          OR: [
            { recruiter_id: session.id },
            ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
          ],
        },
      },
    });

    if (!isAssociatedWithRecruiter) {
      return NextResponse.json(
        { error: 'Forbidden. You do not have permission to view this candidate performance data.' },
        { status: 403 }
      );
    }
  }

  const interviews = await prisma.interview.findMany({
    where: { candidate_id: candidateId, status: 'COMPLETED' },
    include: {
      score: true,
      job: { select: { title: true } },
      questions: { include: { answers: true } },
    },
    orderBy: { completed_at: 'asc' },
  });

  const performance = await prisma.performanceMetric.findFirst({
    where: { candidate_id: candidateId },
  });

  const timeline = interviews.map((item, idx) => {
    const answers = item.questions.flatMap((question) => question.answers);
    const computedScore = summarizeInterviewScores(answers, isTechnicalCodingRound(item.title)).score;
    return {
      session: `Session ${idx + 1}`,
      jobTitle: item.job?.title || item.title,
      date: item.completed_at ? new Date(item.completed_at).toLocaleDateString() : 'Recent',
      overallScore: computedScore?.overallScore ?? null,
      technicalScore: computedScore?.technicalScore ?? null,
      communicationScore: isTechnicalCodingRound(item.title) ? null : computedScore?.communicationScore ?? null,
      problemSolvingScore: computedScore?.problemSolvingScore ?? null,
      eyeContactScore: computedScore?.eyeContactScore ?? null,
    };
  });

  const validScores = timeline.filter((t) => t.overallScore != null);
  const avgOverall =
    validScores.length > 0
      ? Math.round(validScores.reduce((acc, t) => acc + (t.overallScore || 0), 0) / validScores.length)
      : null;

  return NextResponse.json({
    performance: performance || {
      avg_overall_score: avgOverall,
      avg_technical: null,
      avg_communication: null,
      avg_problem_solving: null,
      avg_eye_contact: null,
      total_interviews: interviews.length,
    },
    timeline,
  });
}
