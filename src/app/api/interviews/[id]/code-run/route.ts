import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { consumeCodeRunAllowance, runCodingTestCases } from '@/lib/code-runner/judge0';
import { getQuestionCodingChallenge, isTechnicalCodingRound } from '@/lib/interview/coding-round';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'CANDIDATE') {
    return NextResponse.json({ error: 'Candidate access is required to run interview code.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const questionId = typeof body.questionId === 'string' ? body.questionId : '';
    const interview = await prisma.interview.findUnique({
      where: { id: (await params).id },
      select: { id: true, candidate_id: true, status: true, expires_at: true, title: true },
    });
    if (!interview) return NextResponse.json({ error: 'Interview not found.' }, { status: 404 });
    if (interview.candidate_id !== session.id) {
      return NextResponse.json({ error: 'You may only run code for your own interview.' }, { status: 403 });
    }
    if (!['STARTED', 'IN_PROGRESS'].includes(interview.status) || (interview.expires_at && interview.expires_at.getTime() < Date.now())) {
      return NextResponse.json({ error: 'This interview is not active.' }, { status: 409 });
    }

    const question = await prisma.interviewQuestion.findFirst({
      where: { id: questionId, interview_id: interview.id },
      select: { id: true, evaluation_criteria: true },
    });
    if (!question) return NextResponse.json({ error: 'Question does not belong to this interview.' }, { status: 404 });
    if (!consumeCodeRunAllowance(`${session.id}:${interview.id}`)) {
      return NextResponse.json({ error: 'Too many code runs. Please wait a minute before trying again.' }, { status: 429 });
    }

    const challenge = isTechnicalCodingRound(interview.title)
      ? getQuestionCodingChallenge(question.evaluation_criteria)
      : null;
    if (isTechnicalCodingRound(interview.title) && !challenge) {
      return NextResponse.json({ error: 'Assessment test cases are unavailable for this question.' }, { status: 409 });
    }
    const results = await runCodingTestCases({
      ...body,
      testCases: challenge?.publicTestCases || body.testCases,
    });
    return NextResponse.json({ results, passedCount: results.filter((result) => result.passed).length });
  } catch (error) {
    console.error('Candidate code execution failed:', error);
    const message = error instanceof Error && /Enter code|Choose a supported|Add between|Each test/.test(error.message)
      ? error.message
      : 'The code runner could not execute this submission. Check the runner service and try again.';
    const status = message.startsWith('Enter code') || message.startsWith('Choose a supported') || message.startsWith('Add between') || message.startsWith('Each test') ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
