'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { FileText, Play } from 'lucide-react';

export default function CandidateInterviewsPage() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: '',
    role: 'CANDIDATE' as const,
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });

    fetch('/api/interviews')
      .then((res) => res.json())
      .then((d) => {
        if (d.interviews) setInterviews(d.interviews);
      });
  }, []);

  const columns = [
    { header: 'Interview Title', accessor: 'title' as const },
    {
      header: 'Type',
      accessor: (row: any) => (
        <Badge variant={row.type === 'REAL' ? 'primary' : 'secondary'}>{row.type}</Badge>
      ),
    },
    {
      header: 'Adaptive Difficulty',
      accessor: (row: any) => row.current_difficulty || 'MEDIUM',
    },
    {
      header: 'Overall Score',
      accessor: (row: any) =>
        row.score?.overall_score != null ? (
          <span className="font-bold text-emerald-400">{row.score.overall_score}/100</span>
        ) : row.status === 'COMPLETED' && row.scoreAvailability === 'UNAVAILABLE' ? (
          <span className="text-amber-300" title="No reliable evaluator score was generated for this interview.">Not available</span>
        ) : (
          'Pending'
        ),
    },
    {
      header: 'Status & Action',
      accessor: (row: any) => row.status !== 'COMPLETED' && row.expires_at && new Date(row.expires_at).getTime() < Date.now() ? (
        <span
          className="px-3 py-1 rounded text-xs font-semibold border border-amber-800/60 bg-amber-950/30 text-amber-300"
          title="Ask the recruiter to resend this expired invitation."
        >
          Invitation Expired
        </span>
      ) : (
        <Link
          href={row.status === 'COMPLETED' ? `/candidate/interviews/${row.id}/review` : `/candidate/interviews/${row.id}`}
          className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1.5 transition shadow"
        >
          {row.status === 'COMPLETED' ? <FileText className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
          {row.status === 'COMPLETED' ? 'Performance Review' : 'Join Interview'}
        </Link>
      ),
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">My Interview Sessions</h2>
            <p className="text-xs text-slate-400 mt-1">
              Join scheduled recruiter interviews or take practice mock assessments with live camera proctoring.
            </p>
          </div>

          <DataTable columns={columns} data={interviews} searchPlaceholder="Search my interviews..." />
        </main>
      </div>
    </div>
  );
}
