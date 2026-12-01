'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import { Briefcase, MapPin, DollarSign, Target, CheckCircle2, Search, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { formatSalaryRange } from '@/lib/jobs/salary';

export default function CandidateJobsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string; profileRequired?: boolean } | null>(null);
  const [profileIncomplete, setProfileIncomplete] = useState(true);
  const [profileStatusLoaded, setProfileStatusLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: '',
    role: 'CANDIDATE' as const,
  });

  const loadJobs = () => {
    fetch('/api/jobs')
      .then((res) => res.json())
      .then((d) => {
        if (d.jobs) setJobs(d.jobs);
      })
      .catch((err) => console.error('Failed to load jobs:', err));
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });

    fetch('/api/candidate/profile?dashboard=1')
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        setProfileIncomplete(!data || Boolean(data.incomplete));
        setProfileStatusLoaded(true);
      })
      .catch(() => {
        setProfileIncomplete(true);
        setProfileStatusLoaded(true);
      });

    loadJobs();
  }, []);

  const handleApply = async (job: any) => {
    setApplyingId(job.id);
    setNotification(null);

    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setProfileIncomplete(false);
        setNotification({
          type: 'success',
          message: data.message || `Application submitted successfully for ${job.title}! Recruiter will review your profile.`,
        });

        // Update local job state with new application
        setJobs((prevJobs) =>
          prevJobs.map((j) =>
            j.id === job.id
              ? {
                  ...j,
                  applications: data.application ? [data.application] : j.applications,
                }
              : j
          )
        );
      } else {
        if (data.code === 'PROFILE_INCOMPLETE') setProfileIncomplete(true);
        setNotification({
          type: 'error',
          message: data.error || 'Failed to submit application. Please try again.',
          profileRequired: data.code === 'PROFILE_INCOMPLETE',
        });
      }
    } catch (e) {
      console.warn('Job application request could not reach the server:', e);
      setNotification({
        type: 'error',
        message: 'The application service could not be reached. Check that the project server is running, then try again.',
      });
    } finally {
      setApplyingId(null);
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const term = searchTerm.toLowerCase();
    return (
      job.title?.toLowerCase().includes(term) ||
      job.department?.toLowerCase().includes(term) ||
      job.organization?.name?.toLowerCase().includes(term) ||
      job.required_skills?.toLowerCase().includes(term) ||
      job.location?.toLowerCase().includes(term)
    );
  });

  const applicationStatusLabel = (status?: string) => {
    const labels: Record<string, string> = {
      APPLIED: 'Applied',
      UNDER_REVIEW: 'Under review',
      SHORTLISTED: 'Shortlisted',
      INTERVIEW_INVITED: 'Interview invited',
      INTERVIEW_STARTED: 'Interview in progress',
      INTERVIEW_COMPLETED: 'Interview completed',
      SELECTED: 'Selected',
      HIRED: 'Hired',
      REJECTED: 'Not selected',
    };
    return status ? labels[status] || status.replaceAll('_', ' ') : 'Applied';
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Available Job Requisitions</h2>
              <p className="text-xs text-slate-400 mt-1">
                Explore open positions and apply. Complete your profile and add a readable resume to apply and receive interview invitations.
              </p>
            </div>

            {/* Live Search */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search jobs, skills, companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {profileStatusLoaded && profileIncomplete && (
            <div className="p-4 rounded-xl border border-amber-700/50 bg-amber-950/30 text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Please complete your candidate profile and upload a readable resume before applying or attending an interview.</span>
              </div>
              <Link href="/candidate/setup" className="shrink-0 rounded-lg bg-amber-500/15 px-3 py-2 font-semibold text-amber-200 hover:bg-amber-500/25">
                Complete Profile
              </Link>
            </div>
          )}

          {/* Success / Error Notification */}
          {notification && (
            <div
              className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium animate-fadeIn ${
                notification.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {notification.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{notification.message}</span>
                {notification.profileRequired && (
                  <Link href="/candidate/setup" className="ml-2 font-bold underline underline-offset-2 hover:text-white">
                    Complete Profile
                  </Link>
                )}
              </div>
              <button
                onClick={() => setNotification(null)}
                className="text-slate-400 hover:text-white text-xs ml-4"
              >
                ✕
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredJobs.length === 0 ? (
              <div className="col-span-full bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-xs">
                No job requisitions found matching your search.
              </div>
            ) : (
              filteredJobs.map((job) => {
                const userApp = job.applications && job.applications.length > 0 ? job.applications[0] : null;
                const isApplied = !!userApp;
                const matchScore = userApp?.match_score ?? job.matchScore;

                return (
                  <div
                    key={job.id}
                    className={`bg-slate-900 border rounded-2xl p-6 space-y-4 shadow-xl transition flex flex-col justify-between ${
                      isApplied ? 'border-indigo-500/30 bg-slate-900/90' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-white leading-snug">{job.title}</h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {job.department} • <span className="text-indigo-400 font-semibold">{job.organization?.name || 'InterviewAI Corp'}</span>
                          </p>
                        </div>
                        {!profileStatusLoaded ? (
                          <Badge variant="secondary">Checking resume</Badge>
                        ) : profileIncomplete ? (
                          <Badge variant="secondary">Complete profile for match</Badge>
                        ) : matchScore != null ? (
                          <Badge variant="success">
                            {Math.round(matchScore)}% Match
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Open Role</Badge>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                        {job.description}
                      </p>

                      <div className="flex flex-wrap gap-2 text-xs text-slate-400 pt-1">
                        <span className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                          {job.location}
                        </span>
                        <span className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                          <Briefcase className="w-3.5 h-3.5 text-purple-400" />
                          {job.experience_req}
                        </span>
                        <span className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                          {formatSalaryRange(job.salary_range)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-[11px] text-slate-400 truncate block">
                          Skills: <span className="text-slate-300 font-medium">{job.required_skills}</span>
                        </span>
                      </div>

                      {isApplied ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {applicationStatusLabel(userApp.status)}
                          </span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleApply(job)}
                          disabled={applyingId === job.id}
                          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-1.5 shrink-0"
                        >
                          {applyingId === job.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Apply Now</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
