import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { aiService } from '@/lib/ai/ai-service';
import { matchResumeToJob } from '@/lib/resume/matcher';
import { extractTextFromBuffer, parseResumeDocument } from '@/lib/resume/parser';

const MAX_REQUEST_BYTES = 16 * 1024 * 1024;
const MAX_RESUME_FILE_BYTES = 15 * 1024 * 1024;
const MAX_RESUME_LENGTH = 60_000;
const MAX_JOB_DESCRIPTION_LENGTH = 60_000;

function cleanSkillList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const uniqueSkills = new Map<string, string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const skill = item.trim().slice(0, 100);
    if (skill) uniqueSkills.set(skill.toLocaleLowerCase(), skill);
  }
  return [...uniqueSkills.values()].slice(0, 100);
}

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Recruiter access is required to analyze a resume.' }, { status: 401 });
  }

  const declaredLength = Number(req.headers.get('content-length'));
  const isMultipartRequest = req.headers.get('content-type')?.toLowerCase().includes('multipart/form-data') || false;
  const maxRequestBytes = isMultipartRequest ? MAX_REQUEST_BYTES : 160_000;
  if (Number.isFinite(declaredLength) && declaredLength > maxRequestBytes) {
    return NextResponse.json({ error: 'The resume and job description are too large to analyze.' }, { status: 413 });
  }

  try {
    let body: Record<string, unknown>;
    let uploadedResumeText = '';
    if (isMultipartRequest) {
      const formData = await req.formData();
      const fileEntry = formData.get('file');
      if (!fileEntry || typeof fileEntry === 'string') {
        return NextResponse.json({ error: 'Choose a PDF, DOCX, DOC, or TXT resume file.' }, { status: 400 });
      }
      if (fileEntry.size > MAX_RESUME_FILE_BYTES) {
        return NextResponse.json({ error: 'The resume file must be 15 MB or smaller.' }, { status: 413 });
      }
      try {
        uploadedResumeText = await extractTextFromBuffer(
          Buffer.from(await fileEntry.arrayBuffer()),
          fileEntry.name
        );
      } catch (error) {
        return NextResponse.json({
          error: error instanceof Error ? error.message : 'Unable to read the uploaded resume.',
        }, { status: 400 });
      }
      body = {
        jobDescriptionText: formData.get('jobDescriptionText'),
        jobTitle: formData.get('jobTitle'),
      };
    } else {
      body = await req.json();
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Provide a resume and job description to analyze.' }, { status: 400 });
    }

    const resumeText = uploadedResumeText || (typeof body.resumeText === 'string' ? body.resumeText.trim() : '');
    // Accept the previous field name for compatibility with any older client.
    const jobDescriptionText = typeof body.jobDescriptionText === 'string'
      ? body.jobDescriptionText.trim()
      : typeof body.jobDescription === 'string'
        ? body.jobDescription.trim()
        : '';

    if (!resumeText || !jobDescriptionText) {
      return NextResponse.json({ error: 'Both resume text and job description are required.' }, { status: 400 });
    }
    if (resumeText.length > MAX_RESUME_LENGTH || jobDescriptionText.length > MAX_JOB_DESCRIPTION_LENGTH) {
      return NextResponse.json({ error: 'The resume or job description exceeds the supported length.' }, { status: 413 });
    }

    const parsedResume = parseResumeDocument(resumeText).structuredJson;
    const parsedJobDescription = parseResumeDocument(jobDescriptionText).structuredJson;
    const suppliedCandidateSkills = cleanSkillList(body.candidateSkills);
    const suppliedRequiredSkills = cleanSkillList(body.requiredSkills);
    const candidateSkills = suppliedCandidateSkills.length ? suppliedCandidateSkills : parsedResume.skills;
    const requiredSkills = suppliedRequiredSkills.length ? suppliedRequiredSkills : parsedJobDescription.skills;
    const preferredSkills = cleanSkillList(body.preferredSkills);
    const titleFromDescription = jobDescriptionText.match(/(?:job\s*title|position|role)\s*:\s*([^\r\n]+)/i)?.[1]?.trim();
    const suppliedTitle = typeof body.jobTitle === 'string' ? body.jobTitle.trim() : '';
    const jobTitle = (titleFromDescription || suppliedTitle || 'Target role').slice(0, 160);

    const matchResult = matchResumeToJob(
      candidateSkills,
      requiredSkills,
      preferredSkills,
      resumeText,
      jobDescriptionText
    );
    const generatedQuestions = await aiService.generatePersonalizedQuestions({
      candidateResume: { ...parsedResume, rawText: resumeText },
      job: { title: jobTitle, description: jobDescriptionText, requiredSkills },
      settings: { totalQuestions: 5, difficulty: 'MEDIUM', category: 'Role Specific' },
    });

    return NextResponse.json({
      matchResult,
      matchScore: matchResult.overallMatchScore,
      rawText: resumeText,
      parsedResume,
      extractedSkills: candidateSkills,
      questions: generatedQuestions.map((question) => ({
        question: question.question_text,
        category: question.category,
        difficulty: question.difficulty,
        source: 'both',
        resumeReference: question.resume_reference,
        jobRequirementReference: question.target_skill ? `Role skill: ${question.target_skill}` : undefined,
        expectedKeywords: question.target_skill ? [question.target_skill] : [],
      })),
    });
  } catch (error) {
    console.error('Resume and job analysis failed:', error);
    return NextResponse.json({ error: 'Failed to analyze the supplied resume and job description.' }, { status: 500 });
  }
}
