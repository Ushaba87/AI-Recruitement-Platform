'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { Code2, Eye, Loader2, Plus } from 'lucide-react';

export default function RecruiterInterviewsPage() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [roundInviteBusyId, setRoundInviteBusyId] = useState<string | null>(null);
  const [roundInviteMessage, setRoundInviteMessage] = useState('');

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  const loadInterviews = () => {
    fetch('/api/interviews')
      .then((res) => res.json())
      .then((d) => {
        if (d.interviews) setInterviews(d.interviews);
      });
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadInterviews();
  }, []);

  const handleCreateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/interviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Technical AI Screening Assessment',
        type: 'REAL',
        totalQuestions: 5,
        difficulty: 'MEDIUM',
      }),
    });

    if (res.ok) {
      setIsModalOpen(false);
      loadInterviews();
    }
  };

  const handleCodingRoundInvite = async (interviewId: string) => {
    setRoundInviteBusyId(interviewId);
    setRoundInviteMessage('');
    try {
      const response = await fetch(`/api/interviews/${interviewId}/coding-round`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not create the technical coding round.');
      setRoundInviteMessage(data.message || 'Technical coding round added to the candidate dashboard.');
      loadInterviews();
    } catch (error) {
      setRoundInviteMessage(error instanceof Error ? error.message : 'Could not create the technical coding round.');
    } finally {
      setRoundInviteBusyId(null);
    }
  };

  const isCodingRound = (title?: string) => {
    const normalizedTitle = String(title || '').toLowerCase();
    return normalizedTitle.includes('technical coding interview') && normalizedTitle.includes('[round 2]');
  };

  const columns = [
    { header: 'Interview Session Title', accessor: 'title' as const },
    {
      header: 'Candidate Name',
      accessor: (row: any) => row.candidate?.name || 'Unassigned Candidate',
    },
    {
      header: 'Difficulty Level',
      accessor: (row: any) => (
        <Badge variant={row.current_difficulty === 'HARD' ? 'warning' : 'primary'}>
          {row.current_difficulty || 'MEDIUM'}
        </Badge>
      ),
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
      header: 'Status',
      accessor: (row: any) => (
        <Badge variant={row.status === 'COMPLETED' ? 'success' : 'warning'}>{row.status}</Badge>
      ),
    },
    {
      header: 'Review & Next Round',
      accessor: (row: any) => {
        const isCompletedTheoryRound = row.type === 'REAL' && row.status === 'COMPLETED' && !isCodingRound(row.title);
        const codingRound = row.application_id
          ? interviews.find((item) => item.application_id === row.application_id && isCodingRound(item.title))
          : null;
        const canInviteToCodingRound = isCompletedTheoryRound && row.application?.status === 'SHORTLISTED' && !codingRound;

        return (
          <div className="flex min-w-48 flex-col items-start gap-2">
            <Link
              href={`/recruiter/interviews/${row.id}/report`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-indigo-500 hover:bg-slate-800"
            >
              <Eye className="h-3.5 w-3.5" />
              Review report
            </Link>
            {canInviteToCodingRound ? (
              <button
                type="button"
                onClick={() => handleCodingRoundInvite(row.id)}
                disabled={roundInviteBusyId === row.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {roundInviteBusyId === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Code2 className="h-3.5 w-3.5" />}
                Invite to Round 2
              </button>
            ) : codingRound ? (
              <span className="text-[10px] font-semibold text-indigo-300">Round 2: {codingRound.status}</span>
            ) : isCompletedTheoryRound && row.application?.status !== 'SHORTLISTED' ? (
              <span className="text-[10px] text-slate-500">Shortlist to unlock Round 2</span>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Scheduled AI Interviews</h2>
              <p className="text-xs text-slate-400 mt-1">
                Schedule candidate AI technical interviews, set adaptive parameters, and monitor completion.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Schedule Interview Invite
            </button>
          </div>

          {roundInviteMessage && (
            <div role="status" className="rounded-xl border border-indigo-800/60 bg-indigo-950/30 p-3 text-xs text-indigo-200">
              {roundInviteMessage}
            </div>
          )}

          <DataTable columns={columns} data={interviews} searchPlaceholder="Search interviews..." />

          {/* Schedule Modal */}
          <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Schedule AI Technical Assessment">
            <form onSubmit={handleCreateInterview} className="space-y-4">
              <p className="text-xs text-slate-400">
                Generate an automated AI Interview invitation for candidates. The platform will automatically structure initial questions and adapt difficulty based on response depth.
              </p>
              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg"
              >
                Create & Send Interview Invitation
              </button>
            </form>
          </Modal>
        </main>
      </div>
    </div>
  );
}
