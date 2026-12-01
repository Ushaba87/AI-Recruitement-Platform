import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isEvaluatedAnswer, summarizeInterviewScores } from '@/lib/scoring/evaluator';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const interviewId = (await params).id;

  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: {
      candidate: {
        select: {
          id: true,
          name: true,
          email: true,
          candidate_profile: true,
        },
      },
      application: { select: { id: true, status: true, match_score: true } },
      job: true,
      score: true,
      proctoring_events: true,
      questions: {
        include: {
          answers: true,
        },
        orderBy: { order_index: 'asc' },
      },
    },
  });

  if (!interview) {
    return NextResponse.json({ error: 'Interview report not found' }, { status: 404 });
  }

  if (session.role !== 'ADMIN' && session.role !== 'RECRUITER' && session.id !== interview.candidate_id) {
    return NextResponse.json({ error: 'Unauthorized to view this interview report' }, { status: 403 });
  }

  if (session.role === 'RECRUITER') {
    const isOwner = interview.recruiter_id === session.id;
    const isSameOrg = session.organization_id && interview.job?.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json({ error: 'Forbidden: You do not have permission to view this interview report' }, { status: 403 });
    }
  }

  const allAnswers = interview.questions.flatMap((question) => question.answers);
  const isCodingAssessment = interview.title.toLowerCase().includes('technical coding interview')
    && interview.title.toLowerCase().includes('[round 2]');
  const scoreSummary = summarizeInterviewScores(allAnswers, isCodingAssessment);
  const { score: computedScore, ...scoreDetails } = scoreSummary;

  // Build question-by-question analysis from evaluated answers only. Older
  // keyword fallback scores are detected by isEvaluatedAnswer and hidden.
  const questionAnalysis = interview.questions.map((q) => {
    const answer = q.answers[0];
    const isEvaluated = isEvaluatedAnswer(answer);
    return {
      questionId: q.id,
      orderIndex: q.order_index,
      questionText: q.question_text,
      category: q.category,
      difficulty: q.difficulty,
      skill: q.skill || 'Not available',
      candidateAnswerText: answer?.answer_text ?? null,
      transcript: answer?.transcript ?? answer?.answer_text ?? null,
      score: isEvaluated ? answer?.overall_score ?? null : null,
      scoreTechnical: isEvaluated ? answer?.score_technical ?? null : null,
      scoreCommunication: isEvaluated ? answer?.score_communication ?? null : null,
      scoreProblemSolving: isEvaluated ? answer?.score_problem_solving ?? null : null,
      evaluationStatus: answer?.evaluation_status ?? null,
      videoRef: answer?.video_ref ?? null,
      audioRef: answer?.audio_ref ?? null,
      aiFeedback: answer?.feedback ?? null,
    };
  });

  return NextResponse.json({
    report: {
      interviewId: interview.id,
      title: interview.title,
      type: interview.type,
      status: interview.status,
      completedAt: interview.completed_at,
      candidate: interview.candidate,
      job: interview.job,
      resumeMatch: interview.application?.match_score ?? null,
      applicationStatus: interview.application?.status ?? null,
      score: computedScore ? {
        overall_score: computedScore.overallScore,
        technical_score: computedScore.technicalScore,
        communication_score: computedScore.communicationScore,
        problem_solving_score: computedScore.problemSolvingScore,
        confidence_score: computedScore.confidenceScore,
        eye_contact_score: computedScore.eyeContactScore,
        summary_feedback: computedScore.summaryFeedback,
        strengths: JSON.stringify(computedScore.strengths),
        improvement_areas: JSON.stringify(computedScore.improvementAreas),
      } : null,
      ...scoreDetails,
      proctoringEvents: interview.proctoring_events,
      questionAnalysis,
      aiSafetyDisclaimer:
        'The performance score reflects submitted interview answers or verified coding tests. Resume match is shown separately, and camera or browser alerts are review-only signals that do not change the score. Recruiters should review the evidence before making a hiring decision.',
    },
  });
}
