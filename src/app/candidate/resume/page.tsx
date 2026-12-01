'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import { Upload, FileText, CheckCircle2, Sparkles, AlertCircle } from 'lucide-react';

interface StructuredResumeData {
  name: string | null;
  email: string | null;
  phone: string | null;
  summary: string | null;
  skills: string[];
  education: Array<{ degree: string; institution?: string; year?: string; cgpa?: string }>;
  experience: Array<{ role: string; company?: string; startDate?: string; endDate?: string; description?: string[] }>;
  projects: Array<{ title: string; description?: string; technologies?: string[] }>;
  certifications: string[];
  achievements: string[];
  languages: string[];
}

export default function CandidateResumePage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: 'candidate@interviewai.local',
    role: 'CANDIDATE' as const,
  });

  const [uploading, setUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<StructuredResumeData | null>(null);

  const normalizeParsedData = useCallback((data: any): StructuredResumeData => {
    if (!data) return data;

    let eduArray: any[] = [];
    if (Array.isArray(data.education)) {
      eduArray = data.education;
    } else if (typeof data.education === 'string' && data.education.trim()) {
      eduArray = [{ degree: data.education, institution: data.college || undefined, year: data.graduationYear ? String(data.graduationYear) : undefined }];
    }

    let expArray: any[] = [];
    if (Array.isArray(data.experience)) {
      expArray = data.experience;
    } else if (typeof data.experience === 'string' && data.experience.trim()) {
      expArray = [{ role: data.experience }];
    }

    let projArray: any[] = [];
    if (Array.isArray(data.projects)) {
      projArray = data.projects;
    }

    return {
      name: data.name || null,
      email: data.email || null,
      phone: data.phone || null,
      summary: data.summary || null,
      skills: Array.isArray(data.skills) ? data.skills : [],
      education: eduArray,
      experience: expArray,
      projects: projArray,
      certifications: Array.isArray(data.certifications) ? data.certifications : [],
      achievements: Array.isArray(data.achievements) ? data.achievements : [],
      languages: Array.isArray(data.languages) ? data.languages : [],
    };
  }, []);

  const loadCandidateResume = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/resumes/${userId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.resume && data.resume.structured_json) {
          const parsed = typeof data.resume.structured_json === 'string'
            ? JSON.parse(data.resume.structured_json)
            : data.resume.structured_json;
          setParsedData(normalizeParsedData(parsed));
        }
      }
    } catch (err) {
      console.warn('No uploaded resume found for candidate:', err);
    }
  }, [normalizeParsedData]);

  const fetchSessionAndResume = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      if (meRes.ok) {
        const userData = await meRes.json();
        if (userData.user) {
          setCurrentUser(userData.user);
          loadCandidateResume(userData.user.id);
        }
      }
    } catch (e) {
      console.warn('Could not fetch user session:', e);
    }
  }, [loadCandidateResume]);

  useEffect(() => {
    fetchSessionAndResume();
  }, [fetchSessionAndResume]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/resumes/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.parsedData) {
        setParsedData(normalizeParsedData(data.parsedData));
        setSuccessMsg('Resume uploaded and structured skills extracted successfully!');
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

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Resume Upload & Skill Extraction</h2>
            <p className="text-xs text-slate-400 mt-1">
              Upload your PDF, DOCX, or TXT resume file to extract real technical skills, work experience, and education.
            </p>
          </div>

          {/* Upload Dropzone */}
          <div className="bg-slate-900 border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-2xl p-8 text-center space-y-4 transition shadow-xl">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center mx-auto">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Upload Resume (PDF, DOCX, TXT)</p>
              <p className="text-xs text-slate-400 mt-1">Max file size 10MB • Real text parsing & skill extraction</p>
            </div>
            <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg cursor-pointer">
              <span>{uploading ? 'Parsing Resume...' : 'Select Resume File'}</span>
              <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleFileUpload} className="hidden" />
            </label>

            {successMsg && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-4 bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs rounded-xl flex items-center justify-center gap-2 max-w-lg mx-auto">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Extracted Information Display */}
          {parsedData ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-400" />
                    Parsed Resume Content
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Name: <span className="text-indigo-300 font-semibold">{parsedData.name || 'Not provided'}</span> • Email: <span className="text-slate-300">{parsedData.email || 'Not provided'}</span>
                  </p>
                </div>
                <Badge variant="success">Parsed Successfully</Badge>
              </div>

              {/* Summary */}
              {parsedData.summary && (
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Professional Summary</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{parsedData.summary}</p>
                </div>
              )}

              {/* Skills */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Extracted Skills ({parsedData.skills?.length || 0})
                </h4>
                {Array.isArray(parsedData.skills) && parsedData.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {parsedData.skills.map((skill, idx) => (
                      <Badge key={idx} variant="primary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">No specific technical skills extracted from text.</p>
                )}
              </div>

              {/* Education */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">
                  Education Background
                </h4>
                {Array.isArray(parsedData.education) && parsedData.education.length > 0 ? (
                  parsedData.education.map((edu, idx) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                      <p className="text-white font-semibold">{edu.degree || (typeof edu === 'string' ? edu : 'Education entry')}</p>
                      {edu.institution && <p className="text-slate-400">{edu.institution}</p>}
                      {edu.year && <p className="text-slate-500 text-[11px]">{edu.year}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 italic">No education entries found.</p>
                )}
              </div>

              {/* Experience */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">
                  Work Experience
                </h4>
                {Array.isArray(parsedData.experience) && parsedData.experience.length > 0 ? (
                  parsedData.experience.map((exp, idx) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1">
                      <p className="text-indigo-300 font-semibold">{exp.role || (typeof exp === 'string' ? exp : 'Experience entry')} {exp.company ? `at ${exp.company}` : ''}</p>
                      {exp.startDate && <p className="text-slate-500 text-[11px]">{exp.startDate} - {exp.endDate || 'Present'}</p>}
                      {Array.isArray(exp.description) && exp.description.map((desc, dIdx) => (
                        <p key={dIdx} className="text-slate-300 text-[11px]">° {desc}</p>
                      ))}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 italic">No work experience entries found.</p>
                )}
              </div>

              {/* Projects */}
              {Array.isArray(parsedData.projects) && parsedData.projects.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-bold text-slate-400 uppercase tracking-wider text-[10px]">Projects</h4>
                  {parsedData.projects.map((proj, idx) => (
                    <div key={idx} className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                      <p className="text-sky-300 font-semibold">{proj.title || (typeof proj === 'string' ? proj : 'Project entry')}</p>
                      {proj.description && <p className="text-slate-300 text-[11px] mt-1">{proj.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">No Resume Uploaded Yet</p>
              <p className="text-xs text-slate-500">
                Upload your PDF, DOCX, or TXT resume above to view structured parsing results.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
