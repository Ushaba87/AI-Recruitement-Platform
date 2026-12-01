import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isCandidateProfileComplete, refreshCandidateApplicationMatches } from '@/lib/resume/application-matching';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'CANDIDATE') return NextResponse.json({ error: 'Candidate access is required.' }, { status: 403 });

  if (req.nextUrl.searchParams.get('dashboard') === '1') {
    const [user, resume, applications] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: { id: true, name: true, email: true, role: true },
      }),
      prisma.resume.findFirst({
        where: { candidate_id: session.id },
        select: { id: true, file_path: true, extracted_text: true, structured_json: true, created_at: true, updated_at: true },
        orderBy: { created_at: 'desc' },
      }),
      prisma.application.findMany({
        where: { candidate_id: session.id },
        select: {
          id: true,
          status: true,
          updated_at: true,
          job: {
            select: {
              id: true,
              title: true,
              organization: { select: { name: true } },
            },
          },
        },
        orderBy: { updated_at: 'desc' },
        take: 10,
      }),
    ]);

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    let parsedData = null;
    if (resume?.structured_json) {
      try {
        parsedData = typeof resume.structured_json === 'string'
          ? JSON.parse(resume.structured_json)
          : resume.structured_json;
      } catch (error) {
        console.warn('Failed to parse candidate dashboard resume data:', error);
      }
    }

    return NextResponse.json({
      incomplete: !isCandidateProfileComplete(resume, parsedData),
      user,
      resume: resume ? { id: resume.id } : null,
      parsedData,
      applications,
    });
  }

  if (req.nextUrl.searchParams.get('summary') === '1') {
    const [user, applications] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.id },
        select: { id: true, name: true, email: true, role: true },
      }),
      prisma.application.findMany({
        where: { candidate_id: session.id },
        select: {
          id: true,
          status: true,
          updated_at: true,
          job: {
            select: {
              id: true,
              title: true,
              organization: { select: { name: true } },
            },
          },
        },
        orderBy: { updated_at: 'desc' },
        take: 10,
      }),
    ]);

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    return NextResponse.json({ user, applications });
  }

  try {
    // Security check: Candidate can ONLY view their own authenticated profile
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      include: { candidate_profile: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const resumeRecord = await prisma.resume.findFirst({
      where: { candidate_id: session.id },
      include: { skills: true },
      orderBy: { created_at: 'desc' },
    });

    const applications = await prisma.application.findMany({
      where: { candidate_id: session.id },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            organization: { select: { name: true } },
          },
        },
      },
      orderBy: { updated_at: 'desc' },
      take: 10,
    });

    let parsedData = null;
    if (resumeRecord && resumeRecord.structured_json) {
      try {
        parsedData = typeof resumeRecord.structured_json === 'string'
          ? JSON.parse(resumeRecord.structured_json)
          : resumeRecord.structured_json;
      } catch (e) {
        console.warn('Failed to parse candidate resume structured_json:', e);
      }
    }

    const isIncomplete = !isCandidateProfileComplete(resumeRecord, parsedData);

    return NextResponse.json({
      incomplete: isIncomplete,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      profile: user.candidate_profile,
      resume: resumeRecord,
      parsedData,
      applications,
    });
  } catch (error: any) {
    console.error('Error fetching candidate profile:', error);
    return NextResponse.json({ error: 'Failed to fetch candidate profile' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.role !== 'CANDIDATE') return NextResponse.json({ error: 'Only candidates can update candidate profiles.' }, { status: 403 });

  try {
    const body = await req.json();
    const {
      name,
      phone,
      location,
      bio,
      education,
      degree,
      college,
      graduationYear,
      linkedin,
      github,
      portfolio,
      skills,
      experience,
      projects,
      certifications,
      achievements,
      languages,
      summary,
    } = body;

    // Security check: Candidate can ONLY update their own authenticated profile via session.id
    if (name && name.trim().length > 0) {
      await prisma.user.update({
        where: { id: session.id },
        data: { name: name.trim() },
      });
    }

    // Upsert CandidateProfile in database
    const profile = await prisma.candidateProfile.upsert({
      where: { user_id: session.id },
      update: {
        phone: phone || null,
        location: location || null,
        bio: bio || null,
        education: education || degree || null,
        degree: degree || null,
        college: college || null,
        graduation_year: graduationYear ? Number(graduationYear) || null : null,
        linkedin: linkedin || null,
        github: github || null,
        portfolio: portfolio || null,
      },
      create: {
        user_id: session.id,
        phone: phone || null,
        location: location || null,
        bio: bio || null,
        education: education || degree || null,
        degree: degree || null,
        college: college || null,
        graduation_year: graduationYear ? Number(graduationYear) || null : null,
        linkedin: linkedin || null,
        github: github || null,
        portfolio: portfolio || null,
      },
    });

    // Update existing Resume record or create a new one
    let targetResume = await prisma.resume.findFirst({
      where: { candidate_id: session.id },
      orderBy: { created_at: 'desc' },
    });

    const rawSkills = Array.isArray(skills) ? skills : typeof skills === 'string' ? skills.split(',') : [];
    const uniqueSkills = [...new Map(rawSkills
      .filter((skill: unknown): skill is string => typeof skill === 'string')
      .map((skill: string) => skill.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .map((skill: string) => [skill.toLocaleLowerCase(), skill])).values()];

    const structuredObj = {
      name: name || session.name,
      email: session.email,
      phone: phone || null,
      location: location || null,
      summary: summary || bio || null,
      skills: uniqueSkills,
      education: Array.isArray(education) ? education : degree ? [{ degree, institution: college, year: graduationYear ? String(graduationYear) : undefined }] : [],
      experience: Array.isArray(experience) ? experience : [],
      projects: Array.isArray(projects) ? projects : [],
      certifications: Array.isArray(certifications) ? certifications : [],
      achievements: Array.isArray(achievements) ? achievements : [],
      languages: Array.isArray(languages) ? languages : [],
      _profileCompleted: true,
    };

    const structuredJsonStr = JSON.stringify(structuredObj);

    if (targetResume) {
      targetResume = await prisma.resume.update({
        where: { id: targetResume.id },
        data: {
          structured_json: structuredJsonStr,
        },
        include: { skills: true },
      });
    } else {
      targetResume = await prisma.resume.create({
        data: {
          candidate_id: session.id,
          file_path: 'text',
          extracted_text: `Candidate Name: ${session.name}\nEmail: ${session.email}`,
          structured_json: structuredJsonStr,
        },
        include: { skills: true },
      });
    }

    // Sync ResumeSkills
    if (targetResume) {
      await prisma.resumeSkill.deleteMany({
        where: { resume_id: targetResume.id },
      });

      if (structuredObj.skills.length > 0) await prisma.resumeSkill.createMany({
        data: structuredObj.skills.map((skillName) => ({
          resume_id: targetResume.id,
          skill_name: skillName,
          proficiency: 'ADVANCED',
        })),
      });
    }

    await refreshCandidateApplicationMatches(session.id);

    return NextResponse.json({
      message: 'Profile saved and persisted to database successfully',
      profile,
      resume: targetResume,
      parsedData: structuredObj,
    });
  } catch (error: any) {
    console.error('Error saving candidate profile:', error);
    return NextResponse.json(
      { error: 'Failed to update candidate profile: ' + error.message },
      { status: 500 }
    );
  }
}
