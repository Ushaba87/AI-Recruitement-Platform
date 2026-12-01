'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { BrainCircuit, Clock, Calendar, CheckCircle2, ArrowRight, Video, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/common/Badge';

export default function CandidatePublicInterviewLandingPage() {
  const router = useRouter();
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [invitation, setInvitation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/interview/${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setInvitation(data.invitation);
        }
      })
      .catch(() => setError('Failed to load interview details'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-slate-400 text-xs">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-indigo-400 animate-spin" />
          <span>Verifying secure interview token link...</span>
        </div>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Interview Link Error</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{error || 'This interview link is invalid or expired.'}</p>
          <Link
            href="/"
            className="inline-block px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold transition"
          >
            Return to Homepage
          </Link>
        </div>
      </div>
    );
  }

  const { candidate, job, interview } = invitation;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-6 selection:bg-indigo-500 selection:text-white">
      <div className="w-full max-w-2xl space-y-6">
        {/* Header Logo */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-xl shadow-indigo-500/25 mx-auto">
            <BrainCircuit className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">AI Video Interview Invitation</h1>
          <p className="text-xs text-slate-400">Company: {job.organization?.name || 'TechCorp Solutions'}</p>
        </div>

        {/* Invitation Info Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">Candidate</span>
              <h3 className="text-lg font-bold text-white">{candidate.name}</h3>
              <p className="text-xs text-slate-400">{candidate.email}</p>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs font-semibold text-purple-400 uppercase tracking-wider">Target Role</span>
              <h3 className="text-base font-bold text-white">{job.title}</h3>
              <p className="text-xs text-slate-400">{job.department} • {job.location}</p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Duration</span>
              <span className="text-sm font-bold text-white">{interview.durationMinutes} Minutes</span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Questions</span>
              <span className="text-sm font-bold text-indigo-400">{interview.totalQuestions} Questions</span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Deadline</span>
              <span className="text-sm font-bold text-emerald-400">
                {new Date(invitation.expires_at).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Instructions List */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
            <h4 className="font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              Candidate Instructions:
            </h4>
            <ul className="space-y-1.5 text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Use a quiet environment with minimal background noise.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Ensure your webcam and microphone permissions are granted.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Maintain a stable internet connection during the interview.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Do not refresh or leave the browser window while recording.</span>
              </li>
            </ul>
          </div>

          {/* Next Button */}
          <div className="pt-2">
            <Link
              href={`/interview/${token}/device-check`}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs transition shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2"
            >
              <span>Check Camera & Microphone</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
