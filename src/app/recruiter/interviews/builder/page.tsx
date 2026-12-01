'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import {
  Sparkles,
  Briefcase,
  User,
  FileText,
  SlidersHorizontal,
  Bot,
  CheckCircle2,
  Trash2,
  Plus,
  Send,
  ArrowRight,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';

export default function RecruiterInterviewBuilderPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const totalSteps = 10;

  // Form State
  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedCandId, setSelectedCandId] = useState('');
  const [interviewType, setInterviewType] = useState('AI_VIDEO');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [expiryDate, setExpiryDate] = useState('2026-09-30');

  // Jobs & Candidates list
  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [candidateResumeInfo, setCandidateResumeInfo] = useState<any>(null);

  // Generated Questions Review List (No hardcoded demo questions)
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const [sentLinkUrl, setSentLinkUrl] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<'SENT' | 'EMAIL_NOT_CONFIGURED' | 'EMAIL_SEND_FAILED' | null>(null);
  const [emailErrorMessage, setEmailErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter User',
    email: 'recruiter@interviewai.local',
    role: 'RECRUITER' as const,
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });

    fetch('/api/jobs?view=selector')
      .then((res) => res.json())
      .then((d) => {
        if (d.jobs && d.jobs.length > 0) {
          setJobs(d.jobs);
          setSelectedJobId(d.jobs[0].id);
        }
      });

    fetch('/api/candidates?view=resume-picker')
      .then((res) => res.json())
      .then((d) => {
        if (d.candidates && d.candidates.length > 0) {
          setCandidates(d.candidates);
          const firstCandId = d.candidates[0].id;
          setSelectedCandId(firstCandId);
          loadCandidateResume(firstCandId);
        }
      });
  }, []);

  const loadCandidateResume = async (candId: string) => {
    setCandidateResumeInfo(null);
    setGenerationError(null);
    try {
      const res = await fetch(`/api/resumes/${candId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.resume && data.resume.structured_json) {
          const parsed = typeof data.resume.structured_json === 'string'
            ? JSON.parse(data.resume.structured_json)
            : data.resume.structured_json;
          setCandidateResumeInfo(parsed);
          return;
        }
      }
    } catch (e) {
      console.warn('Could not load candidate resume:', e);
    }
    setCandidateResumeInfo(null);
    setGenerationError('Candidate resume is required to generate personalized interview questions.');
  };

  const handleCandidateChange = (candId: string) => {
    setSelectedCandId(candId);
    loadCandidateResume(candId);
  };

  const handleGenerateQuestions = async () => {
    setIsGenerating(true);
    setGenerationError(null);
    setStep(5); // AI Generating screen

    try {
      const res = await fetch('/api/interviews/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateId: selectedCandId,
          jobId: selectedJobId,
          totalQuestions: numQuestions,
          difficulty,
        }),
      });

      const data = await res.json();

      if (res.ok && data.questions) {
        setGeneratedQuestions(data.questions);
        setStep(6); // Question Review step
      } else {
        setGenerationError(data.error || 'Candidate resume is required to generate personalized interview questions.');
        setStep(4);
      }
    } catch (err: any) {
      console.error(err);
      setGenerationError('Failed to connect to question generation service.');
      setStep(4);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendInterview = async () => {
    setIsSending(true);
    try {
      const selectedJob = jobs.find((j) => j.id === selectedJobId);
      const selectedCand = candidates.find((c) => c.id === selectedCandId);

      // Create Interview Session saving the recruiter-reviewed questions
      const createRes = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: selectedJobId,
          candidateId: selectedCandId,
          type: interviewType,
          title: `AI Video Interview for ${selectedJob?.title || 'Job Requisition'}`,
          totalQuestions: generatedQuestions.length,
          difficulty,
          questions: generatedQuestions,
        }),
      });

      const createData = await createRes.json();
      const interviewId = createData.interviewId;

      // Send Invitation and Generate Token Link
      const sendRes = await fetch(`/api/interviews/${interviewId}/send`, { method: 'POST' });
      const sendData = await sendRes.json();

      if (sendData.invitationUrl) {
        setSentLinkUrl(sendData.invitationUrl);
        if (sendData.emailSent) {
          setEmailStatus('SENT');
          setEmailErrorMessage(null);
        } else {
          setEmailStatus(sendData.error || 'EMAIL_NOT_CONFIGURED');
          setEmailErrorMessage(sendData.message || 'Email service is not configured.');
        }
        setStep(10); // Confirmation Completed step
      } else {
        setGenerationError(sendData.message || 'Failed to generate interview invitation.');
        setStep(9);
      }
    } catch (e) {
      console.error(e);
      setGenerationError('Failed to send interview invitation.');
      setStep(9);
    } finally {
      setIsSending(false);
    }
  };

  const selectedJobObj = jobs.find((j) => j.id === selectedJobId) || jobs[0];
  const selectedCandObj = candidates.find((c) => c.id === selectedCandId) || candidates[0];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                10-Step AI Video Interview Builder
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Generate candidate-personalized interview questions by analyzing candidate resume and job requirements.
              </p>
            </div>
            <Badge variant="primary">Step {step} of 10</Badge>
          </div>

          {/* Stepper Progress Bar */}
          <div className="w-full bg-slate-900 border border-slate-800 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full transition-all duration-300"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            ></div>
          </div>

          {generationError && (
            <div className="bg-rose-950/40 border border-rose-800/50 p-4 rounded-xl flex items-center justify-between gap-4 text-xs text-rose-200 max-w-3xl">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{generationError}</span>
              </div>
              <Link
                href="/recruiter/resume-review"
                className="bg-rose-900/60 hover:bg-rose-800 text-rose-100 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap"
              >
                Upload Candidate Resume →
              </Link>
            </div>
          )}

          {/* Builder Step Form Content */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6 max-w-3xl">
            {/* Step 1: Select Job */}
            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-indigo-400" />
                  Step 1: Select Target Job Requisition
                </h3>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-300">Choose Job Position:</label>
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} ({j.department}) - Required: {j.required_skills}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pt-4 flex justify-end">
                  <button
                    onClick={() => setStep(2)}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg"
                  >
                    Next: Select Candidate <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Select Candidate */}
            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-purple-400" />
                  Step 2: Select Candidate Applicant
                </h3>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-300">Choose Candidate:</label>
                  <select
                    value={selectedCandId}
                    onChange={(e) => handleCandidateChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pt-4 flex justify-between">
                  <button
                    onClick={() => setStep(1)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg"
                  >
                    Next: Resume & Skills <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Resume Confirmation */}
            {step === 3 && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-400" />
                  Step 3: Confirm Candidate Resume & Extracted Skills
                </h3>
                {candidateResumeInfo ? (
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3 text-xs">
                    <div>
                      <p className="font-bold text-white">{candidateResumeInfo.name || selectedCandObj?.name} Resume Summary</p>
                      <p className="text-slate-400">{candidateResumeInfo.email || selectedCandObj?.email}</p>
                    </div>
                    {candidateResumeInfo.summary && (
                      <p className="text-slate-300 leading-relaxed">{candidateResumeInfo.summary}</p>
                    )}
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {Array.isArray(candidateResumeInfo.skills) && candidateResumeInfo.skills.length > 0 ? (
                        candidateResumeInfo.skills.map((skill: string, idx: number) => (
                          <Badge key={idx} variant="primary">
                            {skill}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-slate-500 italic">No specific technical skills extracted</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 bg-rose-950/30 border border-rose-800/50 rounded-xl space-y-3 text-xs text-rose-200">
                    <p className="font-bold text-rose-300">⚠️ No Resume Uploaded for Candidate</p>
                    <p className="text-slate-300">
                      Candidate {selectedCandObj?.name} has not uploaded a resume yet. Personalized AI questions require candidate resume data.
                    </p>
                    <Link
                      href="/recruiter/resume-review"
                      className="inline-block bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-lg transition"
                    >
                      Upload / Edit Candidate Resume →
                    </Link>
                  </div>
                )}
                <div className="pt-4 flex justify-between">
                  <button
                    onClick={() => setStep(2)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(4)}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg"
                  >
                    Next: Configure Parameters <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Configure Interview */}
            {step === 4 && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-amber-400" />
                  Step 4: Configure Interview Type & Parameters
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Interview Type</label>
                    <select
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="AI_VIDEO">AI Video Interview</option>
                      <option value="AI_TECHNICAL">AI Technical Assessment</option>
                      <option value="AI_HR">AI HR & Cultural Assessment</option>
                      <option value="AI_SCREENING">AI Screening Round</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Number of Questions</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Expiry Date</label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    onClick={() => setStep(3)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleGenerateQuestions}
                    disabled={isGenerating}
                    className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    <Bot className="w-4 h-4" />
                    <span>{isGenerating ? 'Generating AI Questions...' : 'Generate Personalized Questions'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: AI Generating */}
            {step === 5 && (
              <div className="py-12 text-center space-y-4">
                <Bot className="w-12 h-12 text-purple-400 animate-bounce mx-auto" />
                <h3 className="text-base font-bold text-white">AI is Analyzing Candidate Resume & Job Description...</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Cross-referencing {selectedCandObj?.name}&apos;s real resume projects, work experience, and skills against {selectedJobObj?.title} requirements...
                </p>
              </div>
            )}

            {/* Step 6: Review & Edit Questions */}
            {step === 6 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    Step 6: Review & Customize AI Generated Questions ({generatedQuestions.length})
                  </h3>
                  <button
                    onClick={() =>
                      setGeneratedQuestions([
                        ...generatedQuestions,
                        {
                          question_text: 'Describe how you ensure system reliability and error handling in your projects.',
                          category: 'Technical',
                          difficulty: 'MEDIUM',
                          target_skill: 'General Engineering',
                          reason: 'Recruiter custom added question.',
                          resume_reference: 'Recruiter Custom Question',
                        },
                      ])
                    }
                    className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Question
                  </button>
                </div>

                <div className="space-y-4 max-h-[420px] overflow-y-auto pr-2">
                  {generatedQuestions.map((q, idx) => (
                    <div key={idx} className="p-4 bg-slate-950 rounded-xl border border-slate-800/90 space-y-3 shadow-md">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-indigo-400 text-xs">Question #{idx + 1}</span>
                          <span className="text-[10px] font-semibold bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                            {q.category || 'Technical'}
                          </span>
                          <span className="text-[10px] font-semibold bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded border border-indigo-800/50">
                            Skill: {q.target_skill || 'Software'}
                          </span>
                          <span className="text-[10px] font-semibold bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                            {q.difficulty || 'MEDIUM'}
                          </span>
                        </div>
                        <button
                          onClick={() => setGeneratedQuestions(generatedQuestions.filter((_, i) => i !== idx))}
                          className="text-rose-400 hover:text-rose-300 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        value={q.question_text || q.question || ''}
                        onChange={(e) => {
                          const updated = [...generatedQuestions];
                          updated[idx].question_text = e.target.value;
                          setGeneratedQuestions(updated);
                        }}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white font-medium focus:ring-1 focus:ring-indigo-500 outline-none"
                      />

                      {/* Resume Reference & Reason metadata */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-900">
                        {q.resume_reference && (
                          <div className="bg-amber-950/20 border border-amber-800/30 p-2 rounded text-amber-200">
                            <span className="font-bold text-amber-400">📌 Resume Match: </span>
                            {q.resume_reference}
                          </div>
                        )}
                        {q.reason && (
                          <div className="bg-sky-950/20 border border-sky-800/30 p-2 rounded text-sky-200">
                            <span className="font-bold text-sky-400">🎯 Why Asked: </span>
                            {q.reason}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    onClick={() => setStep(4)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(9)}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 shadow-lg"
                  >
                    Next: Preview Candidate Experience <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 9: Candidate Experience Preview */}
            {step === 9 && (
              <div className="space-y-4">
                <h3 className="text-base font-bold text-white">Step 9: Candidate Experience Preview</h3>
                <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3 text-xs">
                  <Badge variant="success">Candidate Portal View Preview</Badge>
                  <h4 className="text-lg font-bold text-white">
                    {selectedJobObj?.title || 'Senior Software Engineer'}
                  </h4>
                  <p className="text-slate-400">
                    Candidate: {selectedCandObj?.name || 'Candidate'} ({selectedCandObj?.email})
                  </p>
                  <p className="text-slate-400">Duration: {durationMinutes} Minutes • {generatedQuestions.length} Questions</p>
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    onClick={() => setStep(6)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleSendInterview}
                    disabled={isSending}
                    className="px-8 py-3 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl transition shadow-xl flex items-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSending ? 'Generating Link & Sending Email...' : 'Send Interview Invitation'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 10: Confirmation & Unique Token Link */}
            {step === 10 && sentLinkUrl && (
              <div className="space-y-4 text-center py-4">
                {emailStatus === 'SENT' ? (
                  <>
                    <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-bold text-white">✓ Interview Invitation Sent!</h3>
                    <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                      Unique secure interview token link generated and real email invitation delivered to candidate inbox.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-bold text-amber-300">⚠️ Email Service Not Configured</h3>
                    <div className="p-3 bg-amber-950/40 border border-amber-800/50 rounded-xl text-xs text-amber-200 max-w-md mx-auto text-left leading-relaxed">
                      <p className="font-semibold mb-1">Email Delivery Note:</p>
                      <p>{emailErrorMessage || 'Email service is not configured. Add SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) to environment variables and restart the server.'}</p>
                    </div>
                  </>
                )}

                <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-xs text-left space-y-2">
                  <span className="text-slate-500 font-medium block">Unique Candidate Token Link (Manual Access):</span>
                  <div className="flex items-center gap-2 bg-slate-900 p-2.5 rounded-lg border border-slate-800 font-mono text-[11px] text-indigo-400 break-all">
                    <span>{sentLinkUrl}</span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-center gap-3">
                  <a
                    href={sentLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition inline-flex items-center gap-2 shadow-lg"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Public Candidate Link
                  </a>
                  <button
                    onClick={() => router.push('/recruiter/dashboard')}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                  >
                    Return to Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
