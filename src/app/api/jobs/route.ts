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

  const whereClause: any = {};

  if (session.role === 'CANDIDATE') {
    // Candidates see open job postings
    whereClause.status = 'OPEN';
  } else if (session.role === 'RECRUITER') {
    // Recruiters see only their own organization's jobs
    whereClause.OR = [
      { recruiter_id: session.id },
      ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
    ];
  }

  // Job dropdowns only need labels and IDs. Avoid loading every application,
  // interview answer, and score when a page is only building a selector.
  if (req.nextUrl.searchParams.get('view') === 'selector') {
    if (session.role !== 'RECRUITER' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const jobs = await prisma.job.findMany({
      where: whereClause,
      select: { id: true, title: true, department: true, status: true },
      orderBy: { created_at: 'desc' },
    });
    return NextResponse.json({ jobs });
  }

  // The recruiter job table only needs job labels and applicant counts. Full
  // application/interview details are loaded when a recruiter opens a job.
  if (req.nextUrl.searchParams.get('view') === 'management') {
    if (session.role !== 'RECRUITER' && session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const jobs = await prisma.job.findMany({
      where: whereClause,
      select: {
        id: true,
        title: true,
        department: true,
        location: true,
        experience_req: true,
        salary_range: true,
        required_skills: true,
        status: true,
        _count: { select: { applications: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({
      jobs: jobs.map(({ _count, ...job }) => ({ ...job, applicationCount: _count.applications })),
    });
  }

  const selectClause: any = {
    id: true,
    title: true,
    department: true,
    location: true,
    employment_type: true,
    experience_req: true,
    salary_range: true,
    description: true,
    responsibilities: true,
    required_skills: true,
    preferred_skills: true,
    status: true,
    created_at: true,
    recruiter: { select: { name: true, email: true } },
    organization: { select: { name: true } },
    skills: true,
  };

  if (session.role === 'RECRUITER' || session.role === 'ADMIN') {
    selectClause._count = { select: { applications: true, interviews: true } };
    selectClause.applications = {
      select: {
        id: true,
        status: true,
        match_score: true,
        candidate: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        interviews: {
          orderBy: { created_at: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            title: true,
            current_difficulty: true,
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
    };
  } else if (session.role === 'CANDIDATE') {
    selectClause.applications = {
      where: { candidate_id: session.id },
      select: {
        id: true,
        status: true,
        match_score: true,
        created_at: true,
      },
    };
  }

  const jobs = await prisma.job.findMany({
    where: whereClause,
    select: selectClause,
    orderBy: { created_at: 'desc' },
  });

  const jobsWithReliableInterviewScores = (jobs as any[]).map((job) => ({
    ...job,
    applications: job.applications?.map((application: any) => ({
      ...application,
      interviews: application.interviews?.map((interview: any) => {
        const { questions, ...interviewDetails } = interview;
        const answers = (questions || []).flatMap((question: any) => question.answers || []);
        const summary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title || ''));
        const { score, ...scoreDetails } = summary;
        return {
          ...interviewDetails,
          score: score ? {
            ...(interview.score || {}),
            overall_score: score.overallScore,
            technical_score: score.technicalScore,
            communication_score: isTechnicalCodingRound(interview.title || '') ? null : score.communicationScore,
            problem_solving_score: score.problemSolvingScore,
          } : null,
          overall_score: score?.overallScore ?? null,
          ...scoreDetails,
        };
      }),
    })),
  }));

  return NextResponse.json({ jobs: jobsWithReliableInterviewScores });
}

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json();
  const {
    title,
    department,
    location,
    employment_type,
    experience_req,
    salary_range,
    description,
    responsibilities,
    required_skills,
    preferred_skills,
  } = body;

  if (typeof title !== 'string' || !title.trim() || typeof department !== 'string' || !department.trim() || typeof description !== 'string' || !description.trim() || typeof required_skills !== 'string' || !required_skills.trim() || typeof experience_req !== 'string' || !experience_req.trim()) {
    return NextResponse.json({ error: 'Job title, department, description, required skills, and required experience are required.' }, { status: 400 });
  }

  const parseSkills = (value: unknown) => typeof value === 'string'
    ? [...new Map(value.split(',').map((skill) => skill.trim().replace(/\s+/g, ' ')).filter(Boolean).map((skill) => [skill.toLocaleLowerCase(), skill])).values()]
    : [];
  const skillsList = parseSkills(required_skills);
  if (skillsList.length === 0) return NextResponse.json({ error: 'Add at least one required skill for this job.' }, { status: 400 });
  const requiredSkillKeys = new Set(skillsList.map((skill) => skill.toLocaleLowerCase()));
  const preferredSkillsList = parseSkills(preferred_skills).filter((skill) => !requiredSkillKeys.has(skill.toLocaleLowerCase()));
  const cleanSalaryRange = typeof salary_range === 'string' ? salary_range.trim() : '';
  const cleanExperienceReq = experience_req.trim();
  if (cleanExperienceReq.length > 80) {
    return NextResponse.json({ error: 'Required experience must be 80 characters or fewer.' }, { status: 400 });
  }
  if (cleanSalaryRange.length > 100) {
    return NextResponse.json({ error: 'Salary range must be 100 characters or fewer.' }, { status: 400 });
  }

  // Security: Always derive recruiter_id and organization_id from session, NEVER client body
  const job = await prisma.job.create({
    data: {
      organization_id: session.organization_id || null,
      recruiter_id: session.id,
      title: title.trim(),
      department: department.trim(),
      location: location || 'Remote',
      employment_type: employment_type || 'FULL_TIME',
      experience_req: cleanExperienceReq,
      salary_range: cleanSalaryRange || null,
      description: description.trim(),
      responsibilities: responsibilities || '',
      required_skills: skillsList.join(', '),
      preferred_skills: preferredSkillsList.join(', '),
      status: 'OPEN',
      skills: {
        create: skillsList.map((skillName: string) => ({
          skill_name: skillName,
          is_required: true,
        })),
      },
    },
    include: { skills: true },
  });

  return NextResponse.json({ message: 'Job posting created successfully', job }, { status: 201 });
}
