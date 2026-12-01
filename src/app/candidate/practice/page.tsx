'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Sparkles, Play, Zap, Shield, Target } from 'lucide-react';

export default function CandidatePracticePage() {
  const router = useRouter();

  const [role, setRole] = useState('Full Stack Software Engineer');
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [interviewType, setInterviewType] = useState('Quick Practice');
  const [creating, setCreating] = useState(false);

  const [currentUser, setCurrentUser] = useState({
    name: 'Candidate',
    email: '',
    role: 'CANDIDATE' as const,
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
  }, []);

  const handleStartPractice = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);

    try {
      const res = await fetch('/api/interviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `AI Practice: ${role} (${interviewType})`,
          type: 'PRACTICE',
          totalQuestions: interviewType === 'Quick Practice' ? 3 : 5,
          difficulty,
        }),
      });

      const data = await res.json();
      if (res.ok && data.interviewId) {
        router.push(`/candidate/interviews/${data.interviewId}`);
      }
    } catch (e) {
      console.error(e);
      setCreating(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="CANDIDATE" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              AI Practice Interview Terminal
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Hone your skills with self-service AI mock interviews. Adaptive difficulty adjusts in real time.
            </p>
          </div>

          <div className="max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <form onSubmit={handleStartPractice} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Target Role / Specialization</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="Full Stack Software Engineer">Full Stack Software Engineer (React, Node, SQL)</option>
                  <option value="Frontend Specialist">Frontend Specialist (React, Next.js, CSS)</option>
                  <option value="Backend Developer">Backend Developer (PostgreSQL, APIs, System Design)</option>
                  <option value="Data Scientist AI Engineer">Data Scientist & AI Engineer (Python, ML)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Initial Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="EASY">EASY (Fundamentals)</option>
                    <option value="MEDIUM">MEDIUM (Standard Industry)</option>
                    <option value="HARD">HARD (System Architecture)</option>
                    <option value="EXPERT">EXPERT (Enterprise Scale)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Session Mode</label>
                  <select
                    value={interviewType}
                    onChange={(e) => setInterviewType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="Quick Practice">Quick Practice (3 Questions)</option>
                    <option value="Full Mock Interview">Full Mock Interview (5 Questions)</option>
                    <option value="Technical Coding Interview">Technical Coding Interview (Code + Tests)</option>
                    <option value="HR & Behavioral">HR & Behavioral Focus</option>
                  </select>
                  {interviewType === 'Technical Coding Interview' && (
                    <p className="text-[11px] leading-relaxed text-indigo-300">
                      Opens a coding problem with a code editor, language runner, and test cases in the interview session.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-bold text-xs transition shadow-xl shadow-purple-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{creating ? 'Generating Practice Session...' : interviewType === 'Technical Coding Interview' ? 'Launch Technical Coding Interview' : 'Launch AI Practice Session'}</span>
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
