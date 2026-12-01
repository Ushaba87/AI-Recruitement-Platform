'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';

export default function AdminCandidatesPage() {
  const [candidates, setCandidates] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  const loadCandidates = () => {
    fetch('/api/candidates?view=registry')
      .then((res) => res.json())
      .then((d) => {
        if (d.candidates) setCandidates(d.candidates);
      });
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadCandidates();
  }, []);

  const columns = [
    { header: 'Candidate Name', accessor: 'name' as const },
    { header: 'Email Address', accessor: 'email' as const },
    {
      header: 'Education / Degree',
      accessor: (row: any) => row.candidate_profile?.education || 'Master of Computer Applications (MCA)',
    },
    {
      header: 'Interviews Taken',
      accessor: (row: any) => row.interviewCount || 0,
    },
    {
      header: 'Latest Score',
      accessor: (row: any) => {
        const score = row.interviews?.[0]?.score?.overall_score;
        return score ? <span className="font-bold text-indigo-400">{score}/100</span> : 'N/A';
      },
    },
    {
      header: 'Account Status',
      accessor: (row: any) => (
        <Badge variant={row.is_active ? 'success' : 'warning'}>
          {row.is_active ? 'Approved' : 'Pending Approval'}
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
            <h2 className="text-xl font-bold text-white">Candidate Registry</h2>
            <p className="text-xs text-slate-400 mt-1">
              View all registered candidates, interview score histories, and account status approvals.
            </p>
          </div>
          <DataTable columns={columns} data={candidates} searchPlaceholder="Search candidates..." />
        </main>
      </div>
    </div>
  );
}
