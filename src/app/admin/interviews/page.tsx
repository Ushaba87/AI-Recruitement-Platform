'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';

export default function AdminInterviewsPage() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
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
      header: 'Candidate',
      accessor: (row: any) => row.candidate?.name || 'Unassigned Candidate',
    },
    {
      header: 'Type / Role',
      accessor: (row: any) => row.type || 'REAL',
    },
    {
      header: 'Difficulty',
      accessor: (row: any) => (
        <Badge variant={row.current_difficulty === 'HARD' || row.current_difficulty === 'EXPERT' ? 'warning' : 'primary'}>
          {row.current_difficulty || 'MEDIUM'}
        </Badge>
      ),
    },
    {
      header: 'Overall Score',
      accessor: (row: any) => (
        <span className="font-bold text-emerald-400">
          {row.score?.overall_score ? `${row.score.overall_score}/100` : 'Pending'}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: (row: any) => (
        <Badge variant={row.status === 'COMPLETED' ? 'success' : 'warning'}>
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">All Platform Interviews</h2>
            <p className="text-xs text-slate-400 mt-1">
              Global log of scheduled, in-progress, and completed real and practice interview sessions.
            </p>
          </div>
          <DataTable columns={columns} data={interviews} searchPlaceholder="Search interviews..." />
        </main>
      </div>
    </div>
  );
}
