'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { InterviewsTrendChart } from '@/components/charts/AnalyticsCharts';
import { TrendingUp, Award, Zap, FileX } from 'lucide-react';

export default function CandidatePerformancePage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: '',
    role: 'CANDIDATE' as const,
  });

  const [trendData, setTrendData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessionAndPerformance();
  }, []);

  const fetchSessionAndPerformance = async () => {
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

      if (userId) {
        const perfRes = await fetch(`/api/candidates/${userId}/performance`);
        if (perfRes.ok) {
          const perfData = await perfRes.json();
          if (perfData.timeline && perfData.timeline.length > 0) {
            const chartPoints = perfData.timeline
              .filter((t: any) => t.overallScore != null)
              .map((t: any) => ({
                month: t.session || t.date,
                count: Math.round(t.overallScore),
              }));
            setTrendData(chartPoints);
          }
        }
      }
    } catch (e) {
      console.warn('Could not fetch candidate performance analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-400" />
              Performance Analytics & Mastery Growth
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Track your interview score progress over practice sessions and real assessments.
            </p>
          </div>

          {!loading && trendData.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-4 max-w-xl mx-auto shadow-xl">
              <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                <FileX className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">No Interview Performance Records Found</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                As you complete AI video interviews, your score progression over time will be graphed here.
              </p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
                Interview Score Progression (Completed Assessments)
              </h3>
              <InterviewsTrendChart data={trendData} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
