'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, BrainCircuit, BriefcaseBusiness, Check, CircleAlert, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';

type Role = 'CANDIDATE' | 'RECRUITER' | 'ADMIN';

const roleInfo: Record<Role, { label: string; description: string }> = {
  CANDIDATE: { label: 'Candidate', description: 'Explore roles, submit applications, and meet your AI interviewer.' },
  RECRUITER: { label: 'Recruiter', description: 'Build your hiring pipeline and review candidates in one place.' },
  ADMIN: { label: 'Administrator', description: 'Manage platform users, organizations, and hiring activity.' },
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [role, setRole] = useState<Role>('CANDIDATE');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const requestedRole = searchParams.get('role')?.toUpperCase();
    if (requestedRole === 'CANDIDATE' || requestedRole === 'RECRUITER' || requestedRole === 'ADMIN') {
      setRole(requestedRole);
    }
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, expectedRole: role }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'We could not sign you in. Check your details and try again.');
        return;
      }

      const requestedDestination = searchParams.get('callbackUrl');
      const allowedPrefix = data.user?.role === 'ADMIN' ? '/admin/' : data.user?.role === 'RECRUITER' ? '/recruiter/' : '/candidate/';
      const safeDestination = requestedDestination?.startsWith(allowedPrefix) && !requestedDestination.startsWith('//')
        ? requestedDestination
        : data.redirectUrl;
      router.replace(safeDestination || data.redirectUrl);
      router.refresh();
    } catch {
      setError('Unable to connect. Please check that the application is running and try again.');
    } finally {
      setLoading(false);
    }
  }

  const activeRole = roleInfo[role];
  const RoleIcon = role === 'CANDIDATE' ? UserRound : role === 'RECRUITER' ? BriefcaseBusiness : ShieldCheck;

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900 lg:grid lg:grid-cols-[minmax(420px,0.95fr)_1.05fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#111827] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -left-28 top-1/4 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
        <Link href="/" className="relative z-10 inline-flex w-fit items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/50">
            <BrainCircuit className="h-6 w-6" />
          </span>
          <span className="text-lg font-bold tracking-tight">InterviewAI</span>
        </Link>

        <div className="relative z-10 max-w-xl pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-indigo-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> A clearer way to meet great people
          </div>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">Great hiring starts with a better conversation.</h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">One thoughtful platform for job seekers, recruiters, and the interviews that bring them together.</p>
          <div className="mt-10 space-y-4 text-sm text-slate-200">
            {['Job matching shaped by real candidate skills', 'Structured interviews tailored to each role', 'A focused workspace for every part of hiring'].map((item) => (
              <p key={item} className="flex items-center gap-3"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300"><Check className="h-3.5 w-3.5" /></span>{item}</p>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-xs text-slate-500">© 2026 InterviewAI · Smarter hiring, one conversation at a time.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[460px]">
          <Link href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><BrainCircuit className="h-5 w-5" /></span> InterviewAI
          </Link>
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold text-indigo-600">Welcome back</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">Sign in to your workspace</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Choose your workspace, then enter your account details.</p>
          </div>

          <div className="mb-6 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            {(['CANDIDATE', 'RECRUITER', 'ADMIN'] as Role[]).map((item) => {
              const Icon = item === 'CANDIDATE' ? UserRound : item === 'RECRUITER' ? BriefcaseBusiness : ShieldCheck;
              const selected = role === item;
              return <button key={item} type="button" onClick={() => { setRole(item); setError(''); }} className={`flex items-center justify-center gap-2 rounded-xl px-2 py-3 text-xs font-semibold transition sm:text-sm ${selected ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}><Icon className="h-4 w-4" />{roleInfo[item].label}</button>;
            })}
          </div>

          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm"><RoleIcon className="h-5 w-5" /></span>
            <div><p className="text-sm font-semibold text-slate-900">{activeRole.label} workspace</p><p className="mt-1 text-xs leading-5 text-slate-600">{activeRole.description}</p></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_60px_-35px_rgba(15,23,42,.28)] sm:p-7">
            {error && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Email address</span><span className="relative block"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></span></label>
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Password</span><span className="relative block"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
            <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">{loading ? 'Signing you in…' : 'Sign in'}{!loading && <ArrowRight className="h-4 w-4" />}</button>
            <p className="pt-1 text-center text-sm text-slate-500">New to InterviewAI? <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Create an account</Link></p>
          </form>
          <p className="mt-6 text-center text-xs text-slate-400">Your account only opens the workspace assigned to your role.</p>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">Loading sign in…</main>}><LoginForm /></Suspense>;
}
