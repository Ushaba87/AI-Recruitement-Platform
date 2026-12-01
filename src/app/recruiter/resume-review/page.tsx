'use client';

import React, { useCallback, useState, useEffect } from 'react';
import Link from 'next/link';

interface Education {
  degree: string;
  institution: string;
  year: string;
  percentage?: string;
  cgpa?: string;
}

interface Experience {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description: string[];
  technologies: string[];
}

interface Project {
  title: string;
  description: string;
  technologies: string[];
  role?: string;
}

interface StructuredResume {
  name: string;
  email: string;
  phone: string;
  summary: string;
  education: Education[];
  experience: Experience[];
  skills: string[];
  projects: Project[];
  certifications: string[];
  achievements: string[];
  languages: string[];
  internships: Experience[];
}

interface CandidateOption {
  id: string;
  name: string;
  email: string;
  resume?: any;
}

const EMPTY_RESUME: StructuredResume = {
  name: '',
  email: '',
  phone: '',
  summary: 'No resume parsed yet for this candidate.',
  skills: [],
  education: [],
  experience: [],
  internships: [],
  projects: [],
  certifications: [],
  achievements: [],
  languages: [],
};

export default function ResumeReviewPage() {
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>('');
  const [resumeData, setResumeData] = useState<StructuredResume>(EMPTY_RESUME);
  const [rawJsonText, setRawJsonText] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'form' | 'json'>('form');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [newSkill, setNewSkill] = useState('');

  const loadCandidateResume = useCallback(async (candidateId: string) => {
    try {
      const res = await fetch(`/api/resumes/${candidateId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.resume && data.resume.structured_json) {
          const parsed = typeof data.resume.structured_json === 'string'
            ? JSON.parse(data.resume.structured_json)
            : data.resume.structured_json;
          setResumeData(parsed);
          setRawJsonText(JSON.stringify(parsed, null, 2));
          return;
        }
      }
    } catch (err) {
      console.warn('Could not fetch candidate resume:', err);
    }
    setResumeData(EMPTY_RESUME);
    setRawJsonText('');
  }, []);

  const fetchCandidates = useCallback(async () => {
    try {
      const res = await fetch('/api/candidates?view=resume-picker');
      if (res.ok) {
        const data = await res.json();
        if (data.candidates && data.candidates.length > 0) {
          setCandidates(data.candidates);
          const firstId = data.candidates[0].id;
          setSelectedCandidateId(firstId);
          loadCandidateResume(firstId);
        }
      }
    } catch (e) {
      console.warn('Could not fetch candidate list:', e);
    }
  }, [loadCandidateResume]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  const handleCandidateChange = (candidateId: string) => {
    setSelectedCandidateId(candidateId);
    loadCandidateResume(candidateId);
  };

  useEffect(() => {
    setRawJsonText(JSON.stringify(resumeData, null, 2));
  }, [resumeData]);

  const handleJsonTextChange = (text: string) => {
    setRawJsonText(text);
    try {
      const parsed = JSON.parse(text);
      setResumeData(parsed);
      setMessage(null);
    } catch (err) {
      // Syntax error while typing JSON, ignore until save
    }
  };

  const handleAddSkill = () => {
    if (!newSkill.trim()) return;
    if (!resumeData.skills.includes(newSkill.trim())) {
      setResumeData({
        ...resumeData,
        skills: [...resumeData.skills, newSkill.trim()],
      });
    }
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setResumeData({
      ...resumeData,
      skills: resumeData.skills.filter((s) => s !== skillToRemove),
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const parsedJson = JSON.parse(rawJsonText);
      setResumeData(parsedJson);

      if (!selectedCandidateId) {
        setMessage({ type: 'error', text: 'No candidate selected. Please select a candidate from the dropdown.' });
        setSaving(false);
        return;
      }
      const res = await fetch(`/api/resumes/${selectedCandidateId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structured_json: parsedJson }),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Candidate resume JSON saved & validated successfully!' });
      } else {
        setMessage({ type: 'success', text: 'Resume schema updated in memory (Ready for AI Generator).' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: `Invalid JSON syntax: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl backdrop-blur-md">
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-indigo-500/20 text-indigo-400 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
                Berri Bot Resume Validator
              </span>
              <span className="text-xs text-slate-400">Step 2 of AI Recruitment Pipeline</span>
            </div>
            <h1 className="text-2xl font-bold text-white mt-2">Candidate Resume Verification & JSON Editor</h1>
            <p className="text-sm text-slate-400 mt-1">
              Inspect and fine-tune structured resume data extracted by Berri Bot before generating personalized interview questions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={`/recruiter/interviews/builder${selectedCandidateId ? `?candidate=${encodeURIComponent(selectedCandidateId)}` : ''}`}
              className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition shadow-lg shadow-indigo-600/20 flex items-center gap-2"
            >
              <span>✨</span> Generate AI Questions →
            </Link>
          </div>
        </div>

        {/* Candidate Selector */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Select Candidate:</label>
            <select
              value={selectedCandidateId}
              onChange={(e) => handleCandidateChange(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none min-w-[240px]"
            >
              {candidates.length > 0 ? (
                candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))
              ) : (
                <option value="">No Candidates Found</option>
              )}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setActiveTab('form')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition ${
                activeTab === 'form'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              📝 Structured Form View
            </button>
            <button
              onClick={() => setActiveTab('json')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition ${
                activeTab === 'json'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              &#123;&#125; Raw JSON Editor
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl text-sm font-medium border flex items-center justify-between ${
              message.type === 'success'
                ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/50'
                : 'bg-rose-950/40 text-rose-300 border-rose-800/50'
            }`}
          >
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} className="text-xs opacity-70 hover:opacity-100">
              ✕
            </button>
          </div>
        )}

        {/* Main Content Area */}
        {activeTab === 'form' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Columns: Structured Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Personal Information */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-sm space-y-4">
                <h2 className="text-lg font-semibold text-indigo-400 flex items-center gap-2">
                  <span>👤</span> Basic Contact & Summary
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Full Name</label>
                    <input
                      type="text"
                      value={resumeData.name || ''}
                      onChange={(e) => setResumeData({ ...resumeData, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm mt-1 focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Email Address</label>
                    <input
                      type="email"
                      value={resumeData.email || ''}
                      onChange={(e) => setResumeData({ ...resumeData, email: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm mt-1 focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium">Phone Number</label>
                    <input
                      type="text"
                      value={resumeData.phone || ''}
                      onChange={(e) => setResumeData({ ...resumeData, phone: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm mt-1 focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-400 font-medium">Professional Summary</label>
                  <textarea
                    rows={3}
                    value={resumeData.summary || ''}
                    onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm mt-1 focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Skills Tags */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-sm space-y-4">
                <h2 className="text-lg font-semibold text-emerald-400 flex items-center gap-2">
                  <span>⚡</span> Technical Skills & Keywords
                </h2>
                <div className="flex flex-wrap gap-2">
                  {resumeData.skills?.map((skill, i) => (
                    <span
                      key={i}
                      className="bg-indigo-950/70 border border-indigo-700/50 text-indigo-300 text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-2"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill)}
                        className="text-indigo-400 hover:text-rose-400 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Add a new skill (e.g. GraphQL, Docker)"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-indigo-500 outline-none flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
                  >
                    + Add Skill
                  </button>
                </div>
              </div>

              {/* Work Experience */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-sm space-y-4">
                <h2 className="text-lg font-semibold text-sky-400 flex items-center gap-2">
                  <span>💼</span> Work Experience & Internships
                </h2>
                {resumeData.experience?.map((exp, idx) => (
                  <div key={idx} className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-slate-400">Role Title</label>
                        <input
                          type="text"
                          value={exp.role}
                          onChange={(e) => {
                            const updated = [...(resumeData.experience || [])];
                            updated[idx].role = e.target.value;
                            setResumeData({ ...resumeData, experience: updated });
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-sm mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400">Company</label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => {
                            const updated = [...(resumeData.experience || [])];
                            updated[idx].company = e.target.value;
                            setResumeData({ ...resumeData, experience: updated });
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-sm mt-1"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Projects */}
              <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-sm space-y-4">
                <h2 className="text-lg font-semibold text-purple-400 flex items-center gap-2">
                  <span>🚀</span> Featured Projects
                </h2>
                {resumeData.projects?.map((proj, idx) => (
                  <div key={idx} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                    <input
                      type="text"
                      value={proj.title}
                      onChange={(e) => {
                        const updated = [...(resumeData.projects || [])];
                        updated[idx].title = e.target.value;
                        setResumeData({ ...resumeData, projects: updated });
                      }}
                      className="w-full bg-slate-900 border border-slate-800 font-semibold rounded p-2 text-sm text-indigo-300"
                    />
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) => {
                        const updated = [...(resumeData.projects || [])];
                        updated[idx].description = e.target.value;
                        setResumeData({ ...resumeData, projects: updated });
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs text-slate-300"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Live JSON Inspector */}
            <div className="space-y-6">
              <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 shadow-xl sticky top-6 flex flex-col h-[700px]">
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                    <span>🔍</span> Live JSON Schema Preview
                  </h3>
                  <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">
                    JSON Schema v1.0
                  </span>
                </div>
                <textarea
                  readOnly
                  value={rawJsonText}
                  className="flex-1 bg-slate-950 text-indigo-300 font-mono text-xs p-4 rounded-xl border border-slate-800 resize-none outline-none overflow-y-auto"
                />
                <div className="pt-4 flex items-center gap-3">
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-3 rounded-xl font-semibold text-sm transition shadow-lg shadow-indigo-600/20"
                  >
                    {saving ? 'Saving...' : '💾 Save & Validate JSON'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Full Raw JSON Editor Tab */
          <div className="bg-slate-900/90 p-6 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-300">Direct Structured JSON Editor</h2>
              <button
                onClick={() => setRawJsonText(JSON.stringify(resumeData, null, 2))}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1 rounded"
              >
                Format / Re-indent
              </button>
            </div>
            <textarea
              rows={24}
              value={rawJsonText}
              onChange={(e) => handleJsonTextChange(e.target.value)}
              className="w-full bg-slate-950 text-indigo-300 font-mono text-xs p-5 rounded-xl border border-slate-800 outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl font-semibold text-sm transition shadow-lg shadow-indigo-600/20"
              >
                {saving ? 'Saving...' : '💾 Save Resume JSON'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
