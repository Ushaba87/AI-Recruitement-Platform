'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import { Save, CheckCircle2, User, Mail, Phone, MapPin, GraduationCap, Code, Briefcase, FileText, AlertCircle, Edit2, Sparkles, ArrowRight } from 'lucide-react';

export default function CandidateProfilePage() {
  const [loading, setLoading] = useState(true);
  const [isIncomplete, setIsIncomplete] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: 'candidate@interviewai.local',
    role: 'CANDIDATE' as const,
  });

  // Database Profile State (No hardcoded fake defaults!)
  const [profileData, setProfileData] = useState<{
    phone: string;
    location: string;
    bio: string;
    education: any;
    skills: string[];
    experience: any[];
    projects: any[];
    certifications: string[];
    summary: string;
  }>({
    phone: '',
    location: '',
    bio: '',
    education: null,
    skills: [],
    experience: [],
    projects: [],
    certifications: [],
    summary: '',
  });

  useEffect(() => {
    fetchProfileFromDatabase();
  }, []);

  const fetchProfileFromDatabase = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/candidate/profile');
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setCurrentUser(data.user);
        }

        if (data.incomplete || !data.resume) {
          setIsIncomplete(true);
        } else {
          setIsIncomplete(false);
          const parsed = data.parsedData || {};
          const dbProf = data.profile || {};

          setProfileData({
            phone: dbProf.phone || parsed.phone || '',
            location: dbProf.location || parsed.location || '',
            bio: dbProf.bio || parsed.summary || '',
            summary: parsed.summary || dbProf.bio || '',
            education: parsed.education || dbProf.education || null,
            skills: Array.isArray(parsed.skills) ? parsed.skills : [],
            experience: Array.isArray(parsed.experience) ? parsed.experience : [],
            projects: Array.isArray(parsed.projects) ? parsed.projects : [],
            certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
          });
        }
      } else {
        setIsIncomplete(true);
      }
    } catch (err) {
      console.warn('Could not fetch candidate profile:', err);
      setIsIncomplete(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/candidate/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: currentUser.name,
          phone: profileData.phone,
          location: profileData.location,
          bio: profileData.bio,
          summary: profileData.summary,
          skills: profileData.skills,
          education: profileData.education,
          experience: profileData.experience,
          projects: profileData.projects,
        }),
      });

      if (res.ok) {
        setSuccessMsg('Profile updated and persisted to database successfully!');
        setIsEditing(false);
        fetchProfileFromDatabase();
      }
    } catch (err) {
      console.error('Error saving profile:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-indigo-400" />
                Candidate Profile
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Your database-driven academic background, technical skills, and work experience profile.
              </p>
            </div>

            {!isIncomplete && !loading && (
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition border border-slate-700"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Cancel Editing' : 'Edit Profile'}</span>
              </button>
            )}
          </div>

          {successMsg && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              <Sparkles className="w-6 h-6 text-indigo-400 animate-spin mx-auto mb-2" />
              Loading candidate profile from database...
            </div>
          ) : isIncomplete ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-xl max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Your profile is incomplete.</h3>
                <p className="text-xs text-slate-400">
                  Please upload your resume to complete your candidate profile and qualify for AI video interviews.
                </p>
              </div>
              <Link
                href="/candidate/setup"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg"
              >
                <span>Complete Profile</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : isEditing ? (
            /* Edit Form */
            <form onSubmit={handleSaveProfile} className="max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
              <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">Edit Profile Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Full Name</label>
                  <input
                    type="text"
                    value={currentUser.name}
                    onChange={(e) => setCurrentUser({ ...currentUser, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Email Address</label>
                  <input
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Phone</label>
                  <input
                    type="text"
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Location</label>
                  <input
                    type="text"
                    value={profileData.location}
                    onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Summary / Bio</label>
                <textarea
                  rows={3}
                  value={profileData.summary}
                  onChange={(e) => setProfileData({ ...profileData, summary: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg"
                >
                  {saving ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          ) : (
            /* Profile Display View */
            <div className="max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
              {/* Header Info */}
              <div className="flex items-center gap-4 border-b border-slate-800 pb-5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-white font-extrabold text-xl flex items-center justify-center shadow-lg">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{currentUser.name}</h3>
                  <p className="text-xs text-slate-400">{currentUser.email}</p>
                  <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                    <span className="flex items-center gap-1"><Phone className="w-3 h-3 text-indigo-400" /> {profileData.phone || 'Not provided'}</span>
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-purple-400" /> {profileData.location || 'Not provided'}</span>
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Professional Summary</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {profileData.summary || profileData.bio || 'Not provided'}
                </p>
              </div>

              {/* Technical Skills */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Technical Skills ({profileData.skills.length})
                </h4>
                {profileData.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {profileData.skills.map((skill, idx) => (
                      <Badge key={idx} variant="primary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">Not provided</p>
                )}
              </div>

              {/* Education Background */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Education Background</h4>
                {Array.isArray(profileData.education) && profileData.education.length > 0 ? (
                  profileData.education.map((edu: any, idx: number) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <p className="text-white font-semibold">{edu.degree || (typeof edu === 'string' ? edu : 'Education entry')}</p>
                      {edu.institution && <p className="text-slate-400">{edu.institution}</p>}
                      {edu.year && <p className="text-slate-500 text-[11px]">{edu.year}</p>}
                    </div>
                  ))
                ) : typeof profileData.education === 'string' && profileData.education.trim() ? (
                  <p className="text-white font-medium">{profileData.education}</p>
                ) : (
                  <p className="text-xs text-slate-500 italic">Not provided</p>
                )}
              </div>

              {/* Work Experience */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Work Experience</h4>
                {Array.isArray(profileData.experience) && profileData.experience.length > 0 ? (
                  profileData.experience.map((exp: any, idx: number) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                      <p className="text-indigo-300 font-semibold">{exp.role || (typeof exp === 'string' ? exp : 'Experience entry')} {exp.company ? `at ${exp.company}` : ''}</p>
                      {exp.startDate && <p className="text-slate-500 text-[11px]">{exp.startDate} - {exp.endDate || 'Present'}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 italic">Not provided</p>
                )}
              </div>

              {/* Featured Projects */}
              {Array.isArray(profileData.projects) && profileData.projects.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Featured Projects</h4>
                  {profileData.projects.map((proj: any, idx: number) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <p className="text-sky-300 font-semibold">{proj.title || (typeof proj === 'string' ? proj : 'Project entry')}</p>
                      {proj.description && <p className="text-slate-300 text-[11px] mt-1">{proj.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
