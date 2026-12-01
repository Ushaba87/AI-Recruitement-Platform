import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashToken } from '@/lib/auth/tokens';
import { aiService } from '@/lib/ai/ai-service';
import { isTechnicalCodingRound, publicCodingQuestionCriteria } from '@/lib/interview/coding-round';
import { logAuditEvent } from '@/lib/audit/audit-service';
import { getCandidateProfileReadiness, INCOMPLETE_CANDIDATE_PROFILE_MESSAGE } from '@/lib/resume/application-matching';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await params;
  const tokenHash = hashToken(rawToken);

  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: tokenHash },
    include: {
      candidate: { select: { name: true } },
      job: {
        include: { skills: true, organization: true },
      },
      interview: {
        include: {
          questions: {
            include: { answers: true },
            orderBy: { order_index: 'asc' },
          },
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
  if (['CANCELLED', 'COMPLETED', 'EXPIRED'].includes(invitation.status) || ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(invitation.interview.status)) {
    return NextResponse.json({ error: 'This interview invitation is no longer available.' }, { status: 409 });
  }
  if (invitation.interview.type !== 'PRACTICE') {
    const profileReadiness = await getCandidateProfileReadiness(invitation.candidate_id);
    if (!profileReadiness.complete) {
      return NextResponse.json({
        error: INCOMPLETE_CANDIDATE_PROFILE_MESSAGE,
        code: 'PROFILE_INCOMPLETE',
      }, { status: 409 });
    }
  }
  if (invitation.status !== 'STARTED' && invitation.attempt_count >= invitation.max_attempts) {
    return NextResponse.json({ error: 'This interview invitation has already been used.' }, { status: 409 });
  }

  const isResume = invitation.status === 'STARTED';
  await prisma.interviewInvitation.update({
    where: { id: invitation.id },
    data: {
      status: 'STARTED',
      started_at: invitation.started_at || new Date(),
      ...(isResume ? {} : { attempt_count: { increment: 1 } }),
    },
  });

  await prisma.interview.update({
    where: { id: invitation.interview_id },
    data: {
      status: 'IN_PROGRESS',
      started_at: new Date(),
    },
  });

  // Update Application status to INTERVIEW_STARTED
  await prisma.application.updateMany({
    where: { job_id: invitation.job_id, candidate_id: invitation.candidate_id },
    data: { status: 'INTERVIEW_STARTED' },
  });

  const targetQuestionCount = invitation.interview.question_count || 5;
  let firstQuestion = invitation.interview.questions.find((question) => question.answers.length === 0) || null;

  // Resume by returning the earliest unanswered question. If the previous answer
  // was saved but creating the next question failed, generate that missing question here.
  if (!firstQuestion) {
    const nextOrderIndex = invitation.interview.questions.reduce(
      (highest, question) => Math.max(highest, question.order_index),
      0
    ) + 1;
    if (nextOrderIndex > targetQuestionCount) {
      return NextResponse.json({ message: 'All interview questions have been answered.', firstQuestion: null, isCompleted: true });
    }

    const resumeRecord = await prisma.resume.findFirst({
      where: { candidate_id: invitation.candidate_id },
      include: { skills: true },
      orderBy: { created_at: 'desc' },
    });

    let parsedResume: any = {};
    if (resumeRecord && resumeRecord.structured_json) {
      try {
        parsedResume =
          typeof resumeRecord.structured_json === 'string'
            ? JSON.parse(resumeRecord.structured_json)
            : resumeRecord.structured_json;
      } catch (e) {
        console.warn('Could not parse resume JSON:', e);
      }
    }

    if ((!Array.isArray(parsedResume.skills) || parsedResume.skills.length === 0) && resumeRecord?.skills) {
      parsedResume.skills = resumeRecord.skills.map((s) => s.skill_name);
    }
    parsedResume.name = parsedResume.name || invitation.candidate.name || 'Candidate';
    if (!parsedResume.rawText && resumeRecord?.extracted_text) {
      parsedResume.rawText = resumeRecord.extracted_text.slice(0, 12000);
    }

    // Extract real required skills from job
    let requiredSkills: string[] = [];
    if (invitation.job.skills && invitation.job.skills.length > 0) {
      requiredSkills = invitation.job.skills.map((s) => s.skill_name);
    } else if (invitation.job.required_skills) {
      requiredSkills = invitation.job.required_skills.split(',').map((s) => s.trim()).filter(Boolean);
    }

    const jobContext = {
      title: invitation.job.title,
      description: invitation.job.description,
      responsibilities: invitation.job.responsibilities || '',
      experienceReq: invitation.job.experience_req || '',
      requiredSkills,
    };
    const interviewMode = isTechnicalCodingRound(invitation.interview.title)
      ? 'HIRING_CODING' as const
      : invitation.interview.title.toLowerCase().includes('technical coding interview')
        ? 'CODING' as const
        : invitation.interview.type === 'PRACTICE' ? undefined : 'HIRING_SCREENING' as const;
    const previousQuestions = invitation.interview.questions.filter((question) => question.order_index < nextOrderIndex);
    const previousAnswers = previousQuestions.flatMap((question) => question.answers);
    const qGen = nextOrderIndex === 1
      ? await aiService.generateFirstQuestion({
          candidateResume: parsedResume,
          job: jobContext,
          companyName: invitation.job.organization?.name || undefined,
          difficulty: interviewMode === 'HIRING_SCREENING' ? 'EASY' : invitation.interview.current_difficulty || 'MEDIUM',
          interviewMode,
        })
      : await aiService.generateNextAdaptiveQuestion({
          candidateResume: parsedResume,
          job: jobContext,
          previousQuestions: previousQuestions.map((question) => ({
            question: question.question_text,
            category: question.category,
            skill: question.skill || undefined,
          })),
          previousAnswers: previousAnswers.map((answer) => ({
            transcript: answer.transcript || answer.answer_text,
            score: answer.overall_score,
            feedback: answer.feedback || undefined,
          })),
          currentDifficulty: invitation.interview.current_difficulty || 'MEDIUM',
          nextQuestionIndex: nextOrderIndex,
          interviewMode,
          companyName: invitation.job.organization?.name || undefined,
        });

    firstQuestion = await prisma.interviewQuestion.upsert({
      where: { interview_id_order_index: { interview_id: invitation.interview_id, order_index: nextOrderIndex } },
      update: {},
      create: {
        interview_id: invitation.interview_id,
        order_index: nextOrderIndex,
        question_text: qGen.question_text,
        category: qGen.category,
        difficulty: qGen.difficulty,
        skill: qGen.target_skill,
        expected_answer: qGen.expected_answer || `Demonstrates technical depth in ${qGen.target_skill}.`,
        evaluation_criteria: publicCodingQuestionCriteria(qGen),
      },
      include: { answers: true },
    });
  }

  await logAuditEvent({
    userId: invitation.candidate_id,
    action: 'CANDIDATE_STARTED_INTERVIEW',
    entityType: 'INTERVIEW',
    entityId: invitation.interview_id,
  });

  return NextResponse.json({
    message: 'Interview session started',
    firstQuestion,
    isCompleted: false,
  });
}
