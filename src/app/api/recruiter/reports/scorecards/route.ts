import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { isEvaluatedAnswer, summarizeInterviewScores } from '@/lib/scoring/evaluator';

export const runtime = 'nodejs';

type PdfPage = { commands: string[]; y: number };

function pdfText(value: unknown): string {
  return String(value ?? '')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[•]/g, '-')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(value: unknown, maxCharacters: number): string[] {
  const text = pdfText(value);
  if (!text) return ['Not provided'];
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (`${line} ${word}`.length <= maxCharacters) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function buildPdf(cards: Array<{
  title: string;
  type: string;
  completedAt: Date | null;
  candidate: { name: string; email: string };
  job: { title: string } | null;
  isCoding: boolean;
  score: ReturnType<typeof summarizeInterviewScores>['score'];
  questions: Array<{
    question_text: string;
    category: string;
    answers: Array<{
      answer_text: string;
      evaluation_status: string;
      overall_score: number | null;
      score_technical: number | null;
      score_communication: number | null;
      score_problem_solving: number | null;
      feedback: string | null;
    }>;
  }>;
  proctoring_events: Array<{ event_type: string; timestamp: Date }>;
}>): Buffer {
  const pages: PdfPage[] = [];
  const newPage = () => {
    const page: PdfPage = { commands: [], y: 755 };
    page.commands.push('0.12 0.16 0.25 rg');
    page.commands.push('BT /F2 9 Tf 44 765 Td (InterviewAI - Candidate Scorecards) Tj ET');
    page.commands.push('0.75 w 44 752 m 568 752 l S');
    page.y = 735;
    pages.push(page);
    return page;
  };

  let page = newPage();
  const addText = (value: unknown, options: { size?: number; bold?: boolean; indent?: number; maxCharacters?: number; gap?: number } = {}) => {
    const size = options.size ?? 10;
    const font = options.bold ? 'F2' : 'F1';
    const indent = options.indent ?? 0;
    const lineHeight = size + (options.gap ?? 4);
    const lines = wrapText(value, options.maxCharacters ?? Math.floor(104 * (10 / size)));
    for (const line of lines) {
      if (page.y < 55 + lineHeight) page = newPage();
      page.commands.push(`0.08 0.10 0.16 rg BT /${font} ${size} Tf ${44 + indent} ${page.y} Td (${escapePdfString(line)}) Tj ET`);
      page.y -= lineHeight;
    }
  };
  const addSection = (label: string) => {
    page.y -= 4;
    addText(label, { size: 11, bold: true, gap: 6 });
  };

  if (cards.length === 0) {
    addText('Candidate AI Scorecard Summary', { size: 19, bold: true, gap: 12 });
    addText('No completed interview scorecards are available for the jobs you manage.', { size: 11 });
  }

  cards.forEach((card, cardIndex) => {
    if (cardIndex > 0) page = newPage();
    addText(card.candidate.name, { size: 19, bold: true, gap: 8 });
    addText(card.candidate.email, { size: 9, gap: 6 });
    addText(`Job: ${card.job?.title || 'Not linked to a job'}`, { size: 10, bold: true });
    addText(`Interview: ${card.title}`, { size: 10 });
    addText(`Type: ${card.type}    Completed: ${card.completedAt ? card.completedAt.toLocaleString('en-US', { timeZone: 'UTC' }) + ' UTC' : 'Date unavailable'}`, { size: 9 });

    page.y -= 3;
    addText(`Overall performance score: ${card.score ? `${card.score.overallScore}/100` : 'Not available'}`, { size: 13, bold: true, gap: 7 });
    if (card.score) {
      addText(`Technical: ${card.score.technicalScore}/100    Communication: ${card.isCoding ? 'Not scored' : `${card.score.communicationScore}/100`}    Problem solving: ${card.score.problemSolvingScore}/100    Confidence: ${card.score.confidenceScore === null ? 'Not scored' : `${card.score.confidenceScore}/100`}`, { size: 8, gap: 5, maxCharacters: 110 });
      addText(card.score.summaryFeedback, { size: 9, gap: 5, maxCharacters: 105 });
    } else {
      addText('No reliable evaluation score was available for the recorded answers.', { size: 9 });
    }

    addSection('Answer evidence');
    if (card.questions.length === 0) addText('No question and answer evidence was recorded.', { size: 9 });
    card.questions.forEach((question, questionIndex) => {
      const answer = question.answers[0];
      addText(`Question ${questionIndex + 1} - ${question.category}`, { size: 9, bold: true, gap: 3 });
      addText(question.question_text, { size: 9, indent: 10, maxCharacters: 100, gap: 3 });
      addText(`Candidate answer: ${answer?.answer_text || 'No answer recorded'}`, { size: 8, indent: 10, maxCharacters: 112, gap: 3 });
      if (answer) {
        const answerScore = isEvaluatedAnswer(answer) && typeof answer.overall_score === 'number'
          ? `${answer.overall_score}/100`
          : 'Not available';
        addText(`Answer score: ${answerScore}    Evaluation: ${answer.evaluation_status}`, { size: 8, indent: 10, gap: 3 });
        if (answer.feedback) addText(`Evaluator feedback: ${answer.feedback}`, { size: 8, indent: 10, maxCharacters: 112, gap: 3 });
      }
      page.y -= 4;
    });

    if (card.proctoring_events.length > 0) {
      addSection('Proctoring events for recruiter review');
      addText(`${card.proctoring_events.length} event(s) recorded. Proctoring signals are shown for context and do not change the performance score.`, { size: 8, maxCharacters: 110 });
      for (const event of card.proctoring_events) {
        addText(`${event.event_type.replaceAll('_', ' ')} - ${event.timestamp.toLocaleString('en-US', { timeZone: 'UTC' })} UTC`, { size: 8, indent: 10 });
      }
    }
    page.y -= 10;
  });

  const objects: string[] = [];
  const addObject = (content: string) => {
    objects.push(content);
    return objects.length;
  };
  const catalogId = addObject('');
  const pagesId = addObject('');
  const regularFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const boldFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pageIds: number[] = [];

  pages.forEach((pdfPage, index) => {
    pdfPage.commands.push(`0.35 0.40 0.50 rg BT /F1 8 Tf 44 32 Td (Confidential - recruiter review copy) Tj ET`);
    pdfPage.commands.push(`0.35 0.40 0.50 rg BT /F1 8 Tf 500 32 Td (Page ${index + 1} of ${pages.length}) Tj ET`);
    const stream = pdfPage.commands.join('\n');
    const contentId = addObject(`<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}\nendstream`);
    const pageId = addObject(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    pageIds.push(pageId);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n', 'ascii')];
  const offsets = [0];
  let currentOffset = chunks[0].length;
  objects.forEach((object, index) => {
    offsets.push(currentOffset);
    const chunk = Buffer.from(`${index + 1} 0 obj\n${object}\nendobj\n`, 'ascii');
    chunks.push(chunk);
    currentOffset += chunk.length;
  });
  const xrefOffset = currentOffset;
  const xref = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  for (let objectId = 1; objectId < offsets.length; objectId++) xref.push(`${String(offsets[objectId]).padStart(10, '0')} 00000 n \n`);
  chunks.push(Buffer.from(`${xref.join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`, 'ascii'));
  return Buffer.concat(chunks);
}

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'RECRUITER') {
    return NextResponse.json({ error: 'Recruiter access is required to export scorecards.' }, { status: 403 });
  }

  try {
    const jobs = await prisma.job.findMany({
      where: {
        OR: [
          { recruiter_id: session.id },
          ...(session.organization_id ? [{ organization_id: session.organization_id }] : []),
        ],
      },
      select: { id: true },
    });
    const jobIds = jobs.map((job) => job.id);

    const interviews = await prisma.interview.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { recruiter_id: session.id },
          ...(jobIds.length ? [{ job_id: { in: jobIds } }] : []),
        ],
      },
      select: {
        title: true,
        type: true,
        completed_at: true,
        candidate: { select: { name: true, email: true } },
        job: { select: { title: true } },
        questions: {
          orderBy: { order_index: 'asc' },
          select: {
            question_text: true,
            category: true,
            answers: {
              select: {
                answer_text: true,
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
        proctoring_events: { select: { event_type: true, timestamp: true }, orderBy: { timestamp: 'asc' } },
      },
      orderBy: { completed_at: 'desc' },
    });

    const cards = interviews.map((interview) => {
      const answers = interview.questions.flatMap((question) => question.answers);
      const isCoding = isTechnicalCodingRound(interview.title);
      return {
        ...interview,
        completedAt: interview.completed_at,
        isCoding,
        score: summarizeInterviewScores(answers, isCoding).score,
      };
    });
    const pdf = buildPdf(cards);
    const date = new Date().toISOString().slice(0, 10);

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="candidate-scorecards-${date}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Recruiter scorecard export failed:', error);
    return NextResponse.json({ error: 'Could not generate the scorecard PDF. Please try again.' }, { status: 500 });
  }
}
