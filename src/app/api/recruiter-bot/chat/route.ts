import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { aiService } from '@/lib/ai/ai-service';
import { prisma } from '@/lib/db/prisma';

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { message, jobContext, candidateContext, chatHistory } = await req.json();

  if (!message) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 });
  }

  let jobData = null;
  let candidateData = null;
  let candidateResume = null;

  if (jobContext?.id) {
    jobData = await prisma.job.findUnique({ where: { id: jobContext.id } });
    if (jobData && session.role !== 'ADMIN') {
      const isOwner = jobData.recruiter_id === session.id;
      const isSameOrg = session.organization_id && jobData.organization_id === session.organization_id;
      if (!isOwner && !isSameOrg) {
        return NextResponse.json(
          { error: 'Forbidden: You do not have access to this job context' },
          { status: 403 }
        );
      }
    }
  }

  if (candidateContext?.id) {
    candidateData = await prisma.user.findUnique({
      where: { id: candidateContext.id },
    });

    if (candidateData && session.role !== 'ADMIN') {
      const isAssociated = await prisma.application.findFirst({
        where: {
          candidate_id: candidateContext.id,
          job: {
            OR: [
              { recruiter_id: session.id },
              ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
            ],
          },
        },
      });

      if (!isAssociated) {
        return NextResponse.json(
          { error: 'Forbidden: You do not have access to this candidate context' },
          { status: 403 }
        );
      }
    }

    const resRecord = await prisma.resume.findFirst({
      where: { candidate_id: candidateContext.id },
      orderBy: { created_at: 'desc' },
    });

    if (resRecord && candidateData) {
      let parsedJson: any = {};
      try {
        if (resRecord.structured_json) {
          parsedJson = JSON.parse(resRecord.structured_json);
        }
      } catch (err) {}

      candidateResume = {
        name: candidateData.name,
        email: candidateData.email,
        skills: parsedJson.skills || [],
        experience: parsedJson.experience || [],
        projects: parsedJson.projects || [],
        education: parsedJson.education || [],
      };
    }
  }

  const botResponse = await aiService.recruiterAssistant({
    message,
    jobContext: jobData || jobContext,
    candidateContext: candidateData || candidateContext,
    candidateResume,
    chatHistory,
  });

  return NextResponse.json(botResponse);
}
