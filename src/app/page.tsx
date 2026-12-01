import React from 'react';
import Link from 'next/link';
import {
  BrainCircuit,
  Video,
  FileText,
  Target,
  SlidersHorizontal,
  Eye,
  Bot,
  BarChart3,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export default function LandingPage() {
  const features = [
    {
      title: 'AI Interviews',
      description: 'Intelligent real-time interviewer conducting voice and text technical assessments.',
      icon: Video,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Resume-Based Questions',
      description: 'Generates specific technical probing questions based on extracted resume skills and projects.',
      icon: FileText,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
    {
      title: 'Job Description Matching',
      description: 'Calculates exact skill match percentages, missing gaps, and experience suitability.',
      icon: Target,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: 'Adaptive Difficulty',
      description: 'Dynamically shifts question difficulty between EASY, MEDIUM, HARD, and EXPERT.',
      icon: SlidersHorizontal,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      title: 'Eye Contact Monitoring',
      description: 'Computer vision proctoring tracking gaze direction, tab switching, and focus consistency.',
      icon: Eye,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      title: 'AI Hiring Assistant',
      description: 'Interactive hiring assistant helping recruiters analyze JD, build scorecards, and shortlist candidates.',
      icon: Bot,
      color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
    {
      title: 'Candidate Analytics',
      description: 'Detailed breakdowns of technical depth, communication, problem-solving, and progress over time.',
      icon: BarChart3,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      title: 'Recruiter Analytics',
      description: 'Comprehensive hiring funnel metrics, candidate comparison grids, and decision insights.',
      icon: TrendingUp,
      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Navigation Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <BrainCircuit className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-bold text-white tracking-tight text-lg">InterviewAI</span>
              <span className="block text-[10px] text-indigo-400 font-medium">MCA Major Project</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login?role=CANDIDATE"
              className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-900 transition"
            >
              Candidate
            </Link>
            <Link
              href="/login?role=RECRUITER"
              className="text-xs font-semibold text-purple-400 hover:text-purple-300 px-3 py-1.5 rounded-lg hover:bg-purple-950/30 transition border border-purple-800/40"
            >
              Recruiter
            </Link>
            <Link
              href="/login?role=ADMIN"
              className="text-xs font-semibold text-rose-400 hover:text-rose-300 px-3 py-1.5 rounded-lg hover:bg-rose-950/30 transition border border-rose-800/40"
            >
              Admin
            </Link>
            <Link
              href="/login"
              className="text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-xl transition shadow-lg shadow-indigo-600/30 flex items-center gap-1.5"
            >
              <span>Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 overflow-hidden border-b border-slate-800/60">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/30 via-slate-950 to-slate-950"></div>
        <div className="max-w-5xl mx-auto px-6 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5" />
            <span>AI-Powered Interviews • Smarter Hiring • Better Candidates</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-tight">
            AI-Powered <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">Interview Platform</span>
          </h1>

          <p className="text-base sm:text-xl text-slate-400 max-w-2xl mx-auto font-normal leading-relaxed">
            Practice interviews, conduct intelligent assessments, and hire better candidates using AI.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login?role=CANDIDATE"
              className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs transition shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2"
            >
              <span>Candidate Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login?role=RECRUITER"
              className="w-full sm:w-auto px-6 py-3 bg-purple-900/40 hover:bg-purple-900/60 text-purple-200 border border-purple-700/60 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 shadow-lg"
            >
              <span>Recruiter Portal</span>
              <ArrowRight className="w-4 h-4 text-purple-400" />
            </Link>
            <Link
              href="/login?role=ADMIN"
              className="w-full sm:w-auto px-6 py-3 bg-rose-950/40 hover:bg-rose-950/60 text-rose-200 border border-rose-800/60 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 shadow-lg"
            >
              <span>Admin Portal</span>
              <ArrowRight className="w-4 h-4 text-rose-400" />
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Cards Section */}
      <section className="py-20 max-w-7xl mx-auto px-6">
        <div className="text-center space-y-3 mb-16">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Complete Recruitment & Assessment Suite
          </h2>
          <p className="text-slate-400 text-sm max-w-xl mx-auto">
            Engineered for enterprise recruiters, candidates, and platform administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={idx}
                className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-6 hover:border-slate-700 transition space-y-4 shadow-lg group hover:-translate-y-1"
              >
                <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${feat.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-white tracking-tight group-hover:text-indigo-400 transition">
                  {feat.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 py-8 bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 AI Interview Platform. MCA 4th Semester Major Project.</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-slate-300">
              Login
            </Link>
            <Link href="/register" className="hover:text-slate-300">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
