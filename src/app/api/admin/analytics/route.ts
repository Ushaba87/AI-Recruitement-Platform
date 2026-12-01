import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const [
    totalCandidates,
    activeCandidates,
    pendingCandidates,
    totalRecruiters,
    totalInterviews,
    completedInterviews,
    pendingApprovals,
    allCompletedInterviews,
    allInterviews,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CANDIDATE' } }),
    prisma.user.count({ where: { role: 'CANDIDATE', is_active: true } }),
    prisma.user.count({ where: { role: 'CANDIDATE', is_active: false } }),
    prisma.user.count({ where: { role: 'RECRUITER' } }),
    prisma.interview.count(),
    prisma.interview.count({ where: { status: 'COMPLETED' } }),
    prisma.user.findMany({
      where: { role: 'CANDIDATE', is_active: false },
      select: { id: true, name: true, email: true, created_at: true },
      take: 5,
    }),
    prisma.interview.findMany({
      where: { status: 'COMPLETED' },
      select: {
        title: true,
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
    }),
    prisma.interview.findMany({ select: { created_at: true }, orderBy: { created_at: 'asc' } }),
  ]);

  const reliableScores = allCompletedInterviews.flatMap((interview) => {
    const answers = interview.questions.flatMap((question) => question.answers);
    const score = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title)).score;
    return score ? [score.overallScore] : [];
  });
  const avgInterviewScore = reliableScores.length
    ? Math.round(reliableScores.reduce((sum, score) => sum + score, 0) / reliableScores.length * 10) / 10
    : null;

  // Only answers with a real semantic evaluation or verified coding result
  // contribute to the score distribution; old offline estimates are excluded.
  const range90to100 = reliableScores.filter((score) => score >= 90).length;
  const range80to89 = reliableScores.filter((score) => score >= 80 && score < 90).length;
  const range70to79 = reliableScores.filter((score) => score >= 70 && score < 80).length;
  const range60to69 = reliableScores.filter((score) => score >= 60 && score < 70).length;
  const rangeUnder60 = reliableScores.filter((score) => score < 60).length;

  // Real monthly interview trend dynamically calculated from DB
  const monthCounts: Record<string, number> = {};
  allInterviews.forEach((i) => {
    const month = new Date(i.created_at).toLocaleDateString('en-US', { month: 'short' });
    monthCounts[month] = (monthCounts[month] || 0) + 1;
  });

  const interviewsOverTime = Object.entries(monthCounts).map(([month, count]) => ({ month, count }));

  return NextResponse.json({
    stats: {
      totalCandidates,
      activeCandidates,
      pendingCandidates,
      totalRecruiters,
      totalInterviews,
      completedInterviews,
      avgInterviewScore,
    },
    pendingApprovals,
    chartData: {
      interviewsOverTime: interviewsOverTime.length > 0 ? interviewsOverTime : [{ month: 'Current', count: totalInterviews }],
      scoreDistribution: [
        { range: '90-100', candidates: range90to100 },
        { range: '80-89', candidates: range80to89 },
        { range: '70-79', candidates: range70to79 },
        { range: '60-69', candidates: range60to69 },
        { range: '<60', candidates: rangeUnder60 },
      ],
    },
  });
}
