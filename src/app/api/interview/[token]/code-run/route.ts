import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashToken } from '@/lib/auth/tokens';
import { consumeCodeRunAllowance, runCodingTestCases } from '@/lib/code-runner/judge0';
import { getQuestionCodingChallenge, isTechnicalCodingRound } from '@/lib/interview/coding-round';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const invitation = await prisma.interviewInvitation.findUnique({
    where: { token_hash: hashToken(token) },
    include: { interview: { select: { id: true, status: true, title: true } } },
  });
  if (!invitation) return NextResponse.json({ error: 'Invalid interview invitation.' }, { status: 404 });
  if (invitation.expires_at.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This interview invitation has expired.' }, { status: 410 });
  }
  if (invitation.status !== 'STARTED' || !['STARTED', 'IN_PROGRESS'].includes(invitation.interview.status)) {
    return NextResponse.json({ error: 'Start an active interview before running code.' }, { status: 409 });
  }

  try {
    const body = await req.json();
    const questionId = typeof body.questionId === 'string' ? body.questionId : '';
    const question = await prisma.interviewQuestion.findFirst({
      where: { id: questionId, interview_id: invitation.interview_id },
      select: { id: true, evaluation_criteria: true },
    });
    if (!question) return NextResponse.json({ error: 'Question does not belong to this interview.' }, { status: 404 });
    if (!consumeCodeRunAllowance(`${invitation.candidate_id}:${invitation.interview_id}`)) {
      return NextResponse.json({ error: 'Too many code runs. Please wait a minute before trying again.' }, { status: 429 });
    }

    const challenge = isTechnicalCodingRound(invitation.interview.title)
      ? getQuestionCodingChallenge(question.evaluation_criteria)
      : null;
    if (isTechnicalCodingRound(invitation.interview.title) && !challenge) {
      return NextResponse.json({ error: 'Assessment test cases are unavailable for this question.' }, { status: 409 });
    }
    const results = await runCodingTestCases({
      ...body,
      testCases: challenge?.publicTestCases || body.testCases,
    });
    return NextResponse.json({ results, passedCount: results.filter((result) => result.passed).length });
  } catch (error) {
    console.error('Invitation code execution failed:', error);
    const message = error instanceof Error && /Enter code|Choose a supported|Add between|Each test/.test(error.message)
      ? error.message
      : 'The code runner could not execute this submission. Check the runner service and try again.';
    const status = message.startsWith('Enter code') || message.startsWith('Choose a supported') || message.startsWith('Add between') || message.startsWith('Each test') ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
