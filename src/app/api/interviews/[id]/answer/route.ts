import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { aiService } from '@/lib/ai/ai-service';
import { getQuestionCodingChallenge, isTechnicalCodingRound, parseCodingSubmission, publicCodingQuestionCriteria } from '@/lib/interview/coding-round';
import { consumeCodeRunAllowance, runCodingTestCases } from '@/lib/code-runner/judge0';
import { getNextDifficulty } from '@/lib/interview/adaptive-engine';
import { getInterviewMediaExtension, videoStorage } from '@/lib/storage/video-storage';
import { computeCodingAnswerScores, computeFinalInterviewScore } from '@/lib/scoring/evaluator';
import { candidateInterviewResultNotificationMessage, interviewReportNotificationMessage } from '@/lib/notifications/interview-report';
import { isProctoringEventType, recordProctoringEvent } from '@/lib/proctoring/events';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Only the invited candidate can submit interview answers.' }, { status: 403 });
  }

  const interviewId = (await params).id;
  const contentType = req.headers.get('content-type') || '';

  let questionId = '';
  let answerText = '';
  let responseTimeSeconds = 30;
  let warningType = '';
  let videoBuffer: Buffer | undefined;
  let audioBuffer: Buffer | undefined;
  let videoExtension = 'webm';
  let audioExtension = 'webm';

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    questionId = (formData.get('questionId') as string) || '';
    answerText = (formData.get('transcript') as string) || (formData.get('answerText') as string) || '';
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
    answerText = body.transcript || body.answerText || '';
    responseTimeSeconds = body.responseTimeSeconds || 30;
    warningType = body.warningType;
  }

  if (!questionId || !answerText.trim()) {
    return NextResponse.json({ error: 'Question ID and answer text are required' }, { status: 400 });
  }

  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: {
      candidate: { select: { name: true } },
      job: { include: { skills: true, organization: true } },
    },
  });

  if (!interview) {
    return NextResponse.json({ error: 'Interview session not found' }, { status: 404 });
  }

  if (interview.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You may only answer your own interview.' }, { status: 403 });
  }
  if (['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(interview.status)) {
    return NextResponse.json({ error: 'This interview is no longer accepting answers.' }, { status: 409 });
  }
  if (!['STARTED', 'IN_PROGRESS'].includes(interview.status)) {
    return NextResponse.json({ error: 'Start the interview before submitting an answer.' }, { status: 409 });
  }
  if (interview.expires_at && interview.expires_at.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This interview invitation has expired.' }, { status: 410 });
  }

  const interviewMode = isTechnicalCodingRound(interview.title)
    ? 'HIRING_CODING' as const
    : interview.title.toLowerCase().includes('technical coding interview')
      ? 'CODING' as const
      : interview.type === 'PRACTICE' ? undefined : 'HIRING_SCREENING' as const;

  // Fetch question details
  const question = await prisma.interviewQuestion.findUnique({
    where: { id: questionId },
  });

  if (!question) {
    return NextResponse.json({ error: 'Question not found' }, { status: 404 });
  }

  // Security check: Question must belong to current interview session
  if (question.interview_id !== interviewId) {
    return NextResponse.json({ error: 'Forbidden. Question does not belong to this interview session.' }, { status: 403 });
  }

  // Check duplicate answer submission - if already submitted, retrieve next question so interview flow never freezes
  const existingAnswer = await prisma.answer.findUnique({
    where: {
      interview_question_id_candidate_id: {
        interview_question_id: questionId,
        candidate_id: session.id,
      },
    },
  });
  if (existingAnswer) {
    const nextQ = await prisma.interviewQuestion.findFirst({
      where: {
        interview_id: interviewId,
        order_index: { gt: question.order_index },
      },
      orderBy: { order_index: 'asc' },
    });
    const isCompleted = question.order_index >= (interview.question_count || 5);
    return NextResponse.json({
      message: 'This answer has already been recorded.',
      nextQuestion: nextQ,
      isCompleted,
      resumeRequired: !isCompleted && !nextQ,
    });
  }

  const expectedQuestion = await prisma.interviewQuestion.findFirst({
    where: {
      interview_id: interviewId,
      answers: { none: { candidate_id: session.id } },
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
    await recordProctoringEvent(interviewId, warningType);
  }

  let evaluatedAnswerText = answerText;
  let codingTestResults: Array<{ passed: boolean }> | null = null;
  if (isTechnicalCodingRound(interview.title)) {
    const challenge = getQuestionCodingChallenge(question.evaluation_criteria);
    const submission = parseCodingSubmission(answerText);
    if (!challenge) return NextResponse.json({ error: 'Assessment tests are unavailable for this question.' }, { status: 409 });
    if (!submission) return NextResponse.json({ error: 'Submit your solution from the coding workspace so it can be verified.' }, { status: 400 });
    if (!consumeCodeRunAllowance(`${session.id}:${interviewId}`)) {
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
      evaluatedAnswerText = `TECHNICAL CODING SUBMISSION\nLANGUAGE ID: ${submission.languageId}\nSERVER VERIFIED TESTS: ${passedCount}/${results.length} passed\nSOURCE CODE:\n${submission.sourceCode}`;
    } catch (error) {
      console.error('Could not verify technical coding submission:', error);
      return NextResponse.json({ error: 'The coding runner could not verify your solution. Please try again.' }, { status: 502 });
    }
  }

  // Save real video & audio recordings in protected storage (distinct uploads, no fallback overloading)
  const videoRef = videoBuffer
    ? await videoStorage.uploadVideo(session.id, interviewId, questionId, videoBuffer, 'video', videoExtension)
    : null;

  const audioRef = audioBuffer
    ? await videoStorage.uploadVideo(session.id, interviewId, questionId, audioBuffer, 'audio', audioExtension)
    : null;

  // Fetch Candidate Resume for AI Evaluation & Next Question context
  const resumeRecord = await prisma.resume.findFirst({
    where: { candidate_id: interview.candidate_id },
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
    candidateResume.skills = resumeRecord.skills.map((s) => s.skill_name);
  }
  candidateResume.name = candidateResume.name || interview.candidate?.name || 'Candidate';
  if (!candidateResume.rawText && resumeRecord?.extracted_text) {
    candidateResume.rawText = resumeRecord.extracted_text.slice(0, 12000);
  }

  let requiredSkills: string[] = [];
  if (interview.job?.skills && interview.job.skills.length > 0) {
    requiredSkills = interview.job.skills.map((s) => s.skill_name);
  } else if (interview.job?.required_skills) {
    requiredSkills = interview.job.required_skills.split(',').map((s) => s.trim()).filter(Boolean);
  }

  // Real AI evaluation of the candidate's actual spoken transcript
  const evalResult = await aiService.analyzeAnswer({
    questionText: question.question_text,
    transcriptText: evaluatedAnswerText,
    category: question.category,
    difficulty: question.difficulty,
    targetSkill: question.skill || 'Not available',
    expectedAnswer: question.expected_answer || undefined,
    jobContext: {
      title: interview.job?.title || interview.title,
      description: interview.job?.description || '',
      responsibilities: interview.job?.responsibilities || '',
      experienceReq: interview.job?.experience_req || '',
      requiredSkills,
    },
    candidateContext: {
      name: candidateResume.name,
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

  // Store Answer preserving null scores on evaluation failure
  try {
    await prisma.answer.create({
      data: {
      interview_question_id: questionId,
      candidate_id: session.id,
      answer_text: evaluatedAnswerText,
      transcript: evaluatedAnswerText,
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
      where: { interview_id: interviewId, order_index: { gt: question.order_index } },
      orderBy: { order_index: 'asc' },
    });
    const isCompleted = question.order_index >= (interview.question_count || 5);
    return NextResponse.json({ message: 'This answer has already been recorded.', nextQuestion, isCompleted, resumeRequired: !isCompleted && !nextQuestion });
  }

  const targetTotalQuestions = interview.question_count || 5;
  const currentQuestionIndex = question.order_index;
  const nextQuestionIndex = currentQuestionIndex + 1;

  const isCompleted = currentQuestionIndex >= targetTotalQuestions;
  let nextQuestion = null;
  let nextDifficulty = (interview.current_difficulty as any) || 'MEDIUM';

  if (!isCompleted) {
    // Calculate next adaptive difficulty
    nextDifficulty = interviewMode === 'HIRING_SCREENING'
      ? 'EASY'
      : getNextDifficulty(
          (interview.current_difficulty as any) || 'MEDIUM',
          answerEvaluation.overallScore ?? 0
        );

    const previousQuestionsInDb = await prisma.interviewQuestion.findMany({
      where: { interview_id: interviewId },
      orderBy: { order_index: 'asc' },
    });

    const previousAnswersInDb = await prisma.answer.findMany({
      where: { candidate_id: interview.candidate_id, question: { interview_id: interviewId } },
    });

    // Generate Question N+1 on-the-fly dynamically
    const nextQGen = await aiService.generateNextAdaptiveQuestion({
      candidateResume,
      job: {
        title: interview.job?.title || interview.title,
        description: interview.job?.description || '',
        responsibilities: interview.job?.responsibilities || '',
        experienceReq: interview.job?.experience_req || '',
        requiredSkills,
      },
      previousQuestions: previousQuestionsInDb.map((q) => ({
        question: q.question_text,
        category: q.category,
        skill: q.skill || undefined,
      })),
      previousAnswers: previousAnswersInDb.map((a) => ({
        transcript: a.transcript || a.answer_text,
        score: a.overall_score,
        feedback: a.feedback || undefined,
      })),
      currentDifficulty: nextDifficulty,
      nextQuestionIndex,
      lastEvaluation: answerEvaluation,
      interviewMode,
      companyName: interview.job?.organization?.name || undefined,
    });

    const existingNext = await prisma.interviewQuestion.findFirst({
      where: {
        interview_id: interviewId,
        order_index: nextQuestionIndex,
      },
    });

    nextQuestion = existingNext || await prisma.interviewQuestion.upsert({
      where: { interview_id_order_index: { interview_id: interviewId, order_index: nextQuestionIndex } },
      update: {},
      create: {
          interview_id: interviewId,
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
      where: { id: interviewId },
      data: { current_difficulty: nextDifficulty },
    });
  } else {
    // Mark interview completed
    const completedAt = new Date();
    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'COMPLETED', completed_at: completedAt },
    });

    const allAnswers = await prisma.answer.findMany({
      where: { question: { interview_id: interviewId } },
    });
    const proctoringCount = await prisma.proctoringEvent.count({ where: { interview_id: interviewId } });
    const finalScore = computeFinalInterviewScore(allAnswers, proctoringCount, isTechnicalCodingRound(interview.title));
    await prisma.interview.update({
      where: { id: interviewId },
      data: { overall_score: finalScore.overallScore },
    });

    await prisma.interviewScore.upsert({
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

    const completedMessage = candidateInterviewResultNotificationMessage(interview.title, finalScore.overallScore, interviewId);
    await prisma.notification.upsert({
      where: {
        user_id_title_message: {
          user_id: interview.candidate_id,
          title: 'Interview Completed',
          message: completedMessage,
        },
      },
      update: { is_read: false, created_at: completedAt },
      create: {
        user_id: interview.candidate_id,
        title: 'Interview Completed',
        message: completedMessage,
      },
    });
    if (interview.recruiter_id) {
      const recruiterMessage = interviewReportNotificationMessage(
        interview.candidate?.name || 'Candidate',
        interview.title,
        finalScore.overallScore,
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
        update: { is_read: false, created_at: completedAt },
        create: {
          user_id: interview.recruiter_id,
          title: 'Candidate Interview Completed',
          message: recruiterMessage,
        },
      });
    }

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
  }

  return NextResponse.json({
    message: 'Answer processed successfully',
    evalResult: answerEvaluation,
    evaluation: answerEvaluation,
    nextDifficulty,
    nextQuestion,
    isCompleted,
  });
}
