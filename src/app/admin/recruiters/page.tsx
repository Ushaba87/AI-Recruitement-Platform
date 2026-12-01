'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { UserPlus, Plus } from 'lucide-react';

export default function AdminRecruitersPage() {
  const [recruiters, setRecruiters] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Engineering Acquisition',
    title: 'Technical Recruiter',
    phone: '',
  });

  const [currentUser, setCurrentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  const loadRecruiters = () => {
    fetch('/api/admin/recruiters')
      .then((res) => res.json())
      .then((d) => {
        if (d.recruiters) setRecruiters(d.recruiters);
      });
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadRecruiters();
  }, []);

  const handleCreateRecruiter = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/recruiters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const data = await res.json();

    if (res.ok) {
      setIsModalOpen(false);
      setCreateError('');
      setFormData({ name: '', email: '', password: '', department: 'Engineering Acquisition', title: 'Technical Recruiter', phone: '' });
      loadRecruiters();
    } else {
      setCreateError(data.error || 'Could not create the recruiter account.');
    }
  };

  const columns = [
    { header: 'Recruiter Name', accessor: 'name' as const },
    { header: 'Email', accessor: 'email' as const },
    {
      header: 'Title / Department',
      accessor: (row: any) =>
        `${row.recruiter_profile?.title || 'Recruiter'} (${row.recruiter_profile?.department || 'HR'})`,
    },
    {
      header: 'Active Jobs',
      accessor: (row: any) => row.jobs?.length || 0,
    },
    {
      header: 'Status',
      accessor: (row: any) => (
        <Badge variant={row.is_active ? 'success' : 'danger'}>
          {row.is_active ? 'Active' : 'Inactive'}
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Recruiter Management</h2>
              <p className="text-xs text-slate-400 mt-1">
                Create and manage technical recruiter accounts for your organization.
              </p>
            </div>
            <button
              onClick={() => { setCreateError(''); setIsModalOpen(true); }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Recruiter
            </button>
          </div>

          <DataTable columns={columns} data={recruiters} searchPlaceholder="Search recruiters..." />

          {/* Add Recruiter Modal */}
          <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add New Recruiter Account">
            <form onSubmit={handleCreateRecruiter} className="space-y-4">
              {createError && <p role="alert" className="rounded-lg border border-rose-800/50 bg-rose-950/40 p-3 text-xs text-rose-300">{createError}</p>}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Jane Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Initial Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-500">At least 8 characters with uppercase and lowercase letters, a number, and a special character.</p>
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
                  <label className="text-xs font-semibold text-slate-300">Title</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg"
              >
                Create Recruiter Account
              </button>
            </form>
          </Modal>
        </main>
      </div>
    </div>
  );
}
