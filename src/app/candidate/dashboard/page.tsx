'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DashboardCard } from '@/components/common/DashboardCard';
import { Badge } from '@/components/common/Badge';
import { Video, Award, Sparkles, Briefcase, ArrowRight, Play, CheckCircle2, AlertCircle, FileText, User } from 'lucide-react';

export default function CandidateDashboardPage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: 'candidate@interviewai.local',
    role: 'CANDIDATE' as const,
  });

  const [candidateProfile, setCandidateProfile] = useState<any>(null);
  const [candidateResume, setCandidateResume] = useState<any>(null);
  const [parsedData, setParsedData] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [isIncomplete, setIsIncomplete] = useState(false);

  const [interviews, setInterviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessionAndProfile();
    fetchInterviews();
    const refreshDashboard = () => {
      fetchApplicationStatuses();
      fetchInterviews();
    };
    const interval = window.setInterval(refreshDashboard, 20000);
    window.addEventListener('focus', refreshDashboard);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshDashboard);
    };
  }, []);

  const fetchSessionAndProfile = async () => {
    try {
      const res = await fetch('/api/candidate/profile?dashboard=1');
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setCurrentUser(data.user);
        }
        if (data.incomplete || !data.resume) {
          setIsIncomplete(true);
        } else {
          setIsIncomplete(false);
          setCandidateProfile(data.profile);
          setCandidateResume(data.resume);
          setParsedData(data.parsedData);
        }
        setApplications(data.applications || []);
      } else {
        setIsIncomplete(true);
      }
    } catch (e) {
      console.warn('Could not fetch candidate profile:', e);
      setIsIncomplete(true);
    } finally {
      setLoading(false);
    }
  };

  const fetchInterviews = async () => {
    try {
      const res = await fetch('/api/interviews?view=dashboard');
      if (res.ok) {
        const data = await res.json();
        if (data.interviews) {
          setInterviews(data.interviews);
        }
      }
    } catch (e) {
      console.warn('Could not fetch candidate interviews:', e);
    }
  };

  const fetchApplicationStatuses = async () => {
    try {
      const res = await fetch('/api/candidate/profile?summary=1');
      if (!res.ok) return;
      const data = await res.json();
      if (data.user) setCurrentUser(data.user);
      if (Array.isArray(data.applications)) setApplications(data.applications);
    } catch (e) {
      console.warn('Could not refresh candidate application statuses:', e);
    }
  };

  const scheduledInterviews = interviews.filter(
    (i) => (i.status === 'SCHEDULED' || i.status === 'IN_PROGRESS' || i.status === 'SENT') && i.type === 'REAL'
  );
  const completedInterviews = interviews.filter((i) => i.status === 'COMPLETED');
  const practiceInterviews = interviews.filter((i) => i.type === 'PRACTICE');
  const applicationStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      APPLIED: 'Application received',
      UNDER_REVIEW: 'Under review',
      SHORTLISTED: 'Shortlisted',
      INTERVIEW_INVITED: 'Interview invited',
      INTERVIEW_STARTED: 'Interview in progress',
      INTERVIEW_COMPLETED: 'Interview completed',
      SELECTED: 'Selected',
      HIRED: 'Hired',
      REJECTED: 'Not selected',
    };
    return labels[status] || status.replaceAll('_', ' ');
  };
  const applicationStatusVariant = (status: string): 'success' | 'primary' | 'warning' | 'danger' | 'secondary' => {
    if (status === 'SELECTED' || status === 'HIRED') return 'success';
    if (status === 'SHORTLISTED') return 'primary';
    if (status === 'INTERVIEW_INVITED' || status === 'INTERVIEW_STARTED') return 'warning';
    if (status === 'REJECTED') return 'danger';
    return 'secondary';
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Welcome back, {currentUser.name}!
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Manage your candidate profile, review skills, and access your real-time AI video interview invitations.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/candidate/jobs"
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-2"
              >
                <Briefcase className="w-4 h-4 text-indigo-400" />
                <span>Explore Jobs</span>
              </Link>
              {isIncomplete && (
                <Link
                  href="/candidate/setup"
                  className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4" />
                  Complete Profile
                </Link>
              )}
              <Link
                href="/candidate/practice"
                className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Start Practice AI Interview
              </Link>
            </div>
          </div>

          {/* Profile Status Banner */}
          {isIncomplete && (
            <div className="bg-amber-950/30 border border-amber-800/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="warning">Profile Incomplete</Badge>
                  <span className="text-xs text-amber-200 font-semibold">Resume & Skills Required</span>
                </div>
                <p className="text-xs text-slate-300">
                  Upload your resume to complete your candidate profile and qualify for AI video interviews.
                </p>
              </div>
              <Link
                href="/candidate/setup"
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2 whitespace-nowrap"
              >
                <span>Upload Resume & Setup Profile</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard
              title="Upcoming Interviews"
              value={String(scheduledInterviews.length)}
              subtitle="Scheduled recruiter sessions"
              icon={<Video className="w-5 h-5 text-indigo-400" />}
            />
            <DashboardCard
              title="Completed Interviews"
              value={String(completedInterviews.length)}
              subtitle="Evaluated by AI Engine"
              icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            />
            <DashboardCard
              title="Practice Sessions"
              value={String(practiceInterviews.length)}
              subtitle="Mock interviews taken"
              icon={<Sparkles className="w-5 h-5 text-purple-400" />}
            />
            <DashboardCard
              title="Profile Status"
              value={isIncomplete ? 'Incomplete' : 'Complete'}
              subtitle={isIncomplete ? 'Resume required' : 'Database verified'}
              icon={<User className="w-5 h-5 text-amber-400" />}
            />
          </div>

          {applications.length > 0 && (
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-indigo-400" />
                    Your Job Applications
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Recruiter decisions and interview progress appear here.</p>
                </div>
                <Link href="/candidate/jobs" className="text-xs font-semibold text-indigo-300 hover:text-indigo-200">Browse jobs</Link>
              </div>
              <div className="divide-y divide-slate-800">
                {applications.map((application) => (
                  <div key={application.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{application.job?.title || 'Job application'}</p>
                      <p className="text-xs text-slate-400 mt-1">{application.job?.organization?.name || 'Recruiting team'}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[10px] text-slate-500">Updated {new Date(application.updated_at).toLocaleDateString()}</span>
                      <Badge variant={applicationStatusVariant(application.status)}>{applicationStatusLabel(application.status)}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Live Scheduled Interview Invitations */}
          {scheduledInterviews.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Video className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-base font-bold text-white">Your Scheduled AI Interviews & Invitations</h3>
                </div>
                <span className="text-xs text-slate-400">
                  {scheduledInterviews.length} {scheduledInterviews.length === 1 ? 'interview' : 'interviews'} ready
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {scheduledInterviews.map((interview) => (
                  <div
                    key={interview.id}
                    className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-purple-950/80 border border-indigo-700/50 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="primary">Interview Invitation</Badge>
                        <span className="text-xs text-emerald-400 font-semibold bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-800/50 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Ready to Take
                        </span>
                      </div>
                      <h4 className="text-lg font-bold text-white">
                        {interview.title || (interview.job?.title ? `AI Interview: ${interview.job.title}` : 'AI Interview')}
                      </h4>
                      <p className="text-xs text-slate-300">
                        Invited for <span className="text-indigo-300 font-semibold">{interview.job?.title || 'Software Role'}</span>
                        {interview.recruiter?.name && ` • Recruiter: ${interview.recruiter.name}`}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                        <span>Difficulty: <strong className="text-slate-200">{interview.current_difficulty || 'MEDIUM'}</strong></span>
                        <span>•</span>
                        <span>Questions: <strong className="text-slate-200">{interview.question_count || 5} Adaptive Questions</strong></span>
                        <span>•</span>
                        <span>Duration: <strong className="text-slate-200">{interview.duration_minutes || 30} mins</strong></span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-3">
                      <Link
                        href={`/candidate/interviews/${interview.id}`}
                        className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2 whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>Enter AI Interview Terminal</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
              <Badge variant="secondary">No Pending Scheduled Interviews</Badge>
              <h3 className="text-base font-bold text-white">Ready to Explore Jobs or Practice?</h3>
              <p className="text-xs text-slate-400 max-w-xl">
                Browse open job requisitions from partner companies to apply and receive real AI interview invitations, or start an instant practice session.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/candidate/jobs"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg"
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Browse Open Jobs & Apply</span>
                </Link>
                <Link
                  href="/candidate/practice"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition shadow"
                >
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>Start Practice Interview</span>
                </Link>
              </div>
            </div>
          )}

          {/* Extracted Skills & Background Summary */}
          {parsedData && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-400" />
                Verified Candidate Skills & Background
              </h3>
              <div className="space-y-2">
                <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">
                  Extracted Technical Skills ({parsedData.skills?.length || 0})
                </span>
                {Array.isArray(parsedData.skills) && parsedData.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {parsedData.skills.map((skill: string, idx: number) => (
                      <Badge key={idx} variant="primary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No skills listed</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
