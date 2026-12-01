'use client';

import React, { FormEvent, useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Building, Mail, Phone, Save } from 'lucide-react';

type RecruiterUser = {
  name: string;
  email: string;
  role: 'RECRUITER';
  recruiter_profile?: { phone?: string | null; department?: string | null; title?: string | null } | null;
  organization?: { name: string } | null;
};

export default function RecruiterProfilePage() {
  const [currentUser, setCurrentUser] = useState<RecruiterUser>({ name: 'Recruiter', email: '', role: 'RECRUITER' });
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setCurrentUser(data.user);
          setName(data.user.name || '');
          setTitle(data.user.recruiter_profile?.title || '');
          setDepartment(data.user.recruiter_profile?.department || '');
          setPhone(data.user.recruiter_profile?.phone || '');
        }
      })
      .catch(() => setError('Could not load your recruiter profile.'));
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('/api/recruiter/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, title, department, phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save your recruiter profile.');
      setCurrentUser((user) => ({
        ...user,
        name: data.user.name,
        recruiter_profile: data.profile,
      }));
      setName(data.user.name || '');
      setTitle(data.profile.title || '');
      setDepartment(data.profile.department || '');
      setPhone(data.profile.phone || '');
      setMessage(data.message || 'Recruiter profile saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your recruiter profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Recruiter Profile</h2>
            <p className="text-xs text-slate-400 mt-1">Update your name, recruiter title, department, and contact details.</p>
          </div>

          <div className="max-w-xl bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-5 text-xs">
            <div className="flex items-center gap-4 border-b border-slate-800 pb-4">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 font-bold text-xl text-white flex items-center justify-center">
                {currentUser.name.trim().charAt(0).toUpperCase() || 'R'}
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{currentUser.name}</h3>
                <p className="text-slate-400">{currentUser.recruiter_profile?.title || 'Recruiter'}</p>
              </div>
            </div>

            <div className="space-y-3 text-slate-300">
              <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-indigo-400" /><span>{currentUser.email || 'Email not available'}</span></p>
              <p className="flex items-center gap-2"><Building className="w-4 h-4 text-purple-400" /><span>{currentUser.organization?.name || currentUser.recruiter_profile?.department || 'Organization not specified'}</span></p>
              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-emerald-400" /><span>{currentUser.recruiter_profile?.phone || 'Phone number not provided'}</span></p>
            </div>

            <form onSubmit={saveProfile} className="space-y-4 border-t border-slate-800 pt-4">
              <h4 className="text-sm font-semibold text-white">Edit profile details</h4>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-200">Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-indigo-500"
                />
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-sm font-medium text-slate-200">Recruiter title</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Talent Acquisition Manager"
                    className="h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-medium text-slate-200">Department</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                    placeholder="e.g. Human Resources"
                    className="h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </label>
              </div>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-200">Phone number</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  maxLength={25}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+1 555 123 4567"
                  className="h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-indigo-500"
                />
              </label>
              <p className="text-slate-500">Use 7 to 15 digits. Leave blank to remove the saved phone number.</p>
              {message && <p role="status" className="text-emerald-400">{message}</p>}
              {error && <p role="alert" className="text-rose-400">{error}</p>}
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-60">
                <Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
