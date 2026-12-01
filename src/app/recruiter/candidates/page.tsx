'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { UserCheck, CheckCircle2, XCircle, ChevronRight, FileText, Award, Eye, Loader2, Code2 } from 'lucide-react';

const isCodingRoundTitle = (title?: string) => {
  const normalizedTitle = String(title || '').toLowerCase();
  return normalizedTitle.includes('technical coding interview') && normalizedTitle.includes('[round 2]');
};

export default function RecruiterCandidatesPage() {
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedCand, setSelectedCand] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeLoadError, setResumeLoadError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [codingRoundBusy, setCodingRoundBusy] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState('');

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  const loadCandidates = async () => {
    try {
      const res = await fetch('/api/candidates', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.candidates) setCandidates(data.candidates);
    } catch (error) {
      console.error('Could not refresh candidates:', error);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadCandidates();
  }, []);

  const openReviewModal = async (cand: any) => {
    setSelectedCand(cand);
    setWorkflowMessage('');
    setResumeLoadError('');
    setIsModalOpen(true);
    setResumeLoading(true);
    try {
      const response = await fetch(`/api/resumes/${cand.id}`);
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Could not load this candidate’s resume.');
      }
      const data = await response.json();
      setSelectedCand((current: any) => current?.id === cand.id
        ? { ...current, resume: data.resume || null }
        : current);
    } catch (error) {
      setResumeLoadError(error instanceof Error ? error.message : 'Could not load this candidate’s resume.');
    } finally {
      setResumeLoading(false);
    }
  };

  const handleShortlist = async () => {
    const applicationId = selectedCand?.applications?.[0]?.id;
    if (!applicationId) {
      alert('This candidate does not have an application to shortlist.');
      return;
    }

    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/applications/${applicationId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'SHORTLISTED', reason: 'Candidate shortlisted by recruiter' }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to shortlist candidate.');
        return;
      }

      await loadCandidates();
      setSelectedCand((current: any) => current ? {
        ...current,
        applications: current.applications?.map((application: any) =>
          application.id === applicationId ? { ...application, status: 'SHORTLISTED' } : application
        ),
      } : current);
      setWorkflowMessage('Candidate shortlisted and notified. You can now invite them to the technical coding round.');
    } catch (error) {
      console.error('Error shortlisting candidate:', error);
      alert('Could not shortlist candidate. Please try again.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCodingRoundInvite = async () => {
    const applicationId = selectedCand?.applications?.[0]?.id;
    const firstRound = selectedCand?.interviews?.find((interview: any) =>
      interview.application_id === applicationId &&
      interview.type === 'REAL' &&
      interview.status === 'COMPLETED' &&
      !isCodingRoundTitle(interview.title)
    );
    if (!firstRound) {
      setWorkflowMessage('A completed first-round theory interview is required before inviting a candidate to Round 2.');
      return;
    }

    setCodingRoundBusy(true);
    setWorkflowMessage('');
    try {
      const response = await fetch(`/api/interviews/${firstRound.id}/coding-round`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not create the technical coding round.');

      const targetApplicationId = selectedCand.applications[0].id;
      await loadCandidates();
      setSelectedCand((current: any) => current ? {
        ...current,
        applications: current.applications?.map((application: any) =>
          application.id === targetApplicationId ? { ...application, status: 'INTERVIEW_INVITED' } : application
        ),
      } : current);
      setWorkflowMessage(data.message || 'Technical coding round invitation added to the candidate dashboard.');
    } catch (error) {
      setWorkflowMessage(error instanceof Error ? error.message : 'Could not create the technical coding round.');
    } finally {
      setCodingRoundBusy(false);
    }
  };

  const columns = [
    { header: 'Candidate Name', accessor: 'name' as const },
    { header: 'Email', accessor: 'email' as const },
    {
      header: 'Resume Match',
      accessor: (row: any) => {
        const match = row.applications?.[0]?.match_score;
        return match != null ? <span className="font-bold text-emerald-400">{Math.round(match)}% Match</span> : <span className="text-slate-500 font-medium">Pending</span>;
      },
    },
    {
      header: 'AI Interview Score',
      accessor: (row: any) => {
        const latestInterview = row.interviews?.[0];
        const score = latestInterview?.score?.overall_score ?? latestInterview?.overall_score;
        return score != null
          ? <span className="font-bold text-indigo-400">{score}/100</span>
          : <span className="text-slate-500 font-medium">{latestInterview?.status === 'COMPLETED' ? 'Not available' : 'Pending'}</span>;
      },
    },
    {
      header: 'Pipeline Stage',
      accessor: (row: any) => <Badge variant="primary">{row.applications?.[0]?.status || 'Applied'}</Badge>,
    },
    {
      header: 'Review Actions',
      accessor: (row: any) => (
        <button
          onClick={() => openReviewModal(row)}
          className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1 transition shadow"
        >
          <Eye className="w-3.5 h-3.5" />
          Review Candidate
        </button>
      ),
    },
  ];

  const selectedApplication = selectedCand?.applications?.[0] || null;
  const selectedApplicationInterviews = selectedApplication
    ? (selectedCand?.interviews || []).filter((interview: any) => interview.application_id === selectedApplication.id)
    : [];
  const completedTheoryInterview = selectedApplicationInterviews.find((interview: any) =>
    interview.type === 'REAL' && interview.status === 'COMPLETED' && !isCodingRoundTitle(interview.title)
  );
  const existingCodingRound = selectedApplicationInterviews.find((interview: any) => isCodingRoundTitle(interview.title));

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Candidate Hiring Review</h2>
            <p className="text-xs text-slate-400 mt-1">
              Review AI-generated interview transcripts, scorecards, resume match details, and advance pipeline stages.
            </p>
          </div>

          <DataTable columns={columns} data={candidates} searchPlaceholder="Search applicants..." />

          {/* Detailed Candidate Review Modal */}
          {selectedCand && (
            <Modal
              isOpen={isModalOpen}
              onClose={() => setIsModalOpen(false)}
              title={`Candidate Evaluation: ${selectedCand.name}`}
            >
              <div className="space-y-4 text-xs">
                {/* Score Header */}
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div>
                    <span className="text-slate-500 block">Overall Score</span>
                    <span className="text-base font-bold text-emerald-400">
                      {selectedCand.interviews?.[0]?.score?.overall_score != null
                        ? `${selectedCand.interviews[0].score.overall_score}/100`
                        : selectedCand.interviews?.[0]?.status === 'COMPLETED'
                          ? 'Not available'
                          : 'Not evaluated'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Technical</span>
                    <span className="text-base font-bold text-indigo-400">
                      {selectedCand.interviews?.[0]?.score?.technical_score != null
                        ? `${selectedCand.interviews[0].score.technical_score}/100`
                        : selectedCand.interviews?.[0]?.status === 'COMPLETED'
                          ? 'Not available'
                          : 'Not evaluated'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Communication</span>
                    <span className="text-base font-bold text-purple-400">
                      {selectedCand.interviews?.[0]?.score?.communication_score != null
                        ? `${selectedCand.interviews[0].score.communication_score}/100`
                        : selectedCand.interviews?.[0]?.status === 'COMPLETED'
                          ? 'Not available'
                          : 'Not evaluated'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Eye Contact</span>
                    <span className="text-base font-bold text-cyan-400">
                      {selectedCand.interviews?.[0]?.score?.eye_contact_score != null
                        ? `${selectedCand.interviews[0].score.eye_contact_score}%`
                        : 'Not evaluated'}
                    </span>
                  </div>
                </div>

                <section className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-white flex items-center gap-1.5"><FileText className="h-4 w-4 text-indigo-400" />Candidate Resume & Skills</h4>
                      <p className="mt-1 text-slate-500">Latest resume uploaded by {selectedCand.name}.</p>
                    </div>
                    {selectedCand.resume?.id && selectedCand.resume.file_path !== 'text' && (
                      <a href={`/api/resumes/${selectedCand.resume.id}/file`} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-slate-700 px-3 py-2 font-semibold text-indigo-300 hover:bg-slate-900">Open resume</a>
                    )}
                  </div>
                  {resumeLoading ? (
                    <p className="text-slate-400">Loading resume details…</p>
                  ) : resumeLoadError ? (
                    <p role="alert" className="text-amber-300">{resumeLoadError}</p>
                  ) : selectedCand.resume?.id ? (
                    <>
                      {selectedCand.resume.skills?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedCand.resume.skills.map((skill: any) => <span key={skill.id || skill.skill_name} className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200">{skill.skill_name}</span>)}
                        </div>
                      ) : <p className="text-slate-400">No resume skills have been extracted yet.</p>}
                      {selectedCand.resume.extracted_text ? (
                        <details className="group">
                          <summary className="cursor-pointer font-semibold text-slate-300 hover:text-white">View extracted resume text</summary>
                          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900 p-3 text-[11px] leading-5 text-slate-300">{selectedCand.resume.extracted_text.slice(0, 8000)}{selectedCand.resume.extracted_text.length > 8000 ? '\n\n… Resume preview shortened.' : ''}</pre>
                        </details>
                      ) : <p className="text-slate-400">Resume text is not available.</p>}
                    </>
                  ) : <p className="text-slate-400">This candidate has not uploaded a resume yet.</p>}
                </section>

                {/* AI Feedback Summary */}
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                  <h4 className="font-bold text-white flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-400" />
                    Interview Evaluation Summary
                  </h4>
                  <p className="text-slate-300 leading-relaxed font-mono">
                    {selectedCand.interviews?.[0]?.score?.summary_feedback ||
                      'Evaluation summary pending or not available.'}
                  </p>
                </div>

                {/* Decision / Action Buttons */}
                <div className="pt-2 space-y-2">
                  {workflowMessage && (
                    <div role="status" className="rounded-lg border border-indigo-800/60 bg-indigo-950/30 p-3 text-indigo-200">
                      {workflowMessage}
                    </div>
                  )}
                  {selectedCand.applications?.[0]?.job?.id &&
                    (!selectedCand.interviews || selectedCand.interviews.length === 0) && (
                      <button
                        onClick={async () => {
                          const jobId = selectedCand.applications[0].job.id;
                          const res = await fetch(`/api/jobs/${jobId}/invite`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ candidateId: selectedCand.id }),
                          });
                          if (res.ok) {
                            const data = await res.json();
                            alert(data.message || `Interview invitation created for ${selectedCand.name}.`);
                            loadCandidates();
                            setIsModalOpen(false);
                          } else {
                            const d = await res.json();
                            alert(d.error || 'Failed to send invite.');
                          }
                        }}
                        className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl font-bold text-xs transition shadow flex items-center justify-center gap-2"
                      >
                        <Award className="w-4 h-4" />
                        Send AI Interview Link to Candidate
                      </button>
                    )}

                  {selectedApplication?.status === 'SHORTLISTED' && completedTheoryInterview && !existingCodingRound && (
                    <button
                      onClick={handleCodingRoundInvite}
                      disabled={codingRoundBusy}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 text-white rounded-xl font-bold text-xs transition shadow flex items-center justify-center gap-2"
                    >
                      {codingRoundBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code2 className="w-4 h-4" />}
                      Invite to Technical Coding Round (Round 2)
                    </button>
                  )}
                  {existingCodingRound && (
                    <div className="rounded-lg border border-indigo-800/60 bg-indigo-950/30 p-3 text-indigo-200">
                      Technical coding Round 2: {existingCodingRound.status}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleShortlist}
                      disabled={updatingStatus || selectedCand.applications?.[0]?.status === 'SHORTLISTED'}
                      className="py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-xl font-bold text-xs transition shadow flex items-center justify-center gap-2"
                    >
                      {updatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      {selectedCand.applications?.[0]?.status === 'SHORTLISTED' ? 'Candidate Shortlisted' : 'Shortlist Candidate'}
                    </button>
                    <button
                      onClick={() => {
                        alert(`${selectedCand.name} status set to Rejected.`);
                        setIsModalOpen(false);
                      }}
                      className="py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-600/30 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Application
                    </button>
                  </div>
                </div>
              </div>
            </Modal>
          )}
        </main>
      </div>
    </div>
  );
}
