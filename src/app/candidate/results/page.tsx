'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import { Award, CheckCircle2, AlertTriangle, FileText, FileX } from 'lucide-react';

export default function CandidateResultsPage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: '',
    role: 'CANDIDATE' as const,
  });

  const [scoreData, setScoreData] = useState<any>(null);
  const [interviewTitle, setInterviewTitle] = useState<string>('AI Video Assessment');
  const [communicationAssessed, setCommunicationAssessed] = useState(true);
  const [completedWithoutScore, setCompletedWithoutScore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessionAndResults();
  }, []);

  const fetchSessionAndResults = async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      let userId = '';
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user) {
          setCurrentUser(meData.user);
          userId = meData.user.id;
        }
      }

      const interviewsRes = await fetch('/api/interviews');
      if (interviewsRes.ok) {
        const d = await interviewsRes.json();
        const completedInterviews = (d.interviews || []).filter((i: any) => i.status === 'COMPLETED');
        const completed = completedInterviews.filter((i: any) => i.score);
        if (completed.length > 0) {
          const latest = completed[0];
          setInterviewTitle(latest.job?.title || latest.title || 'AI Video Assessment');
          setCommunicationAssessed(!String(latest.title || '').toLowerCase().includes('technical coding interview')
            || !String(latest.title || '').toLowerCase().includes('[round 2]'));
          setScoreData(latest.score);
        } else if (completedInterviews.length > 0) {
          setCompletedWithoutScore(true);
        }
      }
    } catch (e) {
      console.warn('Could not fetch candidate results:', e);
    } finally {
      setLoading(false);
    }
  };

  const strengthsList = scoreData?.strengths
    ? (typeof scoreData.strengths === 'string' ? scoreData.strengths.split(',') : scoreData.strengths).map((s: string) => s.trim()).filter(Boolean)
    : [];

  const improvementList = scoreData?.improvement_areas
    ? (typeof scoreData.improvement_areas === 'string' ? scoreData.improvement_areas.split(',') : scoreData.improvement_areas).map((s: string) => s.trim()).filter(Boolean)
    : [];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">AI Interview Evaluation Report</h2>
            <p className="text-xs text-slate-400 mt-1">
              Detailed evidence-based scoring breakdown across technical depth, communication, and problem solving.
            </p>
          </div>

          {!loading && !scoreData ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-4 max-w-xl mx-auto shadow-xl">
              <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                <FileX className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">
                {completedWithoutScore ? 'Reliable Interview Score Unavailable' : 'No Completed Evaluations Available'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {completedWithoutScore
                  ? 'Your interview responses were saved, but the evaluator did not produce a reliable score. Open the interview performance review to see your recorded answers and feedback status.'
                  : 'You have not completed any AI video interviews yet. Once you complete an assigned interview session, your evaluation report will appear here.'}
              </p>
            </div>
          ) : (
            scoreData && (
              <>
                {/* Overall Score Banner */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
                  <div className="space-y-2">
                    <Badge variant="success">Completed & Evaluated</Badge>
                    <h3 className="text-xl font-extrabold text-white">{interviewTitle}</h3>
                    <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
                      {scoreData.summary_feedback || 'Candidate interview successfully completed and evaluated.'}
                    </p>
                  </div>

                  <div className="w-28 h-28 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex flex-col items-center justify-center text-white shadow-xl shrink-0">
                    <span className="text-3xl font-extrabold">{scoreData.overall_score ?? 0}</span>
                    <span className="text-[10px] text-indigo-200 font-semibold uppercase">Overall Score</span>
                  </div>
                </div>

                {/* Detailed Score Breakdown Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl text-center">
                    <span className="text-xs text-slate-400 font-medium block">Technical</span>
                    <span className="text-xl font-bold text-indigo-400 mt-1 block">
                      {scoreData.technical_score != null ? `${scoreData.technical_score}/100` : 'Not available'}
                    </span>
                  </div>
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl text-center">
                    <span className="text-xs text-slate-400 font-medium block">{communicationAssessed ? 'Communication' : 'Communication (not assessed)'}</span>
                    <span className="text-xl font-bold text-purple-400 mt-1 block">
                      {!communicationAssessed ? 'Not assessed' : scoreData.communication_score != null ? `${scoreData.communication_score}/100` : 'Not available'}
                    </span>
                  </div>
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl text-center">
                    <span className="text-xs text-slate-400 font-medium block">Problem Solving</span>
                    <span className="text-xl font-bold text-emerald-400 mt-1 block">
                      {scoreData.problem_solving_score != null ? `${scoreData.problem_solving_score}/100` : 'Not available'}
                    </span>
                  </div>
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl text-center">
                    <span className="text-xs text-slate-400 font-medium block">Confidence</span>
                    <span className="text-xl font-bold text-amber-400 mt-1 block">
                      {scoreData.confidence_score != null ? `${scoreData.confidence_score}/100` : 'Not available'}
                    </span>
                  </div>
                </div>

                {/* Strengths & Improvement Areas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-xl">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Key Demonstrated Strengths
                    </h4>
                    {strengthsList.length > 0 ? (
                      <ul className="space-y-2 text-xs text-slate-300">
                        {strengthsList.map((str: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-emerald-400 font-bold">•</span>
                            <span>{str}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-500">No specific strengths recorded.</p>
                    )}
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-xl">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      Areas for Growth & Improvement
                    </h4>
                    {improvementList.length > 0 ? (
                      <ul className="space-y-2 text-xs text-slate-300">
                        {improvementList.map((area: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-amber-400 font-bold">•</span>
                            <span>{area}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-500">No specific improvement areas recorded.</p>
                    )}
                  </div>
                </div>
              </>
            )
          )}
        </main>
      </div>
    </div>
  );
}
