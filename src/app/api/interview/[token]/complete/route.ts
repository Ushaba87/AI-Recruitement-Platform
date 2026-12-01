import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashToken } from '@/lib/auth/tokens';
import { computeFinalInterviewScore, isEvaluatedAnswer } from '@/lib/scoring/evaluator';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { logAuditEvent } from '@/lib/audit/audit-service';
import { candidateInterviewResultNotificationMessage, interviewReportNotificationMessage } from '@/lib/notifications/interview-report';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await params;
  if (!rawToken) {
    return NextResponse.json({ error: 'Token is required' }, { status: 400 });
  }

  const tokenHash = hashToken(rawToken);

  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: tokenHash },
    include: {
      interview: {
        include: {
          candidate: { select: { name: true } },
          job: true,
          score: true,
          proctoring_events: true,
          questions: { include: { answers: true } },
        },
      },
    },
  });

  if (!invitation) {
    return NextResponse.json({ error: 'Invalid or non-existent interview link token' }, { status: 404 });
  }

  const interview = invitation.interview;
  if (!interview) {
    return NextResponse.json({ error: 'Associated interview record not found' }, { status: 404 });
  }

  // Return only when the canonical score exists. If a prior completion was
  // interrupted after status update, the unique score can still be recovered.
  if (interview.status === 'COMPLETED' && interview.score) {
    const completedAt = invitation.completed_at ?? interview.completed_at ?? new Date();
    await prisma.interviewInvitation.update({
      where: { id: invitation.id },
      data: { status: 'COMPLETED', completed_at: completedAt },
    });
    await prisma.application.updateMany({
      where: { job_id: invitation.job_id, candidate_id: invitation.candidate_id },
      data: { status: 'INTERVIEW_COMPLETED' },
    });

    const candidateMessage = candidateInterviewResultNotificationMessage(
      interview.title,
      interview.score.overall_score,
      interview.id
    );
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: invitation.candidate_id,
          title: 'Interview Completed',
          message: candidateMessage,
        },
      },
      update: {},
      create: {
        user_id: invitation.candidate_id,
        title: 'Interview Completed',
        message: candidateMessage,
      },
    });

    if (interview.recruiter_id) {
      const recruiterMessage = interviewReportNotificationMessage(
        interview.candidate?.name || 'Candidate',
        interview.title,
        interview.score.overall_score,
        interview.id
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

    return NextResponse.json({
      message: 'Interview has already been completed',
      alreadyCompleted: true,
      interviewId: invitation.interview_id,
    });
  }

  // Check expiration
  if (new Date() > new Date(invitation.expires_at)) {
    return NextResponse.json({ error: 'This interview link has expired' }, { status: 410 });
  }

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

  // Update Invitation Status
  await prisma.interviewInvitation.update({
    where: { id: invitation.id },
    data: {
      status: 'COMPLETED',
      completed_at: new Date(),
    },
  });

  // Update Interview Status
  await prisma.interview.update({
    where: { id: interview.id },
    data: {
      status: 'COMPLETED',
      completed_at: new Date(),
      overall_score: finalScore.overallScore,
    },
  });

  // Update Application Status to INTERVIEW_COMPLETED
  await prisma.application.updateMany({
    where: { job_id: invitation.job_id, candidate_id: invitation.candidate_id },
    data: { status: 'INTERVIEW_COMPLETED' },
  });

  // Store Score (preserving null for eye_contact_score when unavailable)
  const scoreRecord = await prisma.interviewScore.upsert({
    where: { interview_id: interview.id },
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
      interview_id: interview.id,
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

  // Notify recruiter
  const candidateMessage = candidateInterviewResultNotificationMessage(
    interview.title,
    finalScore.overallScore,
    interview.id
  );
  await prisma.notification.upsert({
    where: {
      user_id_title_message: {
        user_id: invitation.candidate_id,
        title: 'Interview Completed',
        message: candidateMessage,
      },
    },
    update: { is_read: false, created_at: new Date() },
    create: { user_id: invitation.candidate_id, title: 'Interview Completed', message: candidateMessage },
  });

  if (interview.recruiter_id) {
    const message = interviewReportNotificationMessage(
      interview.candidate?.name || 'Candidate',
      interview.title,
      finalScore.overallScore,
      interview.id
    );
    await prisma.notification.upsert({
      where: { user_id_title_message: { user_id: interview.recruiter_id, title: 'Candidate Interview Completed', message } },
      update: { is_read: false, created_at: new Date() },
      create: { user_id: interview.recruiter_id, title: 'Candidate Interview Completed', message },
    });
  }

  await logAuditEvent({
    userId: invitation.candidate_id,
    action: 'CANDIDATE_COMPLETED_INTERVIEW',
    entityType: 'INTERVIEW',
    entityId: interview.id,
    metadata: { score: finalScore.overallScore },
  });

  return NextResponse.json({
    message: 'Interview completed successfully',
    score: scoreRecord,
  });
}
