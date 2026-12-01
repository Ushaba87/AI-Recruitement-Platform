'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Upload, FileText, CheckCircle2, Sparkles, AlertCircle, Save, Plus, Trash2, ArrowRight } from 'lucide-react';

interface StructuredEdu {
  degree: string;
  institution?: string;
  year?: string;
}

interface StructuredExp {
  role: string;
  company?: string;
  startDate?: string;
  endDate?: string;
  description?: string[];
}

interface StructuredProj {
  title: string;
  description?: string;
}

export default function CandidateProfileSetupPage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: 'candidate@interviewai.local',
    role: 'CANDIDATE' as const,
  });

  const [step, setStep] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form Fields State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [summary, setSummary] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [education, setEducation] = useState<StructuredEdu[]>([]);
  const [experience, setExperience] = useState<StructuredExp[]>([]);
  const [projects, setProjects] = useState<StructuredProj[]>([]);
  const [certifications, setCertifications] = useState<string[]>([]);
  const [newCert, setNewCert] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) {
          setCurrentUser(d.user);
          setFullName(d.user.name);
          setEmail(d.user.email);
        }
      });
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/resumes/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.parsedData) {
        populateFormFromParsed(data.parsedData);
        setSuccessMsg('Resume uploaded and extracted successfully! Review and correct your profile information below.');
        setStep(2); // Review & Edit step
      } else {
        setErrorMsg(data.error || 'Unable to extract text from this resume. Please upload a readable PDF or DOCX file.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Unable to extract text from this resume. Please upload a readable PDF or DOCX file.');
    } finally {
      setUploading(false);
    }
  };

  const populateFormFromParsed = (parsed: any) => {
    if (!parsed) return;
    if (parsed.name) setFullName(parsed.name);
    if (parsed.phone) setPhone(parsed.phone);
    if (parsed.location) setLocation(parsed.location);
    if (parsed.summary) setSummary(parsed.summary);
    if (Array.isArray(parsed.skills)) setSkills(parsed.skills);
    if (Array.isArray(parsed.education)) setEducation(parsed.education);
    if (Array.isArray(parsed.experience)) setExperience(parsed.experience);
    if (Array.isArray(parsed.projects)) setProjects(parsed.projects);
    if (Array.isArray(parsed.certifications)) setCertifications(parsed.certifications);
  };

  const handleAddSkill = () => {
    if (newSkill.trim() && !skills.includes(newSkill.trim())) {
      setSkills([...skills, newSkill.trim()]);
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleAddCert = () => {
    if (newCert.trim() && !certifications.includes(newCert.trim())) {
      setCertifications([...certifications, newCert.trim()]);
      setNewCert('');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const firstEdu = education[0];
      const res = await fetch('/api/candidate/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName,
          phone,
          location,
          summary,
          education: firstEdu?.degree || (education.length > 0 ? JSON.stringify(education) : null),
          degree: firstEdu?.degree || null,
          college: firstEdu?.institution || null,
          graduationYear: firstEdu?.year ? parseInt(firstEdu.year) || null : null,
          skills,
          experience,
          projects,
          certifications,
        }),
      });

      if (res.ok) {
        setSuccessMsg('Profile saved successfully! Redirecting to candidate dashboard...');
        setTimeout(() => {
          router.push('/candidate/dashboard');
        }, 1500);
      } else {
        const data = await res.json();
        setErrorMsg(data.error || 'Failed to save profile');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg('An error occurred while saving candidate profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto max-w-4xl">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              Complete Your Candidate Profile
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Upload your resume to automatically extract your skills, education, and experience, then review and save.
            </p>
          </div>

          {errorMsg && (
            <div className="p-4 bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 text-xs rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Step 1: Resume Upload */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Upload className="w-5 h-5 text-indigo-400" />
                Step 1: Upload Resume (PDF, DOCX, TXT)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Upload your resume to automatically parse your information into your database profile.
              </p>
            </div>

            <div className="border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl p-6 text-center space-y-3">
              <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg cursor-pointer">
                <span>{uploading ? 'Parsing Resume...' : 'Select Resume File'}</span>
                <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleFileUpload} className="hidden" />
              </label>
              <p className="text-[11px] text-slate-500">Supported formats: PDF, DOCX, TXT (Max 10MB)</p>
            </div>
          </div>

          {/* Step 2: Review & Edit Information */}
          {step === 2 && (
            <form onSubmit={handleSaveProfile} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
              <div className="border-b border-slate-800 pb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-purple-400" />
                  Step 2: Review & Correct Profile Information
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Check and edit the extracted details below before saving to your profile.
                </p>
              </div>

              {/* Basic Contact Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Email Address</label>
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+1 (555) 000-0000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Location (City / State)</label>
                  <input
                    type="text"
                    placeholder="New York, NY"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Summary */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Professional Summary</label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              {/* Skills */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300">Technical Skills ({skills.length})</label>
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill, idx) => (
                    <span key={idx} className="bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs px-3 py-1 rounded-lg flex items-center gap-1.5 font-medium">
                      {skill}
                      <button type="button" onClick={() => handleRemoveSkill(skill)} className="text-indigo-400 hover:text-rose-400 font-bold">×</button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add skill (e.g. React, Python)"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500 flex-1"
                  />
                  <button type="button" onClick={handleAddSkill} className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium">
                    + Add
                  </button>
                </div>
              </div>

              {/* Education */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-slate-300">Education Background</label>
                {education.map((edu, idx) => (
                  <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <input
                      type="text"
                      placeholder="Degree (e.g. B.S. Computer Science)"
                      value={edu.degree || ''}
                      onChange={(e) => {
                        const updated = [...education];
                        updated[idx].degree = e.target.value;
                        setEducation(updated);
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs text-white"
                    />
                  </div>
                ))}
              </div>

              {/* Experience */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-slate-300">Work Experience</label>
                {experience.map((exp, idx) => (
                  <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <input
                      type="text"
                      placeholder="Role & Company"
                      value={exp.role || ''}
                      onChange={(e) => {
                        const updated = [...experience];
                        updated[idx].role = e.target.value;
                        setExperience(updated);
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs text-white"
                    />
                  </div>
                ))}
              </div>

              {/* Submit Button */}
              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving Profile...' : 'Save & Complete Profile'}</span>
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
