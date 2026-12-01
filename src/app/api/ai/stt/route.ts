import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { hashToken } from '@/lib/auth/tokens';
import { prisma } from '@/lib/db/prisma';
import { speechToTextService } from '@/lib/voice/speechToText';

const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_AUDIO_BYTES + 128 * 1024;
const MAX_TRANSCRIPT_LENGTH = 30_000;

export async function POST(req: NextRequest) {
  try {
    const declaredLength = Number(req.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ success: false, error: 'Audio recording is too large. Please record a shorter answer.' }, { status: 413 });
    }

    const session = getSessionUser(req);
    const interviewToken = req.headers.get('x-interview-token')?.trim();
    const interviewId = req.nextUrl.searchParams.get('interviewId');
    let authorized = false;

    if (session?.role === 'CANDIDATE' && interviewId) {
      const interview = await prisma.interview.findFirst({
        where: {
          id: interviewId,
          candidate_id: session.id,
          status: { in: ['STARTED', 'IN_PROGRESS'] },
          OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }],
        },
        select: { id: true },
      });
      authorized = Boolean(interview);
    } else if (interviewToken) {
      const invitation = await prisma.interviewInvitation.findUnique({
        where: { token_hash: hashToken(interviewToken) },
        select: {
          status: true,
          expires_at: true,
          interview: { select: { status: true } },
        },
      });
      authorized = Boolean(
        invitation &&
          invitation.status === 'STARTED' &&
          invitation.expires_at.getTime() > Date.now() &&
          ['STARTED', 'IN_PROGRESS'].includes(invitation.interview.status)
      );
    }

    if (!authorized) {
      return NextResponse.json({ success: false, error: 'An active candidate interview is required for transcription.' }, { status: 401 });
    }

    const formData = await req.formData();
    const fileEntry = formData.get('file') || formData.get('audio');
    const file = fileEntry && typeof fileEntry !== 'string' ? fileEntry : null;
    const clientTranscriptEntry = formData.get('clientTranscript');
    const clientTranscript = typeof clientTranscriptEntry === 'string' ? clientTranscriptEntry : '';

    if (clientTranscript.length > MAX_TRANSCRIPT_LENGTH) {
      return NextResponse.json({ success: false, error: 'The recognized answer is too long. Please shorten it and try again.' }, { status: 400 });
    }

    let buffer = Buffer.alloc(0);
    let fileName = 'audio.webm';
    let mimeType = 'audio/webm';

    if (file) {
      if (file.size > MAX_AUDIO_BYTES) {
        return NextResponse.json({ success: false, error: 'Audio recording is too large. Please record a shorter answer.' }, { status: 413 });
      }
      const candidateMimeType = file.type.toLowerCase().split(';')[0].trim();
      if (candidateMimeType && !['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/aac'].includes(candidateMimeType)) {
        return NextResponse.json({ success: false, error: 'Unsupported audio format. Please record your answer again.' }, { status: 415 });
      }
      const bytes = await file.arrayBuffer();
      buffer = Buffer.from(bytes);
      fileName = file.name.split(/[\\/]/).pop()?.slice(0, 100) || 'audio.webm';
      mimeType = candidateMimeType || 'audio/webm';
    }

    // Transcribe audio buffer or use client transcript
    const result = await speechToTextService.transcribeAudioBuffer(
      buffer,
      fileName,
      mimeType,
      clientTranscript
    );

    return NextResponse.json({
      success: true,
      transcript: result.transcript,
      language: result.language,
      durationSeconds: result.durationSeconds,
    });
  } catch (error: any) {
    console.error('STT endpoint error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Audio transcription failed. Please type your answer or record it again.',
      },
      { status: 503 }
    );
  }
}
