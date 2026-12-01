import { prisma } from '@/lib/db/prisma';
import { matchResumeToJob } from '@/lib/resume/matcher';

export const INCOMPLETE_CANDIDATE_PROFILE_MESSAGE =
  'Please complete your candidate profile and upload a readable resume before applying or attending an interview.';

type ResumeRecord = {
  id: string;
  file_path: string;
  structured_json: string | null;
  extracted_text: string;
  created_at: Date;
  updated_at: Date;
  skills: Array<{ skill_name: string }>;
};

function parseStructuredResume(resume: Pick<ResumeRecord, 'structured_json'> | null) {
  if (!resume?.structured_json) return null;
  try {
    const parsed = JSON.parse(resume.structured_json);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function isCandidateProfileComplete(
  resume: Pick<ResumeRecord, 'file_path' | 'extracted_text' | 'created_at' | 'updated_at'> | null,
  parsedResume: any
): boolean {
  const previouslySaved = Boolean(resume && resume.updated_at.getTime() > resume.created_at.getTime());
  const extractedText = resume?.extracted_text?.trim() || '';
  const hasResumeContent = Boolean(
    resume &&
    extractedText &&
    (resume.file_path !== 'text' || (extractedText.length >= 120 && !extractedText.startsWith('Candidate Name:')))
  );
  return Boolean(
    hasResumeContent &&
    parsedResume &&
    typeof parsedResume === 'object' &&
    (parsedResume._profileCompleted === true || previouslySaved)
  );
}

export async function getCandidateProfileReadiness(candidateId: string) {
  const resume = await prisma.resume.findFirst({
    where: { candidate_id: candidateId },
    include: { skills: { select: { skill_name: true } } },
    orderBy: { created_at: 'desc' },
  });

  const parsedResume = parseStructuredResume(resume);
  return {
    complete: isCandidateProfileComplete(resume, parsedResume),
    resume: resume as ResumeRecord | null,
    parsedResume,
  };
}

function parseSkills(value: string | null | undefined): string[] {
  if (!value?.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((skill): skill is string => typeof skill === 'string');
  } catch {
    // Job skills are commonly stored as a comma-separated string.
  }
  return value.split(',').map((skill) => skill.trim()).filter(Boolean);
}

export function calculateJobResumeMatchScore(resume: ResumeRecord, parsedResume: any, job: any): number {
  const resumeSkills = Array.isArray(parsedResume?.skills)
    ? parsedResume.skills.filter((skill: unknown): skill is string => typeof skill === 'string')
    : [];
  const candidateSkills = [...new Set([
    ...resumeSkills,
    ...resume.skills.map((skill) => skill.skill_name),
  ])];
  const jobSkills = Array.isArray(job.skills) ? job.skills : [];
  const requiredSkills = jobSkills.some((skill: any) => skill.is_required)
    ? jobSkills.filter((skill: any) => skill.is_required).map((skill: any) => skill.skill_name)
    : parseSkills(job.required_skills);
  const preferredSkills = [
    ...jobSkills.filter((skill: any) => !skill.is_required).map((skill: any) => skill.skill_name),
    ...parseSkills(job.preferred_skills),
  ];

  return matchResumeToJob(
    candidateSkills,
    requiredSkills,
    preferredSkills,
    resume.extracted_text || JSON.stringify(parsedResume),
    [job.description, job.responsibilities].filter(Boolean).join('\n')
  ).overallMatchScore;
}

/** Recompute scores for earlier applications when a candidate updates their resume/profile. */
export async function refreshCandidateApplicationMatches(candidateId: string): Promise<void> {
  try {
    const readiness = await getCandidateProfileReadiness(candidateId);
    if (!readiness.complete || !readiness.resume || !readiness.parsedResume) return;

    const applications = await prisma.application.findMany({
      where: { candidate_id: candidateId },
      include: { job: { include: { skills: true } } },
    });

    await Promise.all(applications.map((application) =>
      prisma.application.update({
        where: { id: application.id },
        data: {
          match_score: calculateJobResumeMatchScore(readiness.resume!, readiness.parsedResume, application.job),
        },
      })
    ));
  } catch (error) {
    // Keep profile and resume saves successful even if historical scores need a later refresh.
    console.warn('Could not refresh candidate application match scores:', error);
  }
}
