import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { extractTextFromBuffer, parseResumeText } from '@/lib/resume/parser';
import { refreshCandidateApplicationMatches } from '@/lib/resume/application-matching';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Please sign in before uploading a resume.' }, { status: 401 });
  if (session.role !== 'CANDIDATE') return NextResponse.json({ error: 'Only candidates can upload or update a resume.' }, { status: 403 });

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const resumeText = formData.get('text') as string | null;
    let textToParse = '';
    let filePath = 'text';
    let privateUpload: { fileName: string; buffer: Buffer } | null = null;

    if (file) {
      const maxFileSize = 10 * 1024 * 1024;
      if (file.size > maxFileSize) return NextResponse.json({ error: 'File size exceeds the 10 MB limit.' }, { status: 400 });
      const extension = file.name.split('.').pop()?.toLowerCase() || '';
      if (!['pdf', 'docx', 'doc', 'txt'].includes(extension)) {
        return NextResponse.json({ error: 'Upload a PDF, DOC, DOCX, or TXT resume.' }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      try {
        textToParse = await extractTextFromBuffer(buffer, file.name);
      } catch (error: any) {
        return NextResponse.json({ error: error.message || 'The resume could not be read. Try a text-based PDF or DOCX file.' }, { status: 400 });
      }
      const fileName = `${session.id}_${randomUUID()}.${extension}`;
      filePath = `private/resumes/${fileName}`;
      privateUpload = { fileName, buffer };
    } else if (resumeText && resumeText.trim()) {
      textToParse = resumeText.trim();
      filePath = 'pasted-resume';
    } else {
      return NextResponse.json({ error: 'Choose a resume file or paste resume text.' }, { status: 400 });
    }

    if (!textToParse.trim()) return NextResponse.json({ error: 'No readable text was found in this resume.' }, { status: 400 });
    if (textToParse.length > 100_000) return NextResponse.json({ error: 'Resume text is too large to process.' }, { status: 400 });

    const parsedData = parseResumeText(textToParse, file?.name || '');
    const uniqueSkills = [...new Map((parsedData.skills || [])
      .map((skill) => skill.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .map((skill) => [skill.toLocaleLowerCase(), skill])).values()];

    if (privateUpload) {
      const uploadDirectory = path.join(process.cwd(), 'private', 'resumes');
      await fs.mkdir(uploadDirectory, { recursive: true });
      await fs.writeFile(path.join(uploadDirectory, privateUpload.fileName), privateUpload.buffer, { flag: 'wx' });
    }

    const resume = await prisma.resume.create({
      data: {
        candidate_id: session.id,
        file_path: filePath,
        extracted_text: textToParse,
        structured_json: JSON.stringify(parsedData.structuredJson),
        skills: {
          create: uniqueSkills.map((skill) => ({ skill_name: skill, proficiency: 'INTERMEDIATE' })),
        },
      },
      include: { skills: true },
    });

    const firstEducation = parsedData.structuredJson?.education?.[0];
    await prisma.candidateProfile.upsert({
      where: { user_id: session.id },
      update: {
        education: firstEducation?.degree || null,
        degree: firstEducation?.degree || null,
        college: firstEducation?.institution || null,
        graduation_year: firstEducation?.year ? parseInt(firstEducation.year, 10) || null : null,
        phone: parsedData.phone || null,
      },
      create: {
        user_id: session.id,
        education: firstEducation?.degree || null,
        degree: firstEducation?.degree || null,
        college: firstEducation?.institution || null,
        graduation_year: firstEducation?.year ? parseInt(firstEducation.year, 10) || null : null,
        phone: parsedData.phone || null,
      },
    });

    await refreshCandidateApplicationMatches(session.id);

    return NextResponse.json({ message: 'Resume uploaded and parsed successfully.', resume, parsedData: parsedData.structuredJson }, { status: 201 });
  } catch (error: any) {
    console.error('Resume upload failed:', error);
    return NextResponse.json({ error: 'Unable to upload this resume. Check the file and try again.' }, { status: 500 });
  }
}
