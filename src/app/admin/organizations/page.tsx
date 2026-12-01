'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Building2, Plus, Users, Briefcase } from 'lucide-react';
import { Badge } from '@/components/common/Badge';

export default function AdminOrganizationsPage() {
  const [orgs, setOrgs] = useState([
    {
      id: 'org-interviewai-001',
      name: 'InterviewAI Global',
      domain: 'interviewai.local',
      members: 3,
      jobs: 2,
    },
  ]);

  const [currentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Organization Management</h2>
              <p className="text-xs text-slate-400 mt-1">
                Manage enterprise accounts, multi-tenant organizations, and domain routing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {orgs.map((org) => (
              <div
                key={org.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <Badge variant="primary">Enterprise Plan</Badge>
                </div>

                <div>
                  <h3 className="text-base font-bold text-white">{org.name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Domain: {org.domain}</p>
                </div>

                <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Users className="w-4 h-4 text-indigo-400" />
                    <span>{org.members} Members</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-300">
                    <Briefcase className="w-4 h-4 text-purple-400" />
                    <span>{org.jobs} Open Jobs</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
