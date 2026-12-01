'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { Plus, Users, Send, CheckCircle2, Copy, Check, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { formatSalaryRange } from '@/lib/jobs/salary';

export default function RecruiterJobsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);
  const [isApplicantsModalOpen, setIsApplicantsModalOpen] = useState(false);
  const [isApplicantsLoading, setIsApplicantsLoading] = useState(false);
  const [applicantsError, setApplicantsError] = useState<string | null>(null);
  const [invitingCandId, setInvitingCandId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    department: 'Core Engineering',
    location: 'Remote',
    employment_type: 'FULL_TIME',
    experience_req: '',
    salary_range: '',
    description: '',
    responsibilities: '',
    required_skills: 'React, Node.js, PostgreSQL, TypeScript',
    preferred_skills: 'AWS, Docker',
  });

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  const loadJobs = useCallback(() => {
    fetch('/api/jobs?view=management')
      .then((res) => res.json())
      .then((d) => {
        if (d.jobs) setJobs(d.jobs);
      });
  }, []);

  const loadApplicants = async (jobId: string) => {
    setIsApplicantsLoading(true);
    setApplicantsError(null);
    try {
      const response = await fetch(`/api/jobs/${jobId}?view=applicants`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load applicants.');
      setSelectedJob((current: any) => current?.id === jobId ? data.job : current);
    } catch (error) {
      setApplicantsError(error instanceof Error ? error.message : 'Could not load applicants.');
    } finally {
      setIsApplicantsLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadJobs();
  }, [loadJobs]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });

    if (res.ok) {
      setIsModalOpen(false);
      setFormData({
        title: '',
        department: 'Core Engineering',
        location: 'Remote',
        employment_type: 'FULL_TIME',
        experience_req: '',
        salary_range: '',
        description: '',
        responsibilities: '',
        required_skills: 'React, Node.js, PostgreSQL, TypeScript',
        preferred_skills: 'AWS, Docker',
      });
      loadJobs();
    }
  };

  const handleSendInterviewLink = async (jobId: string, candidateId: string, candidateName: string) => {
    setInvitingCandId(candidateId);
    setActionMessage(null);

    try {
      const res = await fetch(`/api/jobs/${jobId}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId }),
      });

      const data = await res.json();

      if (res.ok) {
        setActionMessage(data.message || `AI interview invitation created for ${candidateName}.`);
        loadJobs();
        if (selectedJob?.id === jobId) loadApplicants(jobId);
      } else {
        alert(data.error || 'Failed to send interview invitation.');
      }
    } catch (err) {
      console.error('Error sending invite:', err);
      alert('Error sending interview link.');
    } finally {
      setInvitingCandId(null);
    }
  };

  const handleCopy = (link: string) => {
    const fullUrl = `${window.location.origin}${link}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedLink(link);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const openApplicantsModal = (job: any) => {
    setSelectedJob(job);
    setActionMessage(null);
    setApplicantsError(null);
    setIsApplicantsModalOpen(true);
    loadApplicants(job.id);
  };

  const columns = [
    { header: 'Job Title', accessor: 'title' as const },
    { header: 'Department', accessor: 'department' as const },
    { header: 'Experience Req.', accessor: 'experience_req' as const },
    {
      header: 'Required Skills',
      accessor: (row: any) => (
        <span className="text-xs text-slate-300 font-medium truncate max-w-xs block">
          {row.required_skills}
        </span>
      ),
    },
    {
      header: 'Applicants',
      accessor: (row: any) => {
        const count = row.applicationCount || 0;
        return (
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
            count > 0 ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-slate-800 text-slate-400'
          }`}>
            {count} {count === 1 ? 'Applicant' : 'Applicants'}
          </span>
        );
      },
    },
    {
      header: 'Status',
      accessor: (row: any) => (
        <Badge variant={row.status === 'OPEN' ? 'success' : 'secondary'}>{row.status}</Badge>
      ),
    },
    {
      header: 'Manage Candidates',
      accessor: (row: any) => (
        <button
          onClick={() => openApplicantsModal(row)}
          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-1.5"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Applicants ({row.applicationCount || 0})</span>
        </button>
      ),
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
              <h2 className="text-xl font-bold text-white tracking-tight">Job Requisitions & Candidates</h2>
              <p className="text-xs text-slate-400 mt-1">
                Manage job requisitions, view applicants in real time, and dispatch AI interview assessment links.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Post New Job
            </button>
          </div>

          <DataTable columns={columns} data={jobs} searchPlaceholder="Search jobs..." />

          {/* Job Applicants Drawer/Modal */}
          {selectedJob && (
            <Modal
              isOpen={isApplicantsModalOpen}
              onClose={() => setIsApplicantsModalOpen(false)}
              title={`Applicants for: ${selectedJob.title}`}
            >
              <div className="space-y-4">
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Department: <strong className="text-slate-200">{selectedJob.department}</strong></span>
                    <span>Location: <strong className="text-slate-200">{selectedJob.location}</strong></span>
                    <span>Salary: <strong className="text-slate-200">{formatSalaryRange(selectedJob.salary_range)}</strong></span>
                  </div>
                  <p className="text-slate-400 pt-1">
                    Required Skills: <span className="text-indigo-400 font-medium">{selectedJob.required_skills}</span>
                  </p>
                </div>

                {actionMessage && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{actionMessage}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Candidate Applications ({selectedJob.applicationCount ?? selectedJob.applications?.length ?? 0})
                  </h4>

                  {isApplicantsLoading ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading applicants and interview summaries…
                    </div>
                  ) : applicantsError ? (
                    <p role="alert" className="rounded-lg border border-rose-900/60 bg-rose-950/30 p-3 text-xs text-rose-300">{applicantsError}</p>
                  ) : !selectedJob.applications || selectedJob.applications.length === 0 ? (
                    <div className="p-8 text-center bg-slate-950/60 rounded-xl border border-slate-800 text-slate-400 text-xs space-y-2">
                      <Users className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="font-semibold text-slate-300">No applicants yet for this role</p>
                      <p className="text-slate-500 max-w-sm mx-auto">
                        When candidates apply for this position from the candidate jobs portal, their profile and resume match score will appear here in real-time.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                      {selectedJob.applications.map((app: any) => {
                        const candidate = app.candidate;
                        const interviews = app.interviews || [];
                        const latestInterview = interviews[0];
                        const hasResumeMatch = typeof app.match_score === 'number' && Number.isFinite(app.match_score);
                        const isInvited = app.status === 'INTERVIEW_INVITED' || !!latestInterview;
                        const interviewLink = latestInterview ? `/candidate/interviews/${latestInterview.id}` : null;

                        return (
                          <div
                            key={app.id}
                            className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-700 transition"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                <h5 className="text-sm font-bold text-white">{candidate?.name || 'Candidate User'}</h5>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                                  hasResumeMatch
                                    ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/50'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700'
                                }`}>
                                  {hasResumeMatch ? `${Math.round(app.match_score)}% Resume Match` : 'Resume match pending'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400">{candidate?.email}</p>

                              <div className="flex items-center gap-2 pt-1">
                                <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                                  app.status === 'INTERVIEW_INVITED'
                                    ? 'bg-purple-950/50 text-purple-300 border border-purple-800/50'
                                    : app.status === 'INTERVIEW_COMPLETED' || app.status === 'COMPLETED'
                                    ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/50'
                                    : 'bg-indigo-950/50 text-indigo-300 border border-indigo-800/50'
                                }`}>
                                  Status: {app.status || 'APPLIED'}
                                </span>

                                {latestInterview?.score && (
                                  <span className="text-[11px] px-2 py-0.5 rounded font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800">
                                    Score: {latestInterview.score.overall_score}/100
                                  </span>
                                )}
                                {latestInterview?.status === 'COMPLETED' && !latestInterview.score && (
                                  <span className="text-[11px] px-2 py-0.5 rounded font-semibold bg-amber-950/50 text-amber-300 border border-amber-800/60" title="No reliable evaluator score was generated.">
                                    Score unavailable
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
                              {interviewLink && (
                                <button
                                  onClick={() => handleCopy(interviewLink)}
                                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-xs font-medium flex items-center gap-1.5 transition"
                                  title="Copy Interview Link"
                                >
                                  {copiedLink === interviewLink ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                      <span className="text-emerald-400">Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Copy Link</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {isInvited ? (
                                <span className="px-3 py-1.5 bg-purple-950/40 border border-purple-800/50 text-purple-300 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                                  <span>Interview Invited ✓</span>
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleSendInterviewLink(selectedJob.id, candidate.id, candidate.name)}
                                  disabled={invitingCandId === candidate.id}
                                  className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-1.5"
                                >
                                  {invitingCandId === candidate.id ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Dispatching...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>Send AI Interview Link</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </Modal>
          )}

          {/* Create Job Modal */}
          <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create New Job Posting">
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Job Title</label>
                <input
                  type="text"
                  required
                  placeholder="Senior React & Node.js Developer"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Location</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300" htmlFor="job-experience-req">
                  Required Experience
                </label>
                <input
                  id="job-experience-req"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g. Entry level, 0-2 years, or 3+ years"
                  value={formData.experience_req}
                  onChange={(e) => setFormData({ ...formData, experience_req: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Salary range <span className="font-normal text-slate-500">(optional)</span></label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="e.g. $70,000 - $90,000 per year"
                  value={formData.salary_range}
                  onChange={(e) => setFormData({ ...formData, salary_range: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Required Skills (Comma-separated)</label>
                <input
                  type="text"
                  required
                  value={formData.required_skills}
                  onChange={(e) => setFormData({ ...formData, required_skills: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Description</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the job responsibilities and technical expectations..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg"
              >
                Publish Job Requisition
              </button>
            </form>
          </Modal>
        </main>
      </div>
    </div>
  );
}
