import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { aiService } from '@/lib/ai/ai-service';
import { getQuestionCodingChallenge, isTechnicalCodingRound, parseCodingSubmission, publicCodingQuestionCriteria } from '@/lib/interview/coding-round';
import { consumeCodeRunAllowance, runCodingTestCases } from '@/lib/code-runner/judge0';
import { hashToken } from '@/lib/auth/tokens';
import { getInterviewMediaExtension, videoStorage } from '@/lib/storage/video-storage';
import { getNextDifficulty } from '@/lib/interview/adaptive-engine';
import { logAuditEvent } from '@/lib/audit/audit-service';
import { computeCodingAnswerScores, computeFinalInterviewScore, isEvaluatedAnswer } from '@/lib/scoring/evaluator';
import { candidateInterviewResultNotificationMessage, interviewReportNotificationMessage } from '@/lib/notifications/interview-report';
import { isProctoringEventType, recordProctoringEvent } from '@/lib/proctoring/events';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await params;
  const tokenHash = hashToken(rawToken);

  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: tokenHash },
    include: {
      candidate: true,
      job: { include: { skills: true, organization: true } },
      interview: {
        include: {
          questions: { orderBy: { order_index: 'asc' } },
        },
      },
    },
  });

  if (!invitation) {
    return NextResponse.json({ error: 'Invalid or non-existent interview link token' }, { status: 404 });
  }
  if (invitation.expires_at.getTime() < Date.now()) {
    await prisma.interviewInvitation.update({ where: { id: invitation.id }, data: { status: 'EXPIRED' } });
    return NextResponse.json({ error: 'This interview invitation has expired.' }, { status: 410 });
  }
  if (invitation.status !== 'STARTED' || ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(invitation.interview.status)) {
    return NextResponse.json({ error: 'Start an active interview invitation before submitting an answer.' }, { status: 409 });
  }

  const interviewMode = isTechnicalCodingRound(invitation.interview.title)
    ? 'HIRING_CODING' as const
    : invitation.interview.title.toLowerCase().includes('technical coding interview')
      ? 'CODING' as const
      : invitation.interview.type === 'PRACTICE' ? undefined : 'HIRING_SCREENING' as const;

  // Parse body / multipart
  const contentType = req.headers.get('content-type') || '';
  let questionId = '';
  let finalTranscript = '';
  let responseTimeSeconds = 30;
  let warningType = '';
  let videoBuffer: Buffer | undefined;
  let audioBuffer: Buffer | undefined;
  let videoExtension = 'webm';
  let audioExtension = 'webm';

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    questionId = (formData.get('questionId') as string) || '';
    finalTranscript = (formData.get('transcript') as string) || (formData.get('answerText') as string) || '';
    warningType = (formData.get('warningType') as string) || '';

    const videoFile = formData.get('video') as File | null;
    const audioFile = (formData.get('audio') || formData.get('file')) as File | null;

    if (videoFile) {
      const bytes = await videoFile.arrayBuffer();
      videoBuffer = Buffer.from(bytes);
      videoExtension = getInterviewMediaExtension(videoFile.name, videoFile.type, 'video');
    }
    if (audioFile) {
      const bytes = await audioFile.arrayBuffer();
      audioBuffer = Buffer.from(bytes);
      audioExtension = getInterviewMediaExtension(audioFile.name, audioFile.type, 'audio');
    }
  } else {
    const body = await req.json();
    questionId = body.questionId;
    finalTranscript = body.transcript || body.answerText || '';
    responseTimeSeconds = body.responseTimeSeconds || 30;
    warningType = body.warningType;
  }

  if (!questionId || !finalTranscript.trim()) {
    return NextResponse.json({ error: 'Question ID and your answer text are required.' }, { status: 400 });
  }

  const currentQuestion = await prisma.interviewQuestion.findUnique({
    where: { id: questionId },
  });

  if (!currentQuestion) {
    return NextResponse.json({ error: 'Question not found' }, { status: 404 });
  }

  // Security check: Question must belong to current interview
  if (currentQuestion.interview_id !== invitation.interview_id) {
    return NextResponse.json({ error: 'Forbidden. Question does not belong to this interview session.' }, { status: 403 });
  }

  // Check duplicate answer submission
  const existingAnswer = await prisma.answer.findUnique({
    where: {
      interview_question_id_candidate_id: {
        interview_question_id: questionId,
        candidate_id: invitation.candidate_id,
      },
    },
  });
  if (existingAnswer) {
    const nextQuestion = await prisma.interviewQuestion.findFirst({
      where: { interview_id: invitation.interview_id, order_index: { gt: currentQuestion.order_index } },
      orderBy: { order_index: 'asc' },
    });
    const isCompleted = currentQuestion.order_index >= (invitation.interview.question_count || 5);
    return NextResponse.json({
      message: 'This answer has already been recorded.',
      nextQuestion,
      isCompleted,
      resumeRequired: !isCompleted && !nextQuestion,
    });
  }

  const expectedQuestion = await prisma.interviewQuestion.findFirst({
    where: {
      interview_id: invitation.interview_id,
      answers: { none: { candidate_id: invitation.candidate_id } },
    },
    orderBy: { order_index: 'asc' },
    select: { id: true },
  });
  if (!expectedQuestion || expectedQuestion.id !== questionId) {
    return NextResponse.json({ error: 'Please answer the current interview question before proceeding.' }, { status: 409 });
  }

  if (warningType) {
    if (!isProctoringEventType(warningType)) {
      return NextResponse.json({ error: 'Unsupported proctoring event.' }, { status: 400 });
    }
    await recordProctoringEvent(invitation.interview_id, warningType);
  }

  let evaluatedTranscript = finalTranscript;
  let codingTestResults: Array<{ passed: boolean }> | null = null;
  if (isTechnicalCodingRound(invitation.interview.title)) {
    const challenge = getQuestionCodingChallenge(currentQuestion.evaluation_criteria);
    const submission = parseCodingSubmission(finalTranscript);
    if (!challenge) return NextResponse.json({ error: 'Assessment tests are unavailable for this question.' }, { status: 409 });
    if (!submission) return NextResponse.json({ error: 'Submit your solution from the coding workspace so it can be verified.' }, { status: 400 });
    if (!consumeCodeRunAllowance(`${invitation.candidate_id}:${invitation.interview_id}`)) {
      return NextResponse.json({ error: 'Too many code runs. Please wait a minute before submitting again.' }, { status: 429 });
    }
    try {
      const results = await runCodingTestCases({
        sourceCode: submission.sourceCode,
        languageId: submission.languageId,
        testCases: [...challenge.publicTestCases, ...challenge.hiddenTestCases],
      });
      codingTestResults = results;
      const passedCount = results.filter((result) => result.passed).length;
      evaluatedTranscript = `TECHNICAL CODING SUBMISSION\nLANGUAGE ID: ${submission.languageId}\nSERVER VERIFIED TESTS: ${passedCount}/${results.length} passed\nSOURCE CODE:\n${submission.sourceCode}`;
    } catch (error) {
      console.error('Could not verify technical coding submission:', error);
      return NextResponse.json({ error: 'The coding runner could not verify your solution. Please try again.' }, { status: 502 });
    }
  }

  // Save real video & audio recordings in protected storage (distinct uploads, no fallback overloading)
  const videoRef = videoBuffer
    ? await videoStorage.uploadVideo(invitation.candidate_id, invitation.interview_id, questionId, videoBuffer, 'video', videoExtension)
    : null;

  const audioRef = audioBuffer
    ? await videoStorage.uploadVideo(invitation.candidate_id, invitation.interview_id, questionId, audioBuffer, 'audio', audioExtension)
    : null;

  // Fetch Candidate Resume for AI Evaluation & Next Question context
  const resumeRecord = await prisma.resume.findFirst({
    where: { candidate_id: invitation.candidate_id },
    include: { skills: true },
    orderBy: { created_at: 'desc' },
  });

  let candidateResume: any = {};
  if (resumeRecord && resumeRecord.structured_json) {
    try {
      candidateResume =
        typeof resumeRecord.structured_json === 'string'
          ? JSON.parse(resumeRecord.structured_json)
          : resumeRecord.structured_json;
    } catch (e) {
      console.warn('Could not parse resume JSON:', e);
    }
  }
  if ((!Array.isArray(candidateResume.skills) || candidateResume.skills.length === 0) && resumeRecord?.skills) {
    candidateResume.skills = resumeRecord.skills.map((skill) => skill.skill_name);
  }
  candidateResume.name = candidateResume.name || invitation.candidate.name || 'Candidate';
  if (!candidateResume.rawText && resumeRecord?.extracted_text) {
    candidateResume.rawText = resumeRecord.extracted_text.slice(0, 12000);
  }

  let requiredSkills: string[] = [];
  if (invitation.job.skills && invitation.job.skills.length > 0) {
    requiredSkills = invitation.job.skills.map((s) => s.skill_name);
  } else if (invitation.job.required_skills) {
    requiredSkills = invitation.job.required_skills.split(',').map((s) => s.trim()).filter(Boolean);
  }

  // Real AI evaluation of the candidate's actual spoken transcript
  const evalResult = await aiService.analyzeAnswer({
    questionText: currentQuestion.question_text,
    transcriptText: evaluatedTranscript,
    category: currentQuestion.category,
    difficulty: currentQuestion.difficulty,
    targetSkill: currentQuestion.skill || 'Not available',
    expectedAnswer: currentQuestion.expected_answer || undefined,
    jobContext: {
      title: invitation.job.title,
      description: invitation.job.description,
      responsibilities: invitation.job.responsibilities || '',
      experienceReq: invitation.job.experience_req || '',
      requiredSkills,
    },
    candidateContext: {
      name: invitation.candidate.name,
      skills: candidateResume.skills || [],
      experience: candidateResume.experience || [],
      projects: candidateResume.projects || [],
    },
    ...(interviewMode === 'HIRING_SCREENING' ? { scoringMode: 'PERFORMANCE_ONLY' as const } : {}),
  });
  const codingScores = codingTestResults
    ? computeCodingAnswerScores(codingTestResults, {
        problemSolvingScore: evalResult.problemSolvingScore,
        relevanceScore: evalResult.relevanceScore,
        feedback: evalResult.feedback,
      })
    : null;
  const answerEvaluation = codingScores
    ? {
        ...evalResult,
        overallScore: codingScores.overallScore,
        technicalScore: codingScores.technicalScore,
        communicationScore: null,
        problemSolvingScore: codingScores.problemSolvingScore,
        relevanceScore: codingScores.relevanceScore,
        status: codingScores.evaluationStatus,
        feedback: codingScores.feedback,
      }
    : evalResult;

  // Save Answer record in database preserving null scores on evaluation failure
  try {
    await prisma.answer.create({
      data: {
      interview_question_id: questionId,
      candidate_id: invitation.candidate_id,
      answer_text: evaluatedTranscript,
      transcript: evaluatedTranscript,
      video_ref: videoRef,
      audio_ref: audioRef,
      score_technical: answerEvaluation.technicalScore,
      score_communication: answerEvaluation.communicationScore,
      score_problem_solving: answerEvaluation.problemSolvingScore,
      score_confidence: answerEvaluation.confidenceScore,
      relevance_score: answerEvaluation.relevanceScore,
      overall_score: answerEvaluation.overallScore,
      evaluation_status: answerEvaluation.status,
      feedback: answerEvaluation.feedback,
      response_time_seconds: responseTimeSeconds,
      },
    });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const nextQuestion = await prisma.interviewQuestion.findFirst({
      where: { interview_id: invitation.interview_id, order_index: { gt: currentQuestion.order_index } },
      orderBy: { order_index: 'asc' },
    });
    return NextResponse.json({
      message: 'This answer has already been recorded.',
      nextQuestion,
      isCompleted: currentQuestion.order_index >= (invitation.interview.question_count || 5),
      resumeRequired: currentQuestion.order_index < (invitation.interview.question_count || 5) && !nextQuestion,
    });
  }

  // Target Total Questions Configured (e.g. 5)
  const targetTotalQuestions = invitation.interview.question_count || 5;
  const currentQuestionIndex = currentQuestion.order_index;
  const nextQuestionIndex = currentQuestionIndex + 1;

  const isCompleted = currentQuestionIndex >= targetTotalQuestions;
  let nextQuestion = null;

  if (!isCompleted) {
    // Determine next difficulty level based on previous evaluation score (if available)
    const nextDifficulty = interviewMode === 'HIRING_SCREENING'
      ? 'EASY'
      : answerEvaluation.overallScore !== null
        ? getNextDifficulty((invitation.interview.current_difficulty as any) || 'MEDIUM', answerEvaluation.overallScore)
        : invitation.interview.current_difficulty || 'MEDIUM';

    // Fetch previous questions and answers for adaptive context
    const previousQuestionsInDb = await prisma.interviewQuestion.findMany({
      where: { interview_id: invitation.interview_id },
      orderBy: { order_index: 'asc' },
    });

    const previousAnswersInDb = await prisma.answer.findMany({
      where: { candidate_id: invitation.candidate_id, question: { interview_id: invitation.interview_id } },
    });

    // Generate next question on-the-fly
    const nextQGen = await aiService.generateNextAdaptiveQuestion({
      candidateResume,
      job: {
        title: invitation.job.title,
        description: invitation.job.description,
        responsibilities: invitation.job.responsibilities || '',
        experienceReq: invitation.job.experience_req || '',
        requiredSkills,
      },
      previousQuestions: previousQuestionsInDb.map((q) => ({
        question: q.question_text,
        category: q.category,
        skill: q.skill || undefined,
      })),
      previousAnswers: previousAnswersInDb.map((a) => ({
        transcript: a.transcript || a.answer_text,
        score: isEvaluatedAnswer(a) ? a.overall_score : null,
        feedback: a.feedback || undefined,
      })),
      currentDifficulty: nextDifficulty,
      nextQuestionIndex,
      lastEvaluation: answerEvaluation,
      interviewMode,
      companyName: invitation.job.organization?.name || undefined,
    });

    // Check if next question with order_index already exists in DB
    const existingNext = await prisma.interviewQuestion.findFirst({
      where: {
        interview_id: invitation.interview_id,
        order_index: nextQuestionIndex,
      },
    });

    nextQuestion = existingNext || await prisma.interviewQuestion.upsert({
      where: { interview_id_order_index: { interview_id: invitation.interview_id, order_index: nextQuestionIndex } },
      update: {},
      create: {
          interview_id: invitation.interview_id,
          order_index: nextQuestionIndex,
          question_text: nextQGen.question_text,
          category: nextQGen.category,
          difficulty: nextQGen.difficulty,
          skill: nextQGen.target_skill,
          expected_answer: nextQGen.expected_answer || `Demonstrates depth in ${nextQGen.target_skill}.`,
          evaluation_criteria: publicCodingQuestionCriteria(nextQGen),
        },
      });

    // Update current interview difficulty
    await prisma.interview.update({
      where: { id: invitation.interview_id },
      data: { current_difficulty: nextDifficulty },
    });
  } else {
    // Target question count reached -> Mark Interview & Invitation COMPLETED
    await prisma.interview.update({
      where: { id: invitation.interview_id },
      data: { status: 'COMPLETED', completed_at: new Date() },
    });

    await prisma.interviewInvitation.update({
      where: { id: invitation.id },
      data: { status: 'COMPLETED', completed_at: new Date() },
    });

    await prisma.application.updateMany({
      where: { job_id: invitation.job_id, candidate_id: invitation.candidate_id },
      data: { status: 'INTERVIEW_COMPLETED' },
    });

    const allAnswers = await prisma.answer.findMany({
      where: { question: { interview_id: invitation.interview_id } },
    });
    const proctoringCount = await prisma.proctoringEvent.count({
      where: { interview_id: invitation.interview_id },
    });
    const finalScore = computeFinalInterviewScore(allAnswers, proctoringCount, isTechnicalCodingRound(invitation.interview.title));
    await prisma.interview.update({
      where: { id: invitation.interview_id },
      data: { overall_score: finalScore.overallScore },
    });

    await prisma.interviewScore.upsert({
      where: { interview_id: invitation.interview_id },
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
        interview_id: invitation.interview_id,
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

    const completedAt = new Date();
    const candidateMessage = candidateInterviewResultNotificationMessage(
      invitation.interview.title,
      finalScore.overallScore,
      invitation.interview_id
    );
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: invitation.candidate_id,
          title: 'Interview Completed',
          message: candidateMessage,
        },
      },
      update: { is_read: false, created_at: completedAt },
      create: {
        user_id: invitation.candidate_id,
        title: 'Interview Completed',
        message: candidateMessage,
      },
    });
    if (invitation.interview.recruiter_id) {
      const recruiterMessage = interviewReportNotificationMessage(
        invitation.candidate.name || 'Candidate',
        invitation.interview.title,
        finalScore.overallScore,
        invitation.interview_id
      );
      await prisma.notification.upsert({
        where: {
          user_id_title_message: {
            user_id: invitation.interview.recruiter_id,
            title: 'Candidate Interview Completed',
            message: recruiterMessage,
          },
        },
        update: { is_read: false, created_at: completedAt },
        create: {
          user_id: invitation.interview.recruiter_id,
          title: 'Candidate Interview Completed',
          message: recruiterMessage,
        },
      });
    }
  }

  await logAuditEvent({
    userId: invitation.candidate_id,
    action: isCompleted ? 'CANDIDATE_COMPLETED_INTERVIEW' : 'CANDIDATE_SUBMITTED_ANSWER',
    entityType: 'INTERVIEW',
    entityId: invitation.interview_id,
    metadata: { score: answerEvaluation.overallScore, isCompleted },
  });

  return NextResponse.json({
    success: true,
    isCompleted,
    nextQuestion,
  });
}
