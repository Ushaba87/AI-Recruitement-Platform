'use client';

import React, { useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  const loadUsers = () => {
    fetch('/api/admin/users')
      .then((res) => res.json())
      .then((d) => {
        if (d.users) setUsers(d.users);
      });
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
    loadUsers();
  }, []);

  const toggleUserStatus = async (userId: string, currentActive: boolean) => {
    await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !currentActive }),
    });
    loadUsers();
  };

  const columns = [
    { header: 'Full Name', accessor: 'name' as const },
    { header: 'Email Address', accessor: 'email' as const },
    {
      header: 'Role',
      accessor: (row: any) => (
        <Badge
          variant={row.role === 'ADMIN' ? 'danger' : row.role === 'RECRUITER' ? 'primary' : 'success'}
        >
          {row.role}
        </Badge>
      ),
    },
    {
      header: 'Organization',
      accessor: (row: any) => row.organization?.name || 'InterviewAI Global',
    },
    {
      header: 'Status',
      accessor: (row: any) => (
        <Badge variant={row.is_active ? 'success' : 'warning'}>
          {row.is_active ? 'Active' : 'Deactivated / Pending'}
        </Badge>
      ),
    },
    {
      header: 'Actions',
      accessor: (row: any) => (
        <button
          onClick={() => toggleUserStatus(row.id, row.is_active)}
          className={`px-3 py-1 rounded text-xs font-medium transition ${
            row.is_active
              ? 'bg-rose-600/20 text-rose-400 border border-rose-600/30 hover:bg-rose-600/30'
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
        >
          {row.is_active ? 'Deactivate' : 'Activate User'}
        </button>
      ),
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">User Management</h2>
            <p className="text-xs text-slate-400 mt-1">
              View, activate, deactivate, or manage all registered platform users across Admin, Recruiter, and Candidate roles.
            </p>
          </div>
          <DataTable columns={columns} data={users} searchPlaceholder="Search users..." />
        </main>
      </div>
    </div>
  );
}
