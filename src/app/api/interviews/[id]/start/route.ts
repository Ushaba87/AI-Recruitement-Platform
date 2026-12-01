import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { aiService } from '@/lib/ai/ai-service';
import { isTechnicalCodingRound, publicCodingQuestionCriteria } from '@/lib/interview/coding-round';
import { getCandidateProfileReadiness, INCOMPLETE_CANDIDATE_PROFILE_MESSAGE } from '@/lib/resume/application-matching';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Only the invited candidate can start an interview.' }, { status: 403 });
  }

  const interviewId = (await params).id;
  const interview = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: {
      candidate: { select: { name: true } },
      job: { include: { skills: true, organization: true } },
      questions: {
        include: { answers: true },
        orderBy: { order_index: 'asc' },
      },
    },
  });

  if (!interview) {
    return NextResponse.json({ error: 'Interview session not found' }, { status: 404 });
  }
  if (interview.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You may only start your own interview.' }, { status: 403 });
  }
  if (['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(interview.status)) {
    return NextResponse.json({ error: 'This interview is no longer available.' }, { status: 409 });
  }
  if (interview.expires_at && interview.expires_at.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This interview invitation has expired. Ask the recruiter to send a new invitation.' }, { status: 410 });
  }

  // Keep self-service practice interviews available; require a completed profile
  // before candidates can enter any real hiring interview.
  if (interview.type !== 'PRACTICE') {
    const profile = await getCandidateProfileReadiness(session.id);
    if (!profile.complete) {
      return NextResponse.json({ error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE, code: 'PROFILE_INCOMPLETE' }, { status: 409 });
    }
  }

  await prisma.interview.update({
    where: { id: interviewId },
    data: {
      status: 'IN_PROGRESS',
      started_at: interview.started_at || new Date(),
    },
  });

  const resumeRecord = await prisma.resume.findFirst({
    where: { candidate_id: interview.candidate_id },
    include: { skills: true },
    orderBy: { created_at: 'desc' },
  });
  let candidateResume: any = {};
  if (resumeRecord?.structured_json) {
    try {
      candidateResume = typeof resumeRecord.structured_json === 'string'
        ? JSON.parse(resumeRecord.structured_json)
        : resumeRecord.structured_json;
    } catch (error) {
      console.warn('Could not parse candidate resume for interview:', error);
    }
  }
  if ((!Array.isArray(candidateResume.skills) || candidateResume.skills.length === 0) && resumeRecord?.skills) {
    candidateResume.skills = resumeRecord.skills.map((skill) => skill.skill_name);
  }
  candidateResume.name = candidateResume.name || interview.candidate?.name || 'Candidate';
  if (!candidateResume.rawText && resumeRecord?.extracted_text) {
    candidateResume.rawText = resumeRecord.extracted_text.slice(0, 12000);
  }

  const requiredSkills = interview.job?.skills?.length
    ? interview.job.skills.map((skill) => skill.skill_name)
    : (interview.job?.required_skills || '').split(',').map((skill) => skill.trim()).filter(Boolean);
  const targetQuestionCount = interview.question_count || 5;
  const questionsByOrder = new Map(interview.questions.map((question) => [question.order_index, question]));
  const interviewMode = isTechnicalCodingRound(interview.title)
    ? 'HIRING_CODING'
    : interview.title.toLowerCase().includes('technical coding interview')
      ? 'CODING'
      : interview.type === 'PRACTICE' ? undefined : 'HIRING_SCREENING';

  let currentQuestion = null;
  for (let orderIndex = 1; orderIndex <= targetQuestionCount; orderIndex += 1) {
    const existingQuestion = questionsByOrder.get(orderIndex);
    if (existingQuestion?.answers.length) continue;
    if (existingQuestion) {
      currentQuestion = existingQuestion;
      break;
    }

    const priorQuestions = interview.questions.filter((question) => question.order_index < orderIndex);
    const priorAnswers = priorQuestions.flatMap((question) => question.answers);
    let generatedQuestion;

    if (orderIndex === 1) {
      generatedQuestion = await aiService.generateFirstQuestion({
        candidateResume,
        job: {
          title: interview.job?.title || interview.title,
          description: interview.job?.description || '',
          responsibilities: interview.job?.responsibilities || '',
          experienceReq: interview.job?.experience_req || '',
          requiredSkills,
        },
        difficulty: interviewMode === 'HIRING_SCREENING' ? 'EASY' : interview.current_difficulty || 'MEDIUM',
        interviewMode,
        companyName: interview.job?.organization?.name || undefined,
      });
    } else {
      generatedQuestion = await aiService.generateNextAdaptiveQuestion({
        candidateResume,
        job: {
          title: interview.job?.title || interview.title,
          description: interview.job?.description || '',
          responsibilities: interview.job?.responsibilities || '',
          experienceReq: interview.job?.experience_req || '',
          requiredSkills,
        },
        previousQuestions: priorQuestions.map((question) => ({
          question: question.question_text,
          category: question.category,
          skill: question.skill || undefined,
        })),
        previousAnswers: priorAnswers.map((answer) => ({
          transcript: answer.transcript || answer.answer_text,
          score: typeof answer.overall_score === 'number' ? answer.overall_score : null,
          feedback: answer.feedback || undefined,
        })),
        currentDifficulty: interview.current_difficulty || 'MEDIUM',
        nextQuestionIndex: orderIndex,
        interviewMode,
        companyName: interview.job?.organization?.name || undefined,
      });
    }

    currentQuestion = await prisma.interviewQuestion.upsert({
      where: { interview_id_order_index: { interview_id: interviewId, order_index: orderIndex } },
      update: {},
      create: {
        interview_id: interviewId,
        order_index: orderIndex,
        question_text: generatedQuestion.question_text,
        category: generatedQuestion.category,
        difficulty: generatedQuestion.difficulty,
        skill: generatedQuestion.target_skill,
        expected_answer: generatedQuestion.expected_answer || `Demonstrates technical depth in ${generatedQuestion.target_skill}.`,
        evaluation_criteria: publicCodingQuestionCriteria(generatedQuestion),
      },
    });
    await prisma.interview.update({
      where: { id: interviewId },
      data: { current_difficulty: currentQuestion.difficulty },
    });
    break;
  }

  return NextResponse.json({
    message: currentQuestion ? 'Interview session ready' : 'All interview questions have been answered',
    currentQuestion,
    isCompleted: !currentQuestion,
  });
}
