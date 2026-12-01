import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { aiService } from '@/lib/ai/ai-service';

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || (session.role !== 'RECRUITER' && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { candidateId, jobId, totalQuestions = 5, difficulty = 'MEDIUM', category } = body;

    if (!candidateId || !jobId) {
      return NextResponse.json(
        { error: 'Both candidateId and jobId are required to generate personalized questions.' },
        { status: 400 }
      );
    }

    // 1. Fetch Candidate from Database
    const candidateUser = await prisma.user.findUnique({
      where: { id: candidateId },
      include: { candidate_profile: true },
    });

    if (!candidateUser) {
      return NextResponse.json({ error: 'Selected candidate not found.' }, { status: 404 });
    }
    if (candidateUser.role !== 'CANDIDATE') {
      return NextResponse.json({ error: 'Select a candidate account to generate interview questions.' }, { status: 400 });
    }

    // 2. Fetch Candidate's REAL Resume from Database
    const resumeRecord = await prisma.resume.findFirst({
      where: { candidate_id: candidateId },
      include: { skills: true },
      orderBy: { created_at: 'desc' },
    });

    if (!resumeRecord || !resumeRecord.structured_json) {
      return NextResponse.json(
        { error: 'Candidate resume is required to generate personalized interview questions.' },
        { status: 400 }
      );
    }

    let parsedResumeData: any = null;
    try {
      parsedResumeData = typeof resumeRecord.structured_json === 'string'
        ? JSON.parse(resumeRecord.structured_json)
        : resumeRecord.structured_json;
    } catch (e) {
      console.warn('Failed to parse resume JSON string:', e);
    }

    if (!parsedResumeData) {
      return NextResponse.json(
        { error: 'Candidate resume is required to generate personalized interview questions.' },
        { status: 400 }
      );
    }
    if (!Array.isArray(parsedResumeData.skills) || parsedResumeData.skills.length === 0) {
      parsedResumeData.skills = resumeRecord.skills.map((skill) => skill.skill_name);
    }
    if (!parsedResumeData.rawText && resumeRecord.extracted_text) {
      parsedResumeData.rawText = resumeRecord.extracted_text.slice(0, 12000);
    }

    // Ensure candidate name is set in resume object
    if (!parsedResumeData.name) {
      parsedResumeData.name = candidateUser.name;
    }

    // 3. Fetch Selected Job's COMPLETE Information
    const jobRecord = await prisma.job.findUnique({
      where: { id: jobId },
      include: { skills: true },
    });

    if (!jobRecord) {
      return NextResponse.json({ error: 'Selected job position not found.' }, { status: 404 });
    }

    if (session.role === 'RECRUITER') {
      const ownsJob = jobRecord.recruiter_id === session.id;
      const sharesOrganization = Boolean(session.organization_id && jobRecord.organization_id === session.organization_id);
      if (!ownsJob && !sharesOrganization) {
        return NextResponse.json({ error: 'You can only generate questions for jobs in your organization.' }, { status: 403 });
      }
      const application = await prisma.application.findUnique({
        where: { job_id_candidate_id: { job_id: jobRecord.id, candidate_id: candidateId } },
        select: { id: true },
      });
      if (!application) return NextResponse.json({ error: 'The candidate must apply for this job before interview questions are generated.' }, { status: 409 });
    }

    const requiredSkillsSource = jobRecord.skills.length > 0
      ? jobRecord.skills.map((skill) => skill.skill_name)
      : (jobRecord.required_skills || '').split(',');
    const requiredSkillsList = [...new Map(requiredSkillsSource
      .map((skill) => skill.trim())
      .filter(Boolean)
      .map((skill) => [skill.toLocaleLowerCase(), skill])).values()];

    // 4. Generate Personalized Questions using AI Service (Resume + Job Description)
    const questions = await aiService.generatePersonalizedQuestions({
      candidateResume: parsedResumeData,
      job: {
        title: jobRecord.title,
        description: jobRecord.description,
        requiredSkills: requiredSkillsList,
        responsibilities: jobRecord.responsibilities || undefined,
        experienceReq: jobRecord.experience_req || undefined,
      },
      settings: {
        totalQuestions: Number(totalQuestions) || 5,
        difficulty,
        category,
      },
    });

    return NextResponse.json({
      success: true,
      candidate: {
        id: candidateUser.id,
        name: candidateUser.name,
        email: candidateUser.email,
      },
      job: {
        id: jobRecord.id,
        title: jobRecord.title,
      },
      questions,
    });
  } catch (error: any) {
    console.error('Error generating personalized interview questions:', error);
    return NextResponse.json(
      { error: 'Failed to generate personalized questions: ' + error.message },
      { status: 500 }
    );
  }
}
