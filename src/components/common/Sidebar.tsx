'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  UserCheck,
  Briefcase,
  Video,
  Bot,
  GitCompare,
  BarChart3,
  Settings,
  User,
  FileText,
  Sparkles,
  Award,
  TrendingUp,
  BrainCircuit,
} from 'lucide-react';

interface NavItem {
  label: string;
  href: string;
  icon: any;
  highlight?: boolean;
}

interface SidebarProps {
  role: 'ADMIN' | 'RECRUITER' | 'CANDIDATE';
}

export const Sidebar: React.FC<SidebarProps> = ({ role }) => {
  const pathname = usePathname();

  const adminLinks: NavItem[] = [
    { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Organizations', href: '/admin/organizations', icon: Building2 },
    { label: 'Recruiters', href: '/admin/recruiters', icon: Users },
    { label: 'Candidates', href: '/admin/candidates', icon: UserCheck },
    { label: 'Interviews', href: '/admin/interviews', icon: Video },
    { label: 'Reports', href: '/admin/reports', icon: BarChart3 },
    { label: 'Settings', href: '/admin/settings', icon: Settings },
  ];

  const recruiterLinks = [
    { label: 'Dashboard', href: '/recruiter/dashboard', icon: LayoutDashboard },
    { label: 'Jobs', href: '/recruiter/jobs', icon: Briefcase },
    { label: 'Candidates', href: '/recruiter/candidates', icon: Users },
    { label: 'Interviews', href: '/recruiter/interviews', icon: Video },
    { label: 'AI Recruiter Bot', href: '/recruiter/recruiter-bot', icon: Bot, highlight: true },
    { label: 'Compare Candidates', href: '/recruiter/compare', icon: GitCompare },
    { label: 'Reports', href: '/recruiter/reports', icon: BarChart3 },
    { label: 'Profile', href: '/recruiter/profile', icon: User },
  ];

  const candidateLinks = [
    { label: 'Dashboard', href: '/candidate/dashboard', icon: LayoutDashboard },
    { label: 'My Profile', href: '/candidate/profile', icon: User },
    { label: 'My Resume', href: '/candidate/resume', icon: FileText },
    { label: 'Jobs', href: '/candidate/jobs', icon: Briefcase },
    { label: 'My Interviews', href: '/candidate/interviews', icon: Video },
    { label: 'Practice Interview', href: '/candidate/practice', icon: Sparkles, highlight: true },
    { label: 'Results', href: '/candidate/results', icon: Award },
    { label: 'Performance', href: '/candidate/performance', icon: TrendingUp },
  ];

  const links =
    role === 'ADMIN' ? adminLinks : role === 'RECRUITER' ? recruiterLinks : candidateLinks;

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col min-h-screen sticky top-0 z-30">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <BrainCircuit className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-white tracking-tight text-base">InterviewAI</h1>
          <p className="text-[10px] uppercase font-semibold text-indigo-400 tracking-wider">
            {role} Portal
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {links.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : item.highlight
                  ? 'bg-purple-900/30 text-purple-300 border border-purple-700/50 hover:bg-purple-900/50'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : item.highlight ? 'text-purple-400' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/50">
        <div className="p-3 bg-slate-900/80 rounded-lg border border-slate-800">
          <p className="text-xs text-slate-400 font-medium">AI Interview Platform</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Major Project v1.0</p>
        </div>
      </div>
    </aside>
  );
};
