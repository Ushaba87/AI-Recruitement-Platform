import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Security Check: Candidates CANNOT view the candidate management list
  if (session.role === 'CANDIDATE') {
    return NextResponse.json(
      { error: 'Forbidden. Candidate role is not authorized to list candidate records.' },
      { status: 403 }
    );
  }

  // Organization Isolation for Recruiters: Only retrieve candidates associated with recruiter's jobs/organization
  const whereClause: any = { role: 'CANDIDATE' };
  const recruiterJobScope = {
    OR: [
      { recruiter_id: session.id },
      ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
    ],
  };

  if (session.role === 'RECRUITER') {
    whereClause.applications = {
      some: {
        job: recruiterJobScope,
      },
    };
  }

  const view = req.nextUrl.searchParams.get('view');

  if (view === 'resume-picker') {
    const pickerCandidates = await prisma.user.findMany({
      where: whereClause,
      select: { id: true, name: true, email: true },
      orderBy: { created_at: 'desc' },
    });
    return NextResponse.json({ candidates: pickerCandidates });
  }

  if (view === 'registry') {
    if (session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const registryCandidates = await prisma.user.findMany({
      where: { role: 'CANDIDATE' },
      select: {
        id: true,
        name: true,
        email: true,
        is_active: true,
        created_at: true,
        candidate_profile: { select: { education: true } },
        _count: { select: { interviews: true } },
        interviews: {
          take: 1,
          orderBy: { created_at: 'desc' },
          select: {
            title: true,
            status: true,
            score: true,
            questions: {
              select: {
                answers: {
                  select: {
                    evaluation_status: true,
                    overall_score: true,
                    score_technical: true,
                    score_communication: true,
                    score_problem_solving: true,
                    score_confidence: true,
                    relevance_score: true,
                    feedback: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({
      candidates: registryCandidates.map((candidate) => ({
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        is_active: candidate.is_active,
        created_at: candidate.created_at,
        candidate_profile: candidate.candidate_profile,
        interviewCount: candidate._count.interviews,
        interviews: candidate.interviews.map((interview) => {
          const answers = interview.questions.flatMap((question) => question.answers);
          const { questions, ...interviewDetails } = interview;
          const summary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
          return {
            ...interviewDetails,
            score: summary.score ? {
              ...(interview.score || {}),
              overall_score: summary.score.overallScore,
            } : null,
          };
        }),
      })),
    });
  }

  const candidates = await prisma.user.findMany({
    where: whereClause,
    select: {
      id: true,
      name: true,
      email: true,
      is_active: true,
      created_at: true,
      applications: {
        where: session.role === 'RECRUITER' ? { job: recruiterJobScope } : undefined,
        orderBy: { created_at: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          match_score: true,
          created_at: true,
          job: { select: { id: true, title: true, recruiter_id: true, organization_id: true } },
        },
      },
      interviews: {
        where: session.role === 'RECRUITER' ? {
          OR: [
            { recruiter_id: session.id },
            ...(session.organization_id ? [{ job: { organization_id: session.organization_id } }] : []),
          ],
        } : undefined,
        select: {
          id: true,
          application_id: true,
          candidate_id: true,
          recruiter_id: true,
          job_id: true,
          title: true,
          type: true,
          status: true,
          current_difficulty: true,
          created_at: true,
          score: true,
          questions: {
            select: {
              answers: {
                select: {
                  evaluation_status: true,
                  overall_score: true,
                  score_technical: true,
                  score_communication: true,
                  score_problem_solving: true,
                  score_confidence: true,
                  relevance_score: true,
                  feedback: true,
                },
              },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 10,
      },
    },
    orderBy: { created_at: 'desc' },
  });

  const candidateIds = candidates.map((candidate) => candidate.id);
  const resumeRecords = candidateIds.length
    ? await prisma.resume.findMany({
        where: { candidate_id: { in: candidateIds } },
        select: {
          id: true,
          candidate_id: true,
          file_path: true,
          created_at: true,
          skills: { select: { id: true, skill_name: true } },
        },
        orderBy: { created_at: 'desc' },
      })
    : [];
  const latestResumeByCandidate = new Map<string, (typeof resumeRecords)[number]>();
  for (const resume of resumeRecords) {
    if (!latestResumeByCandidate.has(resume.candidate_id)) latestResumeByCandidate.set(resume.candidate_id, resume);
  }

  return NextResponse.json({
    candidates: candidates.map((candidate) => ({
      ...candidate,
      interviews: candidate.interviews.map((interview) => {
        const { questions, ...interviewDetails } = interview;
        const answers = questions.flatMap((question) => question.answers);
        const summary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
        const { score, ...scoreDetails } = summary;
        return {
          ...interviewDetails,
          score: score ? {
            ...(interview.score || {}),
            overall_score: score.overallScore,
            technical_score: score.technicalScore,
            communication_score: isTechnicalCodingRound(interview.title) ? null : score.communicationScore,
            problem_solving_score: score.problemSolvingScore,
            confidence_score: score.confidenceScore,
          } : null,
          overall_score: score?.overallScore ?? null,
          ...scoreDetails,
        };
      }),
      resume: latestResumeByCandidate.get(candidate.id) || null,
    })),
  });
}
