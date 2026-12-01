import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  const resume = await prisma.resume.findUnique({ where: { id: (await params).id } });
  if (!resume) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });

  if (session.role === 'CANDIDATE' && resume.candidate_id !== session.id) {
    return NextResponse.json({ error: 'You can only download your own resume.' }, { status: 403 });
  }
  if (session.role === 'RECRUITER') {
    const application = await prisma.application.findFirst({
      where: {
        candidate_id: resume.candidate_id,
        job: {
          OR: [
            { recruiter_id: session.id },
            ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
          ],
        },
      },
      select: { id: true },
    });
    if (!application) return NextResponse.json({ error: 'You do not have access to this resume.' }, { status: 403 });
  }

  const fileName = path.basename(resume.file_path || '');
  if (!fileName || ['text', 'pasted-resume'].includes(resume.file_path)) {
    return NextResponse.json({ error: 'This resume was entered as text and has no source file.' }, { status: 404 });
  }
  const extension = path.extname(fileName).toLowerCase();
  const contentType: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.txt': 'text/plain; charset=utf-8',
  };
  if (!contentType[extension]) return NextResponse.json({ error: 'Unsupported resume file type.' }, { status: 415 });

  const file = resume.file_path.startsWith('/uploads/resumes/')
    ? path.join(process.cwd(), 'public', 'uploads', 'resumes', fileName)
    : resume.file_path.startsWith('private/resumes/')
      ? path.join(process.cwd(), 'private', 'resumes', fileName)
      : null;
  if (!file) return NextResponse.json({ error: 'Resume file is unavailable.' }, { status: 404 });

  try {
    const bytes = await fs.readFile(file);
    const inline = extension === '.pdf' || extension === '.txt';
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': contentType[extension],
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fileName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Resume file is unavailable.' }, { status: 404 });
  }
}
