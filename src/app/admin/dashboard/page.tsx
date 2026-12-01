'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DashboardCard } from '@/components/common/DashboardCard';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { InterviewsTrendChart } from '@/components/charts/AnalyticsCharts';
import {
  Users,
  UserCheck,
  Clock,
  Video,
  CheckCircle2,
  Award,
  Building,
  Check,
  X,
  Plus,
  Settings,
  BarChart3,
  Building2,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Sparkles,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalCandidates: 0,
    activeCandidates: 0,
    pendingCandidates: 0,
    totalRecruiters: 0,
    totalInterviews: 0,
    completedInterviews: 0,
    avgInterviewScore: null as number | null,
  });

  const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [isAddRecruiterOpen, setIsAddRecruiterOpen] = useState(false);
  const [recruiterForm, setRecruiterForm] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Engineering Acquisition',
    title: 'Technical Recruiter',
    phone: '',
  });
  const [recruiterCreating, setRecruiterCreating] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  const loadDashboardData = () => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      })
      .catch(() => {});

    fetch('/api/admin/analytics')
      .then((res) => res.json())
      .then((d) => {
        if (d.stats) setStats(d.stats);
        if (d.pendingApprovals) setPendingApprovals(d.pendingApprovals);
        if (d.chartData?.interviewsOverTime) setTrendData(d.chartData.interviewsOverTime);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleUserAction = async (userId: string, is_active: boolean) => {
    try {
      await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active }),
      });
      setPendingApprovals((prev) => prev.filter((u) => u.id !== userId));
      setStats((prev) => ({
        ...prev,
        pendingCandidates: Math.max(prev.pendingCandidates - 1, 0),
        activeCandidates: is_active ? prev.activeCandidates + 1 : prev.activeCandidates,
      }));
      setSuccessBanner(`Candidate account ${is_active ? 'approved' : 'rejected'} successfully.`);
      setTimeout(() => setSuccessBanner(null), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateRecruiter = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecruiterCreating(true);
    try {
      const res = await fetch('/api/admin/recruiters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(recruiterForm),
      });

      if (res.ok) {
        setIsAddRecruiterOpen(false);
        setRecruiterForm({
          name: '',
          email: '',
          password: '',
          department: 'Engineering Acquisition',
          title: 'Technical Recruiter',
          phone: '',
        });
        setSuccessBanner('New Recruiter account created successfully!');
        setTimeout(() => setSuccessBanner(null), 3000);
        loadDashboardData();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to create recruiter');
      }
    } catch (e) {
      console.error(e);
      alert('Error creating recruiter');
    } finally {
      setRecruiterCreating(false);
    }
  };

  const columns = [
    { header: 'Candidate Name', accessor: 'name' as const },
    { header: 'Email Address', accessor: 'email' as const },
    {
      header: 'Requested Date',
      accessor: (row: any) => new Date(row.created_at || Date.now()).toLocaleDateString(),
    },
    {
      header: 'Status',
      accessor: () => <Badge variant="warning">Pending Approval</Badge>,
    },
    {
      header: 'Approval Actions',
      accessor: (row: any) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleUserAction(row.id, true)}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold flex items-center gap-1 transition shadow"
          >
            <Check className="w-3.5 h-3.5" />
            Approve
          </button>
          <button
            onClick={() => handleUserAction(row.id, false)}
            className="px-2.5 py-1 bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-600/30 rounded text-xs font-semibold flex items-center gap-1 transition"
          >
            <X className="w-3.5 h-3.5" />
            Reject
          </button>
        </div>
      ),
    },
  ];

  // All 8 Core Administrator Functions
  const adminModules = [
    {
      title: 'User Management',
      description: 'Activate, deactivate, and assign role permissions for all platform users.',
      href: '/admin/users',
      badge: `${stats.totalCandidates + stats.totalRecruiters + 1} Accounts`,
      icon: Users,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Candidate Approvals',
      description: 'Review candidate applications, college records, and verification queue.',
      href: '/admin/candidates',
      badge: `${stats.pendingCandidates} Pending`,
      icon: UserCheck,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Recruiter Management',
      description: 'Create technical recruiter accounts and assign hiring departments.',
      href: '/admin/recruiters',
      badge: `${stats.totalRecruiters} Active`,
      icon: Building,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
    {
      title: 'All Platform Interviews',
      description: 'Audit logs of scheduled and completed AI technical interviews.',
      href: '/admin/interviews',
      badge: `${stats.totalInterviews} Sessions`,
      icon: Video,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      title: 'Enterprise Organizations',
      description: 'Configure multi-tenant companies, departments, and custom domains.',
      href: '/admin/organizations',
      badge: 'Multi-Tenant',
      icon: Building2,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      title: 'System Audit Reports',
      description: 'Export candidate performance summaries, proctoring logs, and CSVs.',
      href: '/admin/reports',
      badge: 'PDF / CSV Export',
      icon: BarChart3,
      color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
    },
    {
      title: 'AI Engine Settings',
      description: 'Configure OpenAI / Gemini API keys, LLM models, and adaptive engine.',
      href: '/admin/settings',
      badge: 'Live Engine',
      icon: Settings,
      color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Section Heading & Quick Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  System Administrator Portal
                </span>
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight mt-1">
                Platform Administrator Control Center
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Full administrative authority over accounts, recruiters, interview metrics, and global settings.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAddRecruiterOpen(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Recruiter
              </button>
              <Link
                href="/admin/users"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 rounded-xl text-xs font-semibold transition"
              >
                Manage Users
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard
              title="Total Candidates"
              value={stats.totalCandidates}
              subtitle="Registered candidate accounts"
              icon={<Users className="w-5 h-5 text-indigo-400" />}
            />
            <DashboardCard
              title="Pending Candidates"
              value={stats.pendingCandidates}
              subtitle="Awaiting admin approval"
              icon={<Clock className="w-5 h-5 text-amber-400" />}
            />
            <DashboardCard
              title="Total Recruiters"
              value={stats.totalRecruiters}
              subtitle="Active talent acquisition users"
              icon={<Building className="w-5 h-5 text-purple-400" />}
            />
            <DashboardCard
              title="Avg Interview Score"
              value={stats.avgInterviewScore != null ? `${stats.avgInterviewScore}/100` : 'Not available'}
              subtitle="Platform-wide candidate performance"
              icon={<Award className="w-5 h-5 text-emerald-400" />}
            />
          </div>

          {/* Core Administrator Functional Modules Hub */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-rose-400" />
                  Administrative Functions & Services Hub
                </h3>
                <p className="text-[11px] text-slate-400">
                  Direct shortcuts to all administrative operations, management controls, and system tools
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {adminModules.map((mod, idx) => {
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
                      <h4 className="text-sm font-bold text-white group-hover:text-rose-400 transition tracking-tight">
                        {mod.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] font-semibold text-rose-400 group-hover:translate-x-0.5 transition">
                      <span>Launch Function</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Charts & System Diagnostics Split */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart */}
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">Platform Interview Activity Trend</h3>
                <Badge variant="primary">Monthly Volume</Badge>
              </div>
              <InterviewsTrendChart data={trendData} />
            </div>

            {/* Quick System Summary & Health Status */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3 flex items-center justify-between">
                  <span>System Engine Health</span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold">
                    All Systems Operational
                  </span>
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                    <span className="text-slate-400">Total Interviews Conducted</span>
                    <span className="font-bold text-white">{stats.totalInterviews}</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                    <span className="text-slate-400">Completed Assessments</span>
                    <span className="font-bold text-emerald-400">{stats.completedInterviews}</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                    <span className="text-slate-400">Active Candidates</span>
                    <span className="font-bold text-indigo-400">{stats.activeCandidates}</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                    <span className="text-slate-400">AI Scoring Engine</span>
                    <span className="font-bold text-purple-400">Adaptive (Rule + LLM)</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <Link
                  href="/admin/settings"
                  className="w-full py-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 rounded-lg flex items-center justify-center gap-2 transition"
                >
                  <Settings className="w-3.5 h-3.5 text-rose-400" />
                  Configure AI Parameters
                </Link>
              </div>
            </div>
          </div>

          {/* Pending Approval Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Pending Candidate Approvals</h3>
                <p className="text-[11px] text-slate-400">
                  New candidates awaiting verification before accessing live interview terminals.
                </p>
              </div>
              <Link
                href="/admin/candidates"
                className="text-xs font-semibold text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>View All Candidates</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <DataTable columns={columns} data={pendingApprovals} searchPlaceholder="Search pending candidates..." />
          </div>

          {/* Add Recruiter Modal */}
          <Modal
            isOpen={isAddRecruiterOpen}
            onClose={() => setIsAddRecruiterOpen(false)}
            title="Create Technical Recruiter Account"
          >
            <form onSubmit={handleCreateRecruiter} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Recruiter Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Jane Smith"
                  value={recruiterForm.name}
                  onChange={(e) => setRecruiterForm({ ...recruiterForm, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Email Address</label>
                <input
                  type="email"
                  required
                  maxLength={254}
                  placeholder="recruiter@company.com"
                  value={recruiterForm.email}
                  onChange={(e) => setRecruiterForm({ ...recruiterForm, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  placeholder="••••••••"
                  value={recruiterForm.password}
                  onChange={(e) => setRecruiterForm({ ...recruiterForm, password: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-500">At least 8 characters with uppercase and lowercase letters, a number, and a special character.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Department</label>
                  <input
                    type="text"
                    value={recruiterForm.department}
                    onChange={(e) => setRecruiterForm({ ...recruiterForm, department: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Job Title</label>
                  <input
                    type="text"
                    value={recruiterForm.title}
                    onChange={(e) => setRecruiterForm({ ...recruiterForm, title: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={recruiterCreating}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{recruiterCreating ? 'Creating Recruiter...' : 'Create Recruiter Account'}</span>
              </button>
            </form>
          </Modal>
        </main>
      </div>
    </div>
  );
}
