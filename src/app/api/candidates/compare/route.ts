import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { matchResumeToJob } from '@/lib/resume/matcher';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

type EducationEntry = {
  degree: string;
  institution?: string;
  year?: string;
  cgpa?: string;
};

function normalizeEducation(value: unknown): EducationEntry[] {
  const entries = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? [value]
      : value && typeof value === 'object'
        ? [value]
        : [];

  return entries.flatMap((entry): EducationEntry[] => {
    if (typeof entry === 'string') {
      const degree = entry.trim();
      return degree ? [{ degree }] : [];
    }
    if (!entry || typeof entry !== 'object') return [];

    const record = entry as Record<string, unknown>;
    const read = (...keys: string[]) => {
      for (const key of keys) {
        const candidate = record[key];
        if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
        if (typeof candidate === 'number' && Number.isFinite(candidate)) return String(candidate);
      }
      return undefined;
    };
    const degree = read('degree', 'qualification', 'title');
    const institution = read('institution', 'college', 'school', 'university');
    const year = read('year', 'graduationYear', 'graduation_year');
    const cgpa = read('cgpa', 'gpa', 'percentage');
    return degree || institution || year || cgpa ? [{ degree: degree || 'Education', institution, year, cgpa }] : [];
  });
}

function getResumeEducation(structuredJson: string | null | undefined): EducationEntry[] {
  if (!structuredJson) return [];
  try {
    const parsed = JSON.parse(structuredJson);
    return normalizeEducation(parsed?.education);
  } catch {
    return [];
  }
}

