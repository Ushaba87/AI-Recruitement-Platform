'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DashboardCard } from '@/components/common/DashboardCard';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { HiringPipelineChart } from '@/components/charts/AnalyticsCharts';
import {
  Briefcase,
  Users,
  CheckCircle2,
  Bot,
  ArrowRight,
  Plus,
  GitCompare,
  Video,
  BarChart3,
  User,
  Sparkles,
  Eye,
  Check,
  X,
  Target,
  FileText,
} from 'lucide-react';

export default function RecruiterDashboardPage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: 'recruiter@interviewai.local',
    role: 'RECRUITER' as const,
  });

  const [stats, setStats] = useState({
    openJobs: 0,
    totalCandidates: 0,
    completedInterviews: 0,
  });

  const [candidatesList, setCandidatesList] = useState<any[]>([]);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [jobCreating, setJobCreating] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [jobFormData, setJobFormData] = useState({
    title: '',
    department: 'Core Engineering',
    location: 'Remote',
    employment_type: 'FULL_TIME',
    experience_req: '',
    salary_range: '',
    description: '',
    responsibilities: '',
    required_skills: 'React, Node.js, TypeScript, PostgreSQL',
    preferred_skills: 'AWS, Next.js, Docker',
  });

  const [pipelineData, setPipelineData] = useState<any[]>([
    { stage: 'Applied', candidates: 0 },
    { stage: 'Interview Invited', candidates: 0 },
    { stage: 'Interview Completed', candidates: 0 },
    { stage: 'Shortlisted', candidates: 0 },
    { stage: 'Rejected', candidates: 0 },
  ]);

  const loadDashboardMetrics = async () => {
    try {
      const response = await fetch('/api/recruiter/dashboard');
      if (!response.ok) return;
      const data = await response.json();
      if (data.stats) setStats(data.stats);
      if (Array.isArray(data.candidates)) setCandidatesList(data.candidates);
      if (Array.isArray(data.pipelineData)) setPipelineData(data.pipelineData);
    } catch (e) {
      console.warn('Could not load recruiter dashboard metrics:', e);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      })
      .catch(() => {});

    loadDashboardMetrics();
  }, []);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setJobCreating(true);
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jobFormData),
      });

      if (res.ok) {
        setIsJobModalOpen(false);
        setJobFormData({
          title: '',
          department: 'Core Engineering',
          location: 'Remote',
          employment_type: 'FULL_TIME',
          experience_req: '',
          salary_range: '',
          description: '',
          responsibilities: '',
          required_skills: 'React, Node.js, TypeScript, PostgreSQL',
          preferred_skills: 'AWS, Next.js, Docker',
        });
        setSuccessBanner('Job Requisition published successfully!');
        setTimeout(() => setSuccessBanner(null), 3000);
        loadDashboardMetrics();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to create job');
      }
    } catch (e) {
      console.error(e);
      alert('Error creating job');
    } finally {
      setJobCreating(false);
    }
  };

  const handleSendDirectInvite = async (jobId: string, candidateId: string, candidateName: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId }),
      });
      if (res.ok) {
        setSuccessBanner(`Interview invitation sent to ${candidateName}! The link is now live on their candidate dashboard.`);
        setTimeout(() => setSuccessBanner(null), 4000);
        loadDashboardMetrics();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to send invite');
      }
    } catch (e) {
      console.error(e);
      alert('Error sending invite');
    }
  };

  const candidateColumns = [
    { header: 'Applicant', accessor: 'name' as const },
    {
      header: 'Applied Position',
      accessor: (row: any) => (
        <span className="text-xs text-indigo-300 font-medium">
          {row.applications?.[0]?.job?.title || 'Open Requisition'}
        </span>
      ),
    },
    {
      header: 'Resume Match',
      accessor: (row: any) => {
        const match = row.applications?.[0]?.match_score;
        return match != null ? (
          <span className="font-bold text-emerald-400">{Math.round(match)}%</span>
        ) : (
          <span className="text-slate-500">Pending</span>
        );
      },
    },
    {
      header: 'Interview Score',
      accessor: (row: any) => {
        const score = row.interviews?.[0]?.score?.overall_score ?? row.interviews?.[0]?.overall_score;
        return score != null ? (
          <span className="font-bold text-indigo-400">{score}/100</span>
        ) : (
          <span className="text-slate-500">Not Evaluated</span>
        );
      },
    },
    {
      header: 'Stage',
      accessor: (row: any) => (
        <Badge variant={row.applications?.[0]?.status === 'INTERVIEW_INVITED' ? 'warning' : 'primary'}>
          {row.applications?.[0]?.status || 'Applied'}
        </Badge>
      ),
    },
    {
      header: 'Interview Recording',
      accessor: (row: any) => {
        const interview = row.interviews?.[0];
        if (!interview?.hasVideoRecording && !interview?.hasAudioRecording) {
          return <span className="text-slate-500">Not available</span>;
        }
        return (
          <Link
            href={`/recruiter/interviews/${interview.id}/report#recordings`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-800/70 bg-indigo-950/30 px-2.5 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-900/50"
          >
            <Video className="h-3.5 w-3.5" />
            View recording
          </Link>
        );
      },
    },
    {
      header: 'Actions',
      accessor: (row: any) => {
        const app = row.applications?.[0];
        const isInvited = app?.status === 'INTERVIEW_INVITED' || (row.interviews && row.interviews.length > 0);
        return (
          <div className="flex items-center gap-2">
            {!isInvited && app?.job?.id ? (
              <button
                onClick={() => handleSendDirectInvite(app.job.id, row.id, row.name)}
                className="px-2.5 py-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded text-xs font-semibold flex items-center gap-1 transition shadow w-fit whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                Invite
              </button>
            ) : null}
            <Link
              href="/recruiter/candidates"
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-semibold flex items-center gap-1 transition border border-slate-700 w-fit"
            >
              <Eye className="w-3.5 h-3.5" />
              Scorecard
            </Link>
          </div>
        );
      },
    },
  ];

  // All 8 Core Recruiter Functions
  const recruiterModules = [
    {
      title: 'Job Postings & Requisitions',
      description: 'Manage active job listings, experience requirements, and skill sets.',
      href: '/recruiter/jobs',
      badge: `${stats.openJobs} Active Listings`,
      icon: Briefcase,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Candidate Scorecards',
      description: 'Review technical depth, communication, and eye-contact attention scores.',
      href: '/recruiter/candidates',
      badge: `${stats.totalCandidates} In Pipeline`,
      icon: Users,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
    {
      title: 'Side-by-Side Comparison',
      description: 'Multi-candidate evaluation matrix comparing resume and interview metrics.',
      href: '/recruiter/compare',
      badge: 'Competency Radar',
      icon: GitCompare,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'AI Hiring Assistant Bot',
      description: 'Contextual recruiter assistant for JD skill analysis and screening questions.',
      href: '/recruiter/recruiter-bot',
      badge: 'Interactive Bot',
      icon: Bot,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Schedule AI Interviews',
      description: 'Send automated video assessment invitations with adaptive difficulty.',
      href: '/recruiter/interviews',
      badge: `${stats.completedInterviews} Completed`,
      icon: Video,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      title: 'Hiring Analytics & Reports',
      description: 'Export candidate scorecard summaries, pipeline speed, and analytics.',
      href: '/recruiter/reports',
      badge: 'PDF / Scorecard Export',
      icon: BarChart3,
      color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
    },
    {
      title: 'Recruiter Profile',
      description: 'Configure your talent acquisition department, title, and contact details.',
      href: '/recruiter/profile',
      badge: 'Account Settings',
      icon: User,
      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Header & Quick Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center gap-1">
                  <Briefcase className="w-3 h-3" />
                  Talent Acquisition Portal
                </span>
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight mt-1">
                Recruiter Hiring & Assessment Workspace
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Full-funnel recruitment tools: job postings, resume parsing, AI candidate scorecards, and assistant bot.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsJobModalOpen(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Post New Job
              </button>
              <Link
                href="/recruiter/recruiter-bot"
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
              >
                <Bot className="w-4 h-4" />
                AI Assistant
              </Link>
            </div>
          </div>

          {/* Success Banner */}
          {successBanner && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-300 rounded-xl text-xs flex items-center gap-2 shadow">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successBanner}</span>
            </div>
          )}

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <DashboardCard
              title="Open Jobs"
              value={stats.openJobs}
              subtitle="Active hiring listings"
              icon={<Briefcase className="w-5 h-5 text-indigo-400" />}
            />
            <DashboardCard
              title="Total Candidates"
              value={stats.totalCandidates}
              subtitle="Reviewed in hiring pipeline"
              icon={<Users className="w-5 h-5 text-purple-400" />}
            />
            <DashboardCard
              title="Completed Interviews"
              value={stats.completedInterviews}
              subtitle="Evaluated by AI assessment engine"
              icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            />
          </div>

          {/* Core Recruiter Functional Modules Hub */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  Recruiter Functions & Operations Hub
                </h3>
                <p className="text-[11px] text-slate-400">
                  Quick access to all candidate assessment, interview scheduling, and AI hiring assistant tools
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recruiterModules.map((mod, idx) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={idx}
                    href={mod.href}
                    className="p-4 bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl transition shadow-lg group hover:-translate-y-0.5 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${mod.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-slate-400">
                          {mod.badge}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white group-hover:text-purple-400 transition tracking-tight">
                        {mod.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] font-semibold text-purple-400 group-hover:translate-x-0.5 transition">
                      <span>Launch Tool</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Pipeline Chart & Interactive AI Assistant Callout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">Candidate Hiring Funnel</h3>
                <Badge variant="primary">Stage Volume</Badge>
              </div>
              <HiringPipelineChart data={pipelineData} />
            </div>

            {/* AI Assistant Quick Launcher Card */}
            <div className="bg-gradient-to-b from-purple-950/40 via-slate-900 to-slate-900 border border-purple-800/50 rounded-xl p-5 space-y-4 shadow-xl flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-purple-800/40 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bot className="w-4 h-4 text-purple-400" />
                    AI Recruiter Assistant
                  </h3>
                  <span className="text-[10px] text-purple-300 bg-purple-900/40 border border-purple-700/50 px-2 py-0.5 rounded-full font-semibold">
                    Online
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Leverage natural language AI to analyze your job requisitions, evaluate candidate answer depth, and draft tailored screening questions.
                </p>

                <div className="space-y-2 text-xs">
                  <div className="p-2.5 bg-slate-950/80 rounded-lg border border-purple-900/30 text-slate-400">
                    💡 &ldquo;Analyze senior candidate resume match for React requisition&rdquo;
                  </div>
                  <div className="p-2.5 bg-slate-950/80 rounded-lg border border-purple-900/30 text-slate-400">
                    💡 &ldquo;Generate 3 probing PostgreSQL index questions&rdquo;
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-purple-800/40">
                <Link
                  href="/recruiter/recruiter-bot"
                  className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-lg shadow-purple-600/25"
                >
                  <Bot className="w-4 h-4" />
                  Open AI Recruiter Chat
                </Link>
              </div>
            </div>
          </div>

          {/* Recent Candidate Scorecards Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Recent Candidate Evaluations</h3>
                <p className="text-[11px] text-slate-400">
                  Quick summary of candidate performance scores, resume match percentages, and review actions.
                </p>
              </div>
              <Link
                href="/recruiter/candidates"
                className="text-xs font-semibold text-purple-400 hover:underline flex items-center gap-1"
              >
                <span>View All Candidates</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <DataTable
              columns={candidateColumns}
              data={candidatesList}
              searchPlaceholder="Search recent candidates..."
            />
          </div>

          {/* Quick Post Job Modal */}
          <Modal
            isOpen={isJobModalOpen}
            onClose={() => setIsJobModalOpen(false)}
            title="Create New Job Posting"
          >
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Job Title</label>
                <input
                  type="text"
                  required
                  placeholder="Senior Full Stack Engineer"
                  value={jobFormData.title}
                  onChange={(e) => setJobFormData({ ...jobFormData, title: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Department</label>
                  <input
                    type="text"
                    value={jobFormData.department}
                    onChange={(e) => setJobFormData({ ...jobFormData, department: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Location</label>
                  <input
                    type="text"
                    value={jobFormData.location}
                    onChange={(e) => setJobFormData({ ...jobFormData, location: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300" htmlFor="dashboard-job-experience-req">
                  Required Experience
                </label>
                <input
                  id="dashboard-job-experience-req"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g. Entry level, 0-2 years, or 3+ years"
                  value={jobFormData.experience_req}
                  onChange={(e) => setJobFormData({ ...jobFormData, experience_req: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Salary range <span className="font-normal text-slate-500">(optional)</span></label>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="e.g. $70,000 - $90,000 per year"
                  value={jobFormData.salary_range}
                  onChange={(e) => setJobFormData({ ...jobFormData, salary_range: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Required Skills (Comma-separated)</label>
                <input
                  type="text"
                  required
                  value={jobFormData.required_skills}
                  onChange={(e) => setJobFormData({ ...jobFormData, required_skills: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Job Description</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe technical expectations and key responsibilities..."
                  value={jobFormData.description}
                  onChange={(e) => setJobFormData({ ...jobFormData, description: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={jobCreating}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{jobCreating ? 'Publishing Requisition...' : 'Publish Job Listing'}</span>
              </button>
            </form>
          </Modal>
        </main>
      </div>
    </div>
  );
}
