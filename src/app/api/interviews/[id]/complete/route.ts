import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { computeFinalInterviewScore, isEvaluatedAnswer } from '@/lib/scoring/evaluator';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { candidateInterviewResultNotificationMessage, interviewReportNotificationMessage } from '@/lib/notifications/interview-report';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Only the candidate can complete their interview.' }, { status: 403 });
  }

  const interviewId = (await params).id;

  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: {
      candidate: true,
      job: true,
      score: true,
      proctoring_events: true,
      questions: {
        include: { answers: true },
      },
    },
  });

  if (!interview) {
    return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
  }
  if (interview.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You may only complete your own interview.' }, { status: 403 });
  }
  if (interview.status === 'COMPLETED' && interview.score) {
    const completedAt = interview.completed_at ?? new Date();
    if (interview.application_id) {
      await prisma.application.updateMany({
        where: { id: interview.application_id },
        data: { status: 'INTERVIEW_COMPLETED' },
      });
    } else if (interview.job_id) {
      await prisma.application.updateMany({
        where: { job_id: interview.job_id, candidate_id: interview.candidate_id },
        data: { status: 'INTERVIEW_COMPLETED' },
      });
    }
    await prisma.interviewInvitation.updateMany({
      where: { interview_id: interviewId, status: { in: ['SENT', 'CREATED', 'OPENED', 'STARTED'] } },
      data: { status: 'COMPLETED', completed_at: completedAt },
    });

    const candidateMessage = candidateInterviewResultNotificationMessage(
      interview.title,
      interview.score.overall_score,
      interviewId
    );
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: interview.candidate_id,
          title: 'Interview Completed',
          message: candidateMessage,
        },
      },
      update: {},
      create: {
        user_id: interview.candidate_id,
        title: 'Interview Completed',
        message: candidateMessage,
      },
    });

    if (interview.recruiter_id) {
      const recruiterMessage = interviewReportNotificationMessage(
        interview.candidate.name || 'Candidate',
        interview.title,
        interview.score.overall_score,
        interviewId
      );
      await prisma.notification.upsert({
        where: {
          user_id_title_message: {
            user_id: interview.recruiter_id,
            title: 'Candidate Interview Completed',
            message: recruiterMessage,
          },
        },
        update: {},
        create: {
          user_id: interview.recruiter_id,
          title: 'Candidate Interview Completed',
          message: recruiterMessage,
        },
      });
    }

    return NextResponse.json({ message: 'Interview was already completed.', score: interview.score });
  }
  if (interview.expires_at && interview.expires_at.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This interview invitation has expired.' }, { status: 410 });
  }

  // Flatten answers
  const answers = interview.questions.flatMap((q) => q.answers);
  const targetTotalQuestions = interview.question_count || 5;

  // Validate completion criteria: Must have answered required questions with valid evaluations
  const validAnswers = answers.filter(isEvaluatedAnswer);
  if (answers.length < targetTotalQuestions || validAnswers.length < targetTotalQuestions) {
    return NextResponse.json({
      error: `Interview cannot be completed yet. Requires all ${targetTotalQuestions} questions answered with successful AI evaluations.`,
      answeredCount: answers.length,
      evaluatedCount: validAnswers.length,
      targetTotalQuestions,
    }, { status: 400 });
  }

  const proctoringCount = interview.proctoring_events.length;
  const finalScore = computeFinalInterviewScore(validAnswers, proctoringCount, isTechnicalCodingRound(interview.title));

  // Update interview status
  const completedAt = new Date();
  await prisma.interview.update({
    where: { id: interviewId },
    data: {
      status: 'COMPLETED',
      completed_at: completedAt,
      overall_score: finalScore.overallScore,
    },
  });

  if (interview.application_id) {
    await prisma.application.updateMany({
      where: { id: interview.application_id },
      data: { status: 'INTERVIEW_COMPLETED' },
    });
  } else if (interview.job_id) {
    await prisma.application.updateMany({
      where: { job_id: interview.job_id, candidate_id: interview.candidate_id },
      data: { status: 'INTERVIEW_COMPLETED' },
    });
  }
  await prisma.interviewInvitation.updateMany({
    where: { interview_id: interviewId, status: { in: ['SENT', 'CREATED', 'OPENED', 'STARTED'] } },
    data: { status: 'COMPLETED', completed_at: completedAt },
  });

  // Store InterviewScore (preserving null for eye_contact_score when unavailable)
  const scoreRecord = await prisma.interviewScore.upsert({
    where: { interview_id: interviewId },
    update: {
      overall_score: finalScore.overallScore,
      technical_score: finalScore.technicalScore,
      communication_score: finalScore.communicationScore,
      problem_solving_score: finalScore.problemSolvingScore,
      confidence_score: finalScore.confidenceScore,
      eye_contact_score: null,
      summary_feedback: finalScore.summaryFeedback,
      strengths: finalScore.strengths.join(', '),
      improvement_areas: finalScore.improvementAreas.join(', '),
    },
    create: {
      interview_id: interviewId,
      overall_score: finalScore.overallScore,
      technical_score: finalScore.technicalScore,
      communication_score: finalScore.communicationScore,
      problem_solving_score: finalScore.problemSolvingScore,
      confidence_score: finalScore.confidenceScore,
      eye_contact_score: null,
      summary_feedback: finalScore.summaryFeedback,
      strengths: finalScore.strengths.join(', '),
      improvement_areas: finalScore.improvementAreas.join(', '),
    },
  });

  // Create notifications
  await prisma.notification.upsert({
    where: {
      user_id_title_message: {
        user_id: interview.candidate_id,
        title: 'Interview Completed',
        message: candidateInterviewResultNotificationMessage(interview.title, finalScore.overallScore, interviewId),
      },
    },
    update: { is_read: false, created_at: new Date() },
    create: {
      user_id: interview.candidate_id,
      title: 'Interview Completed',
      message: candidateInterviewResultNotificationMessage(interview.title, finalScore.overallScore, interviewId),
    },
  });

  if (interview.recruiter_id) {
    const message = interviewReportNotificationMessage(
      interview.candidate.name || 'Candidate',
      interview.title,
      finalScore.overallScore,
      interviewId
    );
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: interview.recruiter_id,
          title: 'Candidate Interview Completed',
          message,
        },
      },
      update: { is_read: false, created_at: new Date() },
      create: {
        user_id: interview.recruiter_id,
        title: 'Candidate Interview Completed',
        message,
      },
    });
  }

  return NextResponse.json({
    message: 'Interview completed and evaluated successfully',
    score: scoreRecord,
  });
}