function getProfileEducation(profile: {
  degree: string | null;
  education: string | null;
  college: string | null;
  graduation_year: number | null;
} | null, resumeEducation: EducationEntry[]): EducationEntry[] {
  if (!profile) return resumeEducation;

  let savedEducation: EducationEntry[] = [];
  if (profile.education) {
    try {
      savedEducation = normalizeEducation(JSON.parse(profile.education));
    } catch {
      savedEducation = normalizeEducation(profile.education);
    }
  }

  const profileEntry: EducationEntry | null = profile.degree || profile.college || profile.graduation_year
    ? {
        degree: profile.degree?.trim() || 'Education',
        institution: profile.college?.trim() || undefined,
        year: profile.graduation_year ? String(profile.graduation_year) : undefined,
      }
    : null;
  if (profileEntry?.degree !== 'Education') {
    savedEducation = savedEducation.filter((entry) => entry.degree.toLocaleLowerCase() !== profileEntry?.degree.toLocaleLowerCase());
  }

  const combined = [...(profileEntry ? [profileEntry] : []), ...savedEducation, ...resumeEducation];
  const seen = new Set<string>();
  return combined.filter((entry) => {
    const key = [entry.degree, entry.institution, entry.year, entry.cgpa]
      .map((part) => (part || '').trim().toLocaleLowerCase())
      .join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function GET(req: NextRequest) {
  try {
    const session = getSessionUser(req);
    if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized. Recruiter access required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get('jobId');

    if (!jobId) {
      return NextResponse.json({ error: 'jobId query parameter is required for comparison' }, { status: 400 });
    }

    return await handleCompare(session, jobId, undefined);
  } catch (error: any) {
    console.error('Error fetching candidate comparison:', error);
    return NextResponse.json({ error: 'Failed to fetch candidate comparison' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionUser(req);
    if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized. Recruiter access required.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { jobId, candidateIds } = body;

    if (!jobId) {
      return NextResponse.json({ error: 'jobId is required in request body' }, { status: 400 });
    }

    return await handleCompare(session, jobId, candidateIds);
  } catch (error: any) {
    console.error('Error posting candidate comparison:', error);
    return NextResponse.json({ error: 'Failed to fetch candidate comparison' }, { status: 500 });
  }
}

async function handleCompare(
  session: { id: string; role: string; organization_id?: string | null },
  jobId: string,
  candidateIds?: string[]
) {
  // 1. Fetch job & verify authorization
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { skills: true },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  // Verify recruiter authorization
  if (session.role !== 'ADMIN') {
    const isOwner = job.recruiter_id === session.id;
    const isSameOrg = session.organization_id && job.organization_id === session.organization_id;
    if (!isOwner && !isSameOrg) {
      return NextResponse.json(
        { error: 'You do not have permission to view candidates for this job' },
        { status: 403 }
      );
    }
  }

  // 2. Query applications for this specific job
  const whereClause: any = { job_id: jobId };
  if (candidateIds && Array.isArray(candidateIds) && candidateIds.length > 0) {
    whereClause.candidate_id = { in: candidateIds };
  }

  const applications = await prisma.application.findMany({
    where: whereClause,
    include: {
      candidate: {
        include: {
          candidate_profile: true,
        },
      },
      interviews: {
        where: { job_id: jobId },
        include: {
          score: true,
          questions: { include: { answers: true } },
          proctoring_events: { select: { event_type: true } },
        },
        orderBy: { created_at: 'desc' },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  // 3. Fetch candidate resumes
  const candidateIdsList = applications.map((a) => a.candidate_id);
  const resumes = await prisma.resume.findMany({
    where: { candidate_id: { in: candidateIdsList } },
    include: { skills: true },
    orderBy: { created_at: 'desc' },
  });

  const resumeMap = new Map<string, typeof resumes[0]>();
  for (const r of resumes) {
    if (!resumeMap.has(r.candidate_id)) {
      resumeMap.set(r.candidate_id, r);
    }
  }

  // Parse required skills
  let requiredSkills: string[] = [];
  try {
    if (job.required_skills) {
      requiredSkills = job.required_skills.startsWith('[')
        ? JSON.parse(job.required_skills)
        : job.required_skills.split(',').map((s) => s.trim()).filter(Boolean);
    }
  } catch (e) {
    requiredSkills = job.required_skills ? job.required_skills.split(',').map((s) => s.trim()).filter(Boolean) : [];
  }

  // 4. Transform candidate comparison records
  const candidates = applications.map((app) => {
    const cand = app.candidate;
    const profile = cand.candidate_profile;
    const resume = resumeMap.get(cand.id);
    const resumeEducation = getResumeEducation(resume?.structured_json);
    const educationEntries = getProfileEducation(profile, resumeEducation);
    const educationDetails = educationEntries.map((entry) => [
      entry.degree,
      entry.institution,
      entry.year ? `Year ${entry.year}` : null,
      entry.cgpa ? `Grade ${entry.cgpa}` : null,
    ].filter(Boolean).join(' · '));
    const latestInterview = app.interviews?.[0];
    const latestAnswers = latestInterview?.questions.flatMap((question) => question.answers) || [];
    const proctoringEvents = latestInterview?.proctoring_events || [];
    const countProctoringEvents = (type: string) => proctoringEvents.filter((event) => event.event_type === type).length;
    const interviewScore = latestInterview
      ? summarizeInterviewScores(latestAnswers, isTechnicalCodingRound(latestInterview.title)).score
      : null;

    // Extract skills
    let candidateSkills: string[] = [];
    if (resume?.skills && resume.skills.length > 0) {
      candidateSkills = resume.skills.map((s) => s.skill_name);
    } else if (resume?.structured_json) {
      try {
        const parsed = JSON.parse(resume.structured_json);
        if (Array.isArray(parsed.skills)) {
          candidateSkills = parsed.skills;
        }
      } catch (e) {}
    }

    // Determine resume match score
    let resumeMatchScore: number | null = null;
    if (typeof app.match_score === 'number' && app.match_score > 0) {
      resumeMatchScore = app.match_score;
    } else if (candidateSkills.length > 0 || (resume?.extracted_text && resume.extracted_text.trim().length > 0)) {
      const matchRes = matchResumeToJob(
        candidateSkills,
        requiredSkills,
        [],
        resume?.extracted_text || '',
        job.description || ''
      );
      resumeMatchScore = matchRes.overallMatchScore;
    }

    // Extract interview scores
    let overallScore: number | null = null;
    let technicalScore: number | null = null;
    let communicationScore: number | null = null;
    let problemSolvingScore: number | null = null;
    let eyeContactScore: number | null = null;
    let summaryFeedback: string | null = null;
    let strengths: string | null = null;
    let improvementAreas: string | null = null;
    let interviewStatus = 'Pending';

    if (latestInterview) {
      interviewStatus = latestInterview.status;
      if (interviewScore) {
        overallScore = interviewScore.overallScore;
        technicalScore = interviewScore.technicalScore;
        communicationScore = isTechnicalCodingRound(latestInterview.title) ? null : interviewScore.communicationScore;
        problemSolvingScore = interviewScore.problemSolvingScore;
        eyeContactScore = interviewScore.eyeContactScore;
        summaryFeedback = interviewScore.summaryFeedback;
        strengths = JSON.stringify(interviewScore.strengths);
        improvementAreas = JSON.stringify(interviewScore.improvementAreas);
      }
    }

    return {
      id: cand.id,
      applicationId: app.id,
      name: cand.name,
      email: cand.email,
      phone: profile?.phone || null,
      location: profile?.location || null,
      degree: educationEntries[0]?.degree || null,
      college: educationEntries[0]?.institution || null,
      graduationYear: educationEntries[0]?.year ? Number(educationEntries[0].year) || null : profile?.graduation_year || null,
      educationDetails,
      bio: profile?.bio || null,
      applicationStatus: app.status,
      resumeMatchScore,
      interviewId: latestInterview?.id || null,
      interviewStatus,
      overallScore,
      technicalScore,
      communicationScore,
      problemSolvingScore,
      eyeContactScore,
      cameraProctoring: latestInterview ? {
        answeredResponses: latestAnswers.length,
        videoRecordedResponses: latestAnswers.filter((answer) => Boolean(answer.video_ref?.trim())).length,
        faceNotDetected: countProctoringEvents('FACE_NOT_DETECTED'),
        multipleFaces: countProctoringEvents('MULTIPLE_FACES'),
        lookingAway: countProctoringEvents('LOOKING_AWAY'),
        cameraInterrupted: countProctoringEvents('CAMERA_INTERRUPTED'),
        tabSwitches: countProctoringEvents('TAB_SWITCH'),
      } : null,
      summaryFeedback,
      strengths,
      improvementAreas,
      topSkills: candidateSkills,
      appliedAt: app.created_at,
    };
  });

  return NextResponse.json({
    job: {
      id: job.id,
      title: job.title,
      department: job.department,
      location: job.location,
      requiredSkills,
    },
    candidates,
  });
}
