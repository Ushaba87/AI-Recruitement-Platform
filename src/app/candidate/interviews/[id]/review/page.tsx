'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import { AlertTriangle, ArrowLeft, Award, CheckCircle2, FileText, Loader2, TrendingUp } from 'lucide-react';

function toList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  const text = value.trim();
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.map(String).map((item) => item.trim()).filter(Boolean);
    } catch {
      // Older records may store these as comma-separated text rather than JSON.
    }
  }
  return text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
}

export default function CandidateInterviewReviewPage() {
  const params = useParams<{ id: string }>();
  const interviewId = params.id;
  const [currentUser, setCurrentUser] = useState({ name: 'Candidate', email: '', role: 'CANDIDATE' as const });
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadReview() {
      setLoading(true);
      setError('');
      try {
        const [userResponse, reportResponse] = await Promise.all([
          fetch('/api/auth/me'),
          fetch(`/api/interviews/${interviewId}/report`, { cache: 'no-store' }),
        ]);
        const userData = await userResponse.json();
        const reportData = await reportResponse.json();
        if (cancelled) return;

        if (userData.user) setCurrentUser(userData.user);
        if (!reportResponse.ok || !reportData.report) {
          setError(reportData.error || 'Could not load this interview performance review.');
          return;
        }
        setReport(reportData.report);
      } catch {
        if (!cancelled) setError('Could not load this interview performance review. Check your connection and try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadReview();
    return () => { cancelled = true; };
  }, [interviewId]);

  const strengths = useMemo(() => toList(report?.score?.strengths), [report]);
  const improvementAreas = useMemo(() => toList(report?.score?.improvement_areas), [report]);
  const isCodingAssessment = String(report?.title || '').toLowerCase().includes('technical coding interview')
    && String(report?.title || '').toLowerCase().includes('[round 2]');
  const metrics = [
    { label: 'Technical', value: report?.score?.technical_score, color: 'text-indigo-300' },
    { label: isCodingAssessment ? 'Communication (not assessed)' : 'Communication', value: isCodingAssessment ? null : report?.score?.communication_score, color: 'text-purple-300' },
    { label: 'Problem Solving', value: report?.score?.problem_solving_score, color: 'text-emerald-300' },
    { label: 'Confidence', value: report?.score?.confidence_score, color: 'text-amber-300' },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <Link href="/candidate/interviews" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white transition">
            <ArrowLeft className="w-4 h-4" /> Back to My Interviews
          </Link>

          {loading ? (
            <div className="min-h-64 flex items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading performance review...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-900/60 bg-rose-950/30 p-6 text-sm text-rose-200" role="alert">
              {error}
            </div>
          ) : report ? (
            <>
              <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-indigo-400" />
                    <Badge variant="success">Performance Review</Badge>
                  </div>
                  <h1 className="text-2xl font-bold text-white">{report.job?.title || report.title || 'Interview Review'}</h1>
                  <p className="text-sm text-slate-400 mt-1">Review your interview score, feedback, and answer-by-answer results.</p>
                </div>
                <Link href="/candidate/results" className="text-xs text-indigo-300 hover:text-indigo-200 transition">
                  View all results
                </Link>
              </header>

              {report.status !== 'COMPLETED' ? (
                <section className="rounded-2xl border border-amber-800/60 bg-amber-950/20 p-6 text-sm text-amber-200">
                  This performance review will be available after the interview is completed.
                </section>
              ) : (
                <>
                  <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-1 rounded-2xl border border-slate-800 bg-slate-900 p-6 flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 flex items-center justify-center mb-3">
                        <Award className="w-8 h-8" />
                      </div>
                      <p className="text-xs uppercase tracking-wider text-slate-400">Overall Score</p>
                      <p className="text-4xl font-extrabold text-white mt-1">
                        {typeof report.score?.overall_score === 'number'
                          ? <>{report.score.overall_score}<span className="text-base text-slate-400">/100</span></>
                          : <span className="text-2xl text-amber-300">Not available</span>}
                      </p>
                      {report.completedAt && <p className="text-xs text-slate-500 mt-2">Completed {new Date(report.completedAt).toLocaleString()}</p>}
                    </div>
                    <div className="lg:col-span-2 grid grid-cols-2 gap-3">
                      {metrics.map((metric) => (
                        <div key={metric.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                          <p className="text-xs text-slate-400">{metric.label}</p>
                          <p className={`text-xl font-bold mt-2 ${metric.color}`}>
                            {typeof metric.value === 'number' ? `${Math.round(metric.value)}/100` : 'Not available'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {report.scoreAvailability !== 'AVAILABLE' && (
                    <section className="rounded-2xl border border-amber-800/60 bg-amber-950/20 p-5 text-sm text-amber-100" role="status">
                      <h2 className="font-semibold">Reliable performance score unavailable</h2>
                      <p className="mt-1 text-amber-200/90">
                        {report.scoreAvailability === 'PARTIAL'
                          ? `A reliable score was generated for ${report.evaluatedAnswerCount} of ${report.recordedAnswerCount} recorded answers. Unscored answers remain available below.`
                          : 'The evaluator did not return a valid score. Your recorded responses remain available for recruiter review; no fallback estimate is shown as a hiring score.'}
                      </p>
                    </section>
                  )}

                  {report.score?.summary_feedback && (
                    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                      <h2 className="text-sm font-semibold text-white mb-2">Overall Feedback</h2>
                      <p className="text-sm leading-relaxed text-slate-300">{report.score.summary_feedback}</p>
                    </section>
                  )}

                  {(strengths.length > 0 || improvementAreas.length > 0) && (
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                        <h2 className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Strengths
                        </h2>
                        {strengths.length ? <ul className="space-y-2 text-sm text-slate-300">{strengths.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2"><span className="text-emerald-400">•</span>{item}</li>)}</ul> : <p className="text-sm text-slate-500">No strengths recorded.</p>}
                      </div>
                      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                        <h2 className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
                          <AlertTriangle className="w-4 h-4 text-amber-400" /> Areas to Improve
                        </h2>
                        {improvementAreas.length ? <ul className="space-y-2 text-sm text-slate-300">{improvementAreas.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2"><span className="text-amber-400">•</span>{item}</li>)}</ul> : <p className="text-sm text-slate-500">No improvement areas recorded.</p>}
                      </div>
                    </section>
                  )}

                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-400" />
                      <h2 className="text-sm font-semibold text-white">Question-by-Question Review</h2>
                    </div>
                    {(report.questionAnalysis || []).length > 0 ? report.questionAnalysis.map((item: any) => (
                      <article key={item.questionId} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <div>
                            <p className="text-xs text-indigo-300">Question {item.orderIndex}{item.category ? ` · ${item.category}` : ''}{item.skill && item.skill !== 'Not available' ? ` · ${item.skill}` : ''}</p>
                            <h3 className="text-sm font-semibold text-white mt-1">{item.questionText}</h3>
                          </div>
                          {typeof item.score === 'number' && <Badge variant="success">{Math.round(item.score)}/100</Badge>}
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                          <p className="text-[11px] uppercase tracking-wide text-slate-500 mb-1">Your response</p>
                          <p className="text-sm leading-relaxed text-slate-300">{item.transcript || item.candidateAnswerText || 'No transcript available for this answer.'}</p>
                        </div>
                        {item.aiFeedback && <p className="text-sm text-slate-400"><span className="text-slate-300 font-medium">Feedback: </span>{item.aiFeedback}</p>}
                      </article>
                    )) : (
                      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">No question-level review is available for this interview.</div>
                    )}
                  </section>

                  <p className="text-xs text-slate-500">AI feedback is guidance based on your recorded responses. Recruiters review the full application and make hiring decisions.</p>
                </>
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
