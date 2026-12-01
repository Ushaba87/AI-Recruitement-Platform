import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { getInterviewMediaContentType } from '@/lib/storage/video-storage';
import fs from 'fs';
import path from 'path';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const session = getSessionUser(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Authentication required to view media.' }, { status: 401 });
    }

    const filename = (await params).filename;
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const recordingRef = `/api/recordings/${filename}`;

    // A media file must be referenced by an answer before anyone can retrieve it.
    const answer = await prisma.answer.findFirst({
      where: {
        OR: [
          { video_ref: recordingRef },
          { audio_ref: recordingRef },
        ],
      },
      include: {
        question: {
          include: {
            interview: {
              include: {
                job: true,
              },
            },
          },
        },
      },
    });

    if (!answer) {
      return NextResponse.json({ error: 'Recording reference not found' }, { status: 404 });
    }

    const interview = answer.question.interview;
    const isAdmin = session.role === 'ADMIN';
    const isCandidateOwner = session.role === 'CANDIDATE' && session.id === answer.candidate_id;
    const isRecruiterOwner = session.role === 'RECRUITER' && interview.recruiter_id === session.id;
    const isSameOrgRecruiter =
      session.role === 'RECRUITER' &&
      !!session.organization_id &&
      interview.job?.organization_id === session.organization_id;

    if (!isAdmin && !isCandidateOwner && !isRecruiterOwner && !isSameOrgRecruiter) {
      return NextResponse.json({ error: 'Forbidden: You do not have permission to access this recording' }, { status: 403 });
    }

    // Check private storage directory first, then fallback to public directory
    const privatePath = path.join(process.cwd(), 'private', 'uploads', 'recordings', filename);
    const publicPath = path.join(process.cwd(), 'public', 'uploads', 'recordings', filename);

    let targetPath = '';
    if (fs.existsSync(privatePath)) {
      targetPath = privatePath;
    } else if (fs.existsSync(publicPath)) {
      targetPath = publicPath;
    } else {
      return NextResponse.json({ error: 'Recording file not found' }, { status: 404 });
    }

    const stat = fs.statSync(targetPath);
    const fileBuffer = fs.readFileSync(targetPath);

    const contentType = getInterviewMediaContentType(filename);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': stat.size.toString(),
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err: any) {
    console.error('Error streaming secure recording:', err);
    return NextResponse.json({ error: 'Failed to access recording file' }, { status: 500 });
  }
}
