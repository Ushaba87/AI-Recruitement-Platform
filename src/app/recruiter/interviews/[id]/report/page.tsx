'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Badge } from '@/components/common/Badge';
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Video,
  ShieldCheck,
  UserCheck,
  Download,
  MessageSquare,
  Code2,
  Loader2,
} from 'lucide-react';

export default function RecruiterDetailedInterviewReportPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const interviewId = params.id;

  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [codingRoundBusy, setCodingRoundBusy] = useState(false);
  const [shortlistBusy, setShortlistBusy] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState('');

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });

    fetch(`/api/interviews/${interviewId}/report`)
      .then((res) => res.json())
      .then((d) => {
        if (d.report) setReport(d.report);
      })
      .finally(() => setLoading(false));
  }, [interviewId]);

  const handleShortlist = async () => {
    setShortlistBusy(true);
    try {
      const res = await fetch(`/api/interviews/${interviewId}/shortlist`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to shortlist candidate.');
        return;
      }
      setReport((current: any) => current ? { ...current, applicationStatus: 'SHORTLISTED' } : current);
      setWorkflowMessage('Candidate shortlisted and notified. You can now invite them to the technical coding round.');
    } catch (error) {
      console.error('Error shortlisting candidate:', error);
      alert('Could not shortlist candidate. Please try again.');
    } finally {
      setShortlistBusy(false);
    }
  };

  const handleReject = async () => {
    await fetch(`/api/interviews/${interviewId}/reject`, { method: 'POST' });
    alert('Candidate application set to Rejected.');
    router.push('/recruiter/candidates');
  };

  const handleCodingRoundInvite = async () => {
    setCodingRoundBusy(true);
    setWorkflowMessage('');
    try {
      const response = await fetch(`/api/interviews/${interviewId}/coding-round`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not create the technical coding round.');
      setReport((current: any) => current ? { ...current, applicationStatus: 'INTERVIEW_INVITED' } : current);
      setWorkflowMessage(data.message || 'Technical coding round added to the candidate dashboard.');
    } catch (error) {
      setWorkflowMessage(error instanceof Error ? error.message : 'Could not create the technical coding round.');
    } finally {
      setCodingRoundBusy(false);
    }
  };

  if (loading || !report) {
    return (
      <div className="flex min-h-screen bg-slate-950 items-center justify-center text-xs text-slate-400">
        <span>Loading detailed AI interview report...</span>
      </div>
    );
  }

  const { candidate, job, score, questionAnalysis, proctoringEvents, aiSafetyDisclaimer } = report;
  const isCodingAssessment = String(report.title || '').toLowerCase().includes('technical coding interview')
    && String(report.title || '').toLowerCase().includes('[round 2]');
  const proctoringEventLabels: Record<string, string> = {
    FACE_NOT_DETECTED: 'Face not detected for several seconds',
    MULTIPLE_FACES: 'More than one face detected',
    LOOKING_AWAY: 'Approximate gaze estimate looked away',
    TAB_SWITCH: 'Interview tab was left',
    CAMERA_INTERRUPTED: 'Camera disconnected',
    MIC_DISCONNECTED: 'Microphone disconnected',
    NETWORK_DISCONNECTED: 'Network connection interrupted',
  };
  const proctoringEventList = proctoringEvents || [];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-400" />
                Comprehensive AI Interview Evaluation Report
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Candidate: <span className="font-semibold text-white">{candidate?.name}</span> ({candidate?.email}) • Job: <span className="font-semibold text-white">{job?.title}</span>
              </p>
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-2">
              {report.status === 'COMPLETED' && report.type === 'REAL' && !isCodingAssessment && (
                report.applicationStatus === 'SHORTLISTED' ? (
                  <button
                    onClick={handleCodingRoundInvite}
                    disabled={codingRoundBusy}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-1.5"
                  >
                    {codingRoundBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code2 className="w-4 h-4" />}
                    Invite to Coding Round
                  </button>
                ) : report.applicationStatus === 'INTERVIEW_INVITED' ? (
                  <span className="px-3 py-2 rounded-xl border border-indigo-800 bg-indigo-950/40 text-indigo-200 text-xs font-semibold">
                    Candidate invited to Round 2
                  </span>
                ) : (
                  <button
                    onClick={handleShortlist}
                    disabled={shortlistBusy}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-1.5"
                  >
                    {shortlistBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    {shortlistBusy ? 'Shortlisting...' : 'Shortlist Candidate'}
                  </button>
                )
              )}
              <button
                onClick={handleReject}
                className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-600/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            </div>
          </div>

          {workflowMessage && (
            <div role="status" className="rounded-xl border border-indigo-800/60 bg-indigo-950/30 p-3 text-xs text-indigo-200">
              {workflowMessage}
            </div>
          )}

          {/* AI Safety Disclaimer Box */}
          <div className="p-3 bg-indigo-950/40 border border-indigo-800/50 rounded-xl text-xs text-indigo-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-400" />
            <span>{aiSafetyDisclaimer}</span>
          </div>

          {report.scoreAvailability !== 'AVAILABLE' && (
            <div role="status" className="rounded-xl border border-amber-800/60 bg-amber-950/25 p-4 text-xs text-amber-100">
              <p className="font-bold">{report.scoreAvailability === 'PARTIAL' ? 'Partial score coverage' : 'No reliable performance score'}</p>
              <p className="mt-1 text-amber-200/90">
                {report.scoreAvailability === 'PARTIAL'
                  ? `A valid score is available for ${report.evaluatedAnswerCount} of ${report.recordedAnswerCount} recorded answers. Review each answer before using the aggregate.`
                  : 'No numeric score was produced. Responses and recordings are preserved for review; the system will not substitute a keyword estimate for semantic evaluation.'}
              </p>
              {report.scoringIssue && <p className="mt-2 text-amber-300">Evaluator status: {report.scoringIssue}</p>}
            </div>
          )}

          {/* Camera and browser monitoring signals */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" /> Camera & Browser Proctoring Events
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Review-only signals. Face count and gaze estimates can be mistaken and do not make hiring decisions.</p>
              </div>
              <Badge variant={proctoringEventList.length ? 'warning' : 'success'}>
                {proctoringEventList.length} {proctoringEventList.length === 1 ? 'event' : 'events'}
              </Badge>
            </div>
            {proctoringEventList.length ? (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/70">
                {proctoringEventList.map((event: any) => (
                  <div key={event.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-3 py-2.5 text-xs">
                    <span className="font-medium text-slate-200">{proctoringEventLabels[event.event_type] || event.event_type.replaceAll('_', ' ')}</span>
                    <span className="text-[10px] text-slate-500">{new Date(event.timestamp).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-4 text-xs text-slate-500">No camera or browser alerts were recorded.</p>
            )}
          </section>

          {/* Score Matrix Banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl grid grid-cols-2 sm:grid-cols-6 gap-4 text-center">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Candidate Performance Score</span>
              <span className="text-xl font-extrabold text-indigo-400 mt-1 block">
                {score?.overall_score != null ? `${score.overall_score}/100` : 'Not available'}
              </span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Resume Match</span>
              <span className="text-xl font-extrabold text-emerald-400 mt-1 block">
                {report.resumeMatch != null
                  ? `${Math.round(report.resumeMatch)}% Match`
                  : 'Not available'}
              </span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Technical Depth</span>
              <span className="text-xl font-extrabold text-purple-400 mt-1 block">
                {score?.technical_score != null ? `${score.technical_score}/100` : 'Not available'}
              </span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Communication</span>
              <span className="text-xl font-extrabold text-blue-400 mt-1 block">
                {isCodingAssessment ? 'Not assessed' : score?.communication_score != null ? `${score.communication_score}/100` : 'Not available'}
              </span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Problem Solving</span>
              <span className="text-xl font-extrabold text-amber-400 mt-1 block">
                {score?.problem_solving_score != null ? `${score.problem_solving_score}/100` : 'Not available'}
              </span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Approx. Gaze Alerts</span>
              <span className="text-xl font-extrabold text-cyan-400 mt-1 block">
                {proctoringEventList.filter((event: any) => event.event_type === 'LOOKING_AWAY').length}
              </span>
            </div>
          </div>

          {/* Question-by-Question Detailed Analysis Section */}
          <div id="recordings" className="scroll-mt-6 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-400" />
              Question-by-Question AI Analysis & Response Transcripts
            </h3>

            <div className="space-y-4">
              {questionAnalysis.map((item: any, idx: number) => (
                <div key={idx} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
                  {/* Question Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="primary">Question #{item.orderIndex}</Badge>
                      <Badge variant="secondary">{item.category}</Badge>
                      <span className="text-xs text-slate-400 font-medium">Skill: {item.skill}</span>
                    </div>
                    <span className="text-sm font-bold text-emerald-400">
                      Score: {item.score != null ? `${item.score}/100` : 'Not evaluated'}
                    </span>
                  </div>

                  {/* Question Prompt */}
                  <h4 className="text-base font-bold text-white">{item.questionText}</h4>

                  {/* Candidate Speech-to-Text Transcript */}
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5 text-xs">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      Candidate Answer Response Transcript:
                    </span>
                    <p className="text-slate-200 leading-relaxed font-mono italic">
                      {item.transcript ? `"${item.transcript}"` : 'Transcript not available'}
                    </p>
                  </div>

                  {/* Candidate Recorded Video & Audio Media Player */}
                  {item.videoRef ? (
                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-rose-400" />
                        Recorded Candidate Webcam & Voice Response:
                      </span>
                      <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800 max-w-xl">
                        <video
                          src={item.videoRef}
                          controls
                          playsInline
                          className="w-full h-auto max-h-64 object-cover"
                        />
                      </div>
                    </div>
                  ) : item.audioRef ? (
                    <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-indigo-400" />
                        Recorded Spoken Audio Response:
                      </span>
                      <audio src={item.audioRef} controls className="w-full" />
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-500 italic">
                      Video and audio recording not available
                    </div>
                  )}

                  {/* AI Analysis Feedback */}
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs space-y-1">
                    <span className="text-slate-400 font-bold">AI Evaluator Feedback:</span>
                    <p className="text-slate-300">{item.aiFeedback || 'Evaluation pending or not available'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
