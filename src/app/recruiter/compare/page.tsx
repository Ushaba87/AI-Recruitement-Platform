'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { SkillsRadarChart } from '@/components/charts/AnalyticsCharts';
import {
  GitCompare,
  Briefcase,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  User,
  FileText,
  Mail,
  MapPin,
  GraduationCap,
  Camera,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Info,
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import Link from 'next/link';

interface JobOption {
  id: string;
  title: string;
  department: string;
}

interface ComparedCandidate {
  id: string;
  applicationId: string;
  name: string;
  email: string;
  phone: string | null;
  location: string | null;
  degree: string | null;
  college: string | null;
  graduationYear: number | null;
  educationDetails: string[];
  bio: string | null;
  applicationStatus: string;
  resumeMatchScore: number | null;
  interviewId: string | null;
  interviewStatus: string;
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  problemSolvingScore: number | null;
  eyeContactScore: number | null;
  cameraProctoring: {
    answeredResponses: number;
    videoRecordedResponses: number;
    faceNotDetected: number;
    multipleFaces: number;
    lookingAway: number;
    cameraInterrupted: number;
    tabSwitches: number;
  } | null;
  summaryFeedback: string | null;
  strengths: string | null;
  improvementAreas: string | null;
  topSkills: string[];
  appliedAt: string;
}

interface ComparisonData {
  job: {
    id: string;
    title: string;
    department: string;
    location: string;
    requiredSkills: string[];
  };
  candidates: ComparedCandidate[];
}

export default function RecruiterComparePage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  const [jobs, setJobs] = useState<JobOption[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [comparisonData, setComparisonData] = useState<ComparisonData | null>(null);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);

  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Status Modal State
  const [statusModalCandidate, setStatusModalCandidate] = useState<ComparedCandidate | null>(null);
  const [targetStatus, setTargetStatus] = useState<string>('SELECTED');
  const [statusReason, setStatusReason] = useState<string>('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Detail Modal State
  const [detailModalCandidate, setDetailModalCandidate] = useState<ComparedCandidate | null>(null);

  // 1. Load current user and job listings
  useEffect(() => {
    async function initData() {
      try {
        setLoadingJobs(true);
        // Load User Session
        const userRes = await fetch('/api/auth/me');
        if (userRes.ok) {
          const userData = await userRes.json();
          if (userData.user) {
            setCurrentUser({
              name: userData.user.name || 'Recruiter',
              email: userData.user.email || '',
              role: 'RECRUITER',
            });
          }
        }

        // Load Jobs
        const jobsRes = await fetch('/api/jobs?view=selector');
        if (jobsRes.ok) {
          const jobsData = await jobsRes.json();
          const jobList = jobsData.jobs || [];
          setJobs(jobList);
          if (jobList.length > 0) {
            setSelectedJobId(jobList[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to initialize page data:', err);
      } finally {
        setLoadingJobs(false);
      }
    }
    initData();
  }, []);

  // 2. Load candidate comparison when selectedJobId changes
  useEffect(() => {
    if (!selectedJobId) {
      setComparisonData(null);
      setSelectedCandidateIds([]);
      return;
    }

    async function fetchComparison() {
      setLoadingCandidates(true);
      setError(null);
      try {
        const res = await fetch(`/api/candidates/compare?jobId=${selectedJobId}`);
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || 'Failed to load candidates for comparison');
          setComparisonData(null);
          setSelectedCandidateIds([]);
          return;
        }

        setComparisonData(data);
        // Default select all loaded candidates for matrix display (up to 4)
        const candIds = (data.candidates || []).map((c: ComparedCandidate) => c.id);
        setSelectedCandidateIds(candIds);
      } catch (err: any) {
        console.error('Error fetching comparison:', err);
        setError('Unable to load candidates due to a network error.');
        setComparisonData(null);
        setSelectedCandidateIds([]);
      } finally {
        setLoadingCandidates(false);
      }
    }

    fetchComparison();
  }, [selectedJobId]);

  // Handle candidate selection checkbox toggle
  const toggleCandidateSelection = (id: string) => {
    setSelectedCandidateIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Trigger Status Change Modal
  const openStatusModal = (cand: ComparedCandidate, newStat: string) => {
    setStatusModalCandidate(cand);
    setTargetStatus(newStat);
    setStatusReason('');
  };

  // Perform Candidate Status Update
  const handleConfirmStatusChange = async () => {
    if (!statusModalCandidate) return;

    setUpdatingStatus(true);
    setActionSuccess(null);
    try {
      const res = await fetch(`/api/applications/${statusModalCandidate.applicationId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          reason: statusReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to update candidate status');
        return;
      }

      setActionSuccess(`Successfully updated status for ${statusModalCandidate.name} to ${targetStatus}`);
      setStatusModalCandidate(null);

      // Refresh comparison candidates list
      if (selectedJobId) {
        const refreshRes = await fetch(`/api/candidates/compare?jobId=${selectedJobId}`);
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          setComparisonData(refreshData);
        }
      }
    } catch (err) {
      console.error('Error updating status:', err);
      alert('An unexpected error occurred while updating status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Helper for Status Badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SELECTED':
      case 'HIRED':
        return <Badge variant="success">Hired / Selected</Badge>;
      case 'SHORTLISTED':
        return <Badge variant="primary">Shortlisted</Badge>;
      case 'REJECTED':
        return <Badge variant="danger">Rejected</Badge>;
      case 'INTERVIEW_COMPLETED':
        return <Badge variant="warning">Interview Completed</Badge>;
      case 'INTERVIEW_INVITED':
      case 'INTERVIEW_STARTED':
        return <Badge variant="info">Interview Active</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  // Filter candidates selected for display
  const activeComparisonCandidates = (comparisonData?.candidates || []).filter((c) =>
    selectedCandidateIds.includes(c.id)
  );

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Header & Job Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-indigo-400" />
                Recruiter Candidate Comparison Matrix
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Database-driven candidate evaluation comparing resume scores, AI interview performance, and competency metrics.
              </p>
            </div>

            {/* Job Select Dropdown */}
            <div className="flex items-center gap-3">
              <label htmlFor="job-select" className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                <Briefcase className="w-4 h-4 text-indigo-400" />
                Select Job:
              </label>
              {loadingJobs ? (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-500" /> Loading jobs...
                </div>
              ) : (
                <select
                  id="job-select"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="bg-slate-950 text-white text-xs border border-slate-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none max-w-xs font-medium"
                >
                  {jobs.length === 0 ? (
                    <option value="">No jobs available</option>
                  ) : (
                    jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} ({j.department})
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>
          </div>

          {/* Success Notification Banner */}
          {actionSuccess && (
            <div className="p-4 bg-emerald-950/60 border border-emerald-800 text-emerald-300 rounded-xl text-xs flex items-center justify-between shadow">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
              <button onClick={() => setActionSuccess(null)} className="text-emerald-400 hover:text-white font-bold">
                ✕
              </button>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-4 bg-rose-950/60 border border-rose-800 text-rose-300 rounded-xl text-xs flex items-center gap-2 shadow">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Loading Candidates State */}
          {loadingCandidates && (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mx-auto" />
              <p className="text-xs text-slate-400">Loading candidate metrics for selected job from database...</p>
            </div>
          )}

          {/* Empty Job Listings State */}
          {!loadingJobs && jobs.length === 0 && (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3 p-6">
              <Briefcase className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">No Job Postings Found</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                No active job postings were found in your organization. Create a job posting to start receiving applicants and comparing candidate scores.
              </p>
            </div>
          )}

          {/* Empty Applicants State */}
          {!loadingCandidates && comparisonData && comparisonData.candidates.length === 0 && (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3 p-6">
              <User className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">No Candidates Found</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                No candidates have applied to <span className="text-indigo-400 font-semibold">{comparisonData.job.title}</span> yet. When candidates apply and take interviews, their evaluation matrix will appear here.
              </p>
            </div>
          )}

          {/* Candidates Available Content */}
          {!loadingCandidates && comparisonData && comparisonData.candidates.length > 0 && (
            <div className="space-y-6">
              {/* Candidate Selection Checklist */}
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-4 h-4 text-indigo-400" />
                    Select Applicants to Compare ({selectedCandidateIds.length} of {comparisonData.candidates.length} Selected)
                  </h3>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  {comparisonData.candidates.map((cand) => (
                    <label
                      key={cand.id}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
                        selectedCandidateIds.includes(cand.id)
                          ? 'bg-indigo-950/60 border-indigo-600 text-white font-medium'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedCandidateIds.includes(cand.id)}
                        onChange={() => toggleCandidateSelection(cand.id)}
                        className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{cand.name}</span>
                      <span className="text-[10px] text-slate-500">({cand.applicationStatus})</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Matrix Table */}
              {activeComparisonCandidates.length === 0 ? (
                <div className="py-12 text-center bg-slate-900 border border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-400">Please check at least one candidate above to view the matrix.</p>
                </div>
              ) : (
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto shadow-xl">
                  <table className="w-full text-left text-xs text-slate-300 min-w-[700px]">
                    <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-800">
                      <tr>
                        <th className="px-6 py-4 w-1/4">Metric / Dimension</th>
                        {activeComparisonCandidates.map((cand) => (
                          <th key={cand.id} className="px-6 py-4 text-center border-l border-slate-800 min-w-[200px]">
                            <span className="text-sm font-bold text-white block">{cand.name}</span>
                            <span className="text-[10px] text-slate-400 block font-normal truncate max-w-[180px] mx-auto">
                              {cand.email}
                            </span>
                            <div className="mt-1">{getStatusBadge(cand.applicationStatus)}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium">
                      {/* Degree / Education */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400 font-semibold">Education & Degree</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800 text-slate-300">
                            {c.educationDetails.length > 0 ? (
                              <div className="space-y-1 text-left">
                                {c.educationDetails.map((detail, index) => (
                                  <div key={`${c.id}-education-${index}`} className="text-slate-200">{detail}</div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-500 font-normal italic">No education details in profile or resume</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Resume Match */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400 font-semibold">Resume-JD Match %</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.resumeMatchScore !== null ? (
                              <span className="font-bold text-emerald-400 text-sm">{c.resumeMatchScore}%</span>
                            ) : (
                              <span className="text-slate-500 font-normal italic">Not available</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Overall Score */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400 font-semibold">AI Interview Overall Score</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.overallScore !== null ? (
                              <span className="font-bold text-indigo-400 text-sm">{c.overallScore}/100</span>
                            ) : (
                              <span className="text-slate-500 font-normal italic">
                                {c.interviewStatus === 'COMPLETED' ? 'Evaluation: Not available' : `Interview: ${c.interviewStatus}`}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Technical Score */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400">Technical Depth Score</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.technicalScore !== null ? (
                              <span>{c.technicalScore}/100</span>
                            ) : (
                              <span className="text-slate-500 font-normal italic">Not available</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Communication Score */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400">Communication & Clarity</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.communicationScore !== null ? (
                              <span>{c.communicationScore}/100</span>
                            ) : (
                              <span className="text-slate-500 font-normal italic">Not available</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Problem Solving Score */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400">Problem Solving & Algo</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.problemSolvingScore !== null ? (
                              <span>{c.problemSolvingScore}/100</span>
                            ) : (
                              <span className="text-slate-500 font-normal italic">Not available</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Camera and proctoring evidence */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400">Camera & Proctoring</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-left border-l border-slate-800">
                            {c.cameraProctoring ? (
                              <div className="space-y-2">
                                <div className="flex items-center justify-center gap-1.5 text-slate-200">
                                  <Camera className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>Video answers recorded: <strong className="text-cyan-300">{c.cameraProctoring.videoRecordedResponses}/{c.cameraProctoring.answeredResponses}</strong></span>
                                </div>
                                <div className="flex flex-wrap justify-center gap-1.5 text-[10px] text-slate-300">
                                  <span className="rounded-full bg-slate-950 px-2 py-1">Face missing: {c.cameraProctoring.faceNotDetected}</span>
                                  <span className="rounded-full bg-slate-950 px-2 py-1">Multiple faces: {c.cameraProctoring.multipleFaces}</span>
                                  <span className="rounded-full bg-slate-950 px-2 py-1">Looking away: {c.cameraProctoring.lookingAway}</span>
                                  <span className="rounded-full bg-slate-950 px-2 py-1">Camera interrupted: {c.cameraProctoring.cameraInterrupted}</span>
                                  <span className="rounded-full bg-slate-950 px-2 py-1">Tab switches: {c.cameraProctoring.tabSwitches}</span>
                                </div>
                                {c.cameraProctoring.answeredResponses === 0 && (
                                  <p className="text-center text-[10px] text-slate-500">No interview responses recorded yet.</p>
                                )}
                              </div>
                            ) : (
                              <span className="block text-center text-slate-500 font-normal italic">No interview record</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Top Demonstrated Skills */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400 font-semibold">Top Demonstrated Skills</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800">
                            {c.topSkills && c.topSkills.length > 0 ? (
                              <div className="flex flex-wrap gap-1 justify-center">
                                {c.topSkills.map((sk, sIdx) => (
                                  <Badge key={sIdx} variant="secondary" size="sm">
                                    {sk}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-500 font-normal italic">Not available</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Recruiter Hiring Decision Actions */}
                      <tr>
                        <td className="px-6 py-4 text-slate-400 font-semibold">Recruiter Hiring Decision</td>
                        {activeComparisonCandidates.map((c) => (
                          <td key={c.id} className="px-6 py-4 text-center border-l border-slate-800 space-y-2">
                            <div className="flex flex-col gap-1.5 items-center">
                              <button
                                onClick={() => openStatusModal(c, 'SELECTED')}
                                className="w-full max-w-[160px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow flex items-center justify-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Select & Make Offer
                              </button>

                              <div className="flex items-center gap-1 w-full justify-center">
                                <button
                                  onClick={() => openStatusModal(c, 'SHORTLISTED')}
                                  className="px-2.5 py-1 bg-indigo-950 border border-indigo-700 hover:bg-indigo-900 text-indigo-300 rounded text-[11px] font-medium transition"
                                >
                                  Shortlist
                                </button>
                                <button
                                  onClick={() => openStatusModal(c, 'REJECTED')}
                                  className="px-2.5 py-1 bg-rose-950 border border-rose-800 hover:bg-rose-900 text-rose-300 rounded text-[11px] font-medium transition"
                                >
                                  Reject
                                </button>
                              </div>

                              <button
                                onClick={() => setDetailModalCandidate(c)}
                                className="text-[11px] text-indigo-400 hover:underline flex items-center gap-1 pt-1"
                              >
                                <Info className="w-3 h-3" /> View Candidate Details
                              </button>
                            </div>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Radar Chart Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {activeComparisonCandidates.map((cand) => {
                  const radarData = [];
                  if (cand.technicalScore !== null) radarData.push({ subject: 'Technical Depth', score: cand.technicalScore });
                  if (cand.communicationScore !== null) radarData.push({ subject: 'Communication', score: cand.communicationScore });
                  if (cand.problemSolvingScore !== null) radarData.push({ subject: 'Problem Solving', score: cand.problemSolvingScore });
                  if (cand.eyeContactScore !== null) radarData.push({ subject: 'Eye Contact', score: cand.eyeContactScore });

                  return (
                    <div key={cand.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 shadow-xl">
                      <h4 className="text-sm font-bold text-white flex items-center justify-between border-b border-slate-800 pb-2">
                        <span>{cand.name} Competency Radar</span>
                        {cand.overallScore !== null ? (
                          <Badge variant="primary">{cand.overallScore}/100 Overall Score</Badge>
                        ) : (
                          <Badge variant="secondary">Scores Pending</Badge>
                        )}
                      </h4>

                      {radarData.length > 0 ? (
                        <SkillsRadarChart data={radarData} />
                      ) : (
                        <div className="h-64 flex items-center justify-center text-xs text-slate-500 italic">
                          Interview scores not yet available for {cand.name}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Confirmation Status Modal */}
      {statusModalCandidate && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                Confirm Candidate Status Change
              </h3>
              <button
                onClick={() => setStatusModalCandidate(null)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p>
                Are you sure you want to update <span className="font-bold text-white">{statusModalCandidate.name}</span>&apos;s application status for position <span className="font-semibold text-indigo-400">{comparisonData?.job.title}</span> to:
              </p>

              <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-center font-bold text-sm text-indigo-300">
                {targetStatus}
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Status Note / Reason (Optional):</label>
                <textarea
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="e.g. Selected after high technical score in AI interview"
                  rows={3}
                  className="w-full bg-slate-950 text-white border border-slate-800 rounded-lg p-2 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <p className="text-[11px] text-slate-500 italic">
                This action will update the application in the database, record CandidateStatusHistory, and notify the candidate.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setStatusModalCandidate(null)}
                disabled={updatingStatus}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmStatusChange}
                disabled={updatingStatus}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-2"
              >
                {updatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm Change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Details Modal */}
      {detailModalCandidate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-indigo-400" />
                  {detailModalCandidate.name} Profile & Evaluation
                </h3>
                <p className="text-xs text-slate-400">{detailModalCandidate.email}</p>
              </div>
              <button
                onClick={() => setDetailModalCandidate(null)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4 bg-slate-950 p-4 rounded-xl border border-slate-800">
                <div>
                  <span className="text-slate-500 block">Phone:</span>
                  <span className="text-white font-medium">{detailModalCandidate.phone || 'Not available'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Location:</span>
                  <span className="text-white font-medium">{detailModalCandidate.location || 'Not available'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Degree / Education:</span>
                  <span className="text-white font-medium">{detailModalCandidate.degree || 'Not available'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">College / Institution:</span>
                  <span className="text-white font-medium">{detailModalCandidate.college || 'Not available'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Graduation Year:</span>
                  <span className="text-white font-medium">{detailModalCandidate.graduationYear || 'Not available'}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-bold text-slate-300">Education History:</h4>
                {detailModalCandidate.educationDetails.length > 0 ? (
                  <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950 p-3 text-slate-300">
                    {detailModalCandidate.educationDetails.map((detail, index) => (
                      <p key={`${detailModalCandidate.id}-education-detail-${index}`}>{detail}</p>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">No education details in profile or resume.</p>
                )}
              </div>

              {/* Skills */}
              <div className="space-y-1.5">
                <h4 className="font-bold text-slate-300">Parsed Resume Skills:</h4>
                {detailModalCandidate.topSkills && detailModalCandidate.topSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {detailModalCandidate.topSkills.map((sk, idx) => (
                      <Badge key={idx} variant="primary">
                        {sk}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Not available</p>
                )}
              </div>

              {/* AI Evaluation */}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <h4 className="font-bold text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  AI Interview Evaluation Summary
                </h4>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-slate-300">
                  {detailModalCandidate.summaryFeedback || 'Evaluation summary not available.'}
                </div>
              </div>

              {/* Strengths & Areas for Improvement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-emerald-950/30 border border-emerald-900/60 p-3 rounded-lg">
                  <h5 className="font-bold text-emerald-400 mb-1">Key Strengths:</h5>
                  <p className="text-slate-300">{detailModalCandidate.strengths || 'Not available'}</p>
                </div>
                <div className="bg-amber-950/30 border border-amber-900/60 p-3 rounded-lg">
                  <h5 className="font-bold text-amber-400 mb-1">Areas for Improvement:</h5>
                  <p className="text-slate-300">{detailModalCandidate.improvementAreas || 'Not available'}</p>
                </div>
              </div>

              {/* Link to Full Report */}
              {detailModalCandidate.interviewId && (
                <div className="pt-2 text-right">
                  <Link
                    href={`/recruiter/interviews/${detailModalCandidate.interviewId}/report`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition"
                  >
                    Open Complete Interview Report <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
