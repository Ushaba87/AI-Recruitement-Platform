import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { isTechnicalCodingRound } from '@/lib/interview/coding-round';
import { summarizeInterviewScores } from '@/lib/scoring/evaluator';

type ReportType = 'candidate-performance' | 'recruiter-activity' | 'security-audit';

function csvCell(value: unknown): string {
  const raw = value instanceof Date ? value.toISOString() : value == null ? '' : String(value);
  const safe = typeof value === 'string' && /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function csvResponse(filename: string, headers: string[], rows: unknown[][]) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(request: NextRequest) {
  const session = getSessionUser(request);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const type = request.nextUrl.searchParams.get('type') as ReportType | null;
  const date = new Date().toISOString().slice(0, 10);

  try {
    if (type === 'candidate-performance') {
      const interviews = await prisma.interview.findMany({
        where: { status: 'COMPLETED' },
        select: {
          title: true,
          type: true,
          completed_at: true,
          candidate: { select: { name: true, email: true } },
          job: { select: { title: true } },
          questions: {
            select: {
              answers: {
                select: {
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
        },
        orderBy: { completed_at: 'desc' },
      });

      const rows = interviews.map((interview) => {
        const answers = interview.questions.flatMap((question) => question.answers);
        const summary = summarizeInterviewScores(answers, isTechnicalCodingRound(interview.title));
        return [
          interview.candidate.name,
          interview.candidate.email,
          interview.job?.title || '',
          interview.title,
          interview.type,
          summary.score?.overallScore ?? 'Score unavailable',
          summary.evaluatedAnswerCount,
          interview.completed_at,
        ];
      });

      return csvResponse(`candidate-performance-${date}.csv`, [
        'Candidate Name', 'Candidate Email', 'Job', 'Interview', 'Interview Type',
        'Overall Score (out of 100)', 'Evaluated Answers', 'Completed At',
      ], rows);
    }

    if (type === 'recruiter-activity') {
      const jobs = await prisma.job.findMany({
        select: {
          title: true,
          department: true,
          status: true,
          created_at: true,
          recruiter: { select: { name: true, email: true } },
          _count: { select: { applications: true, interviews: true } },
        },
        orderBy: { created_at: 'desc' },
      });

      const rows = jobs.map((job) => [
        job.recruiter.name,
        job.recruiter.email,
        job.title,
        job.department,
        job.status,
        job._count.applications,
        job._count.interviews,
        job.created_at,
      ]);

      return csvResponse(`recruiter-activity-${date}.csv`, [
        'Recruiter Name', 'Recruiter Email', 'Job', 'Department', 'Job Status',
        'Applications', 'Interviews', 'Job Created At',
      ], rows);
    }

    if (type === 'security-audit') {
      const events = await prisma.proctoringEvent.findMany({
        select: {
          event_type: true,
          warning_number: true,
          timestamp: true,
          interview: {
            select: {
              title: true,
              candidate: { select: { name: true, email: true } },
              job: { select: { title: true } },
            },
          },
        },
        orderBy: { timestamp: 'desc' },
      });

      const rows = events.map((event) => [
        event.interview.candidate.name,
        event.interview.candidate.email,
        event.interview.job?.title || '',
        event.interview.title,
        event.event_type,
        event.warning_number,
        event.timestamp,
      ]);

      return csvResponse(`proctoring-security-audit-${date}.csv`, [
        'Candidate Name', 'Candidate Email', 'Job', 'Interview', 'Event Type',
        'Warning Number', 'Event Time',
      ], rows);
    }

    return NextResponse.json({ error: 'Choose a valid report type.' }, { status: 400 });
  } catch (error) {
    console.error('Admin report export failed:', error);
    return NextResponse.json({ error: 'The report could not be generated.' }, { status: 500 });
  }
}
