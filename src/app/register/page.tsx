'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BrainCircuit, BriefcaseBusiness, Check, CircleAlert, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { getRegistrationPasswordError, isValidPhoneNumber, isValidRegistrationEmail } from '@/lib/auth/registration-validation';

type Role = 'CANDIDATE' | 'RECRUITER';

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>('CANDIDATE');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Talent Acquisition');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!isValidRegistrationEmail(email)) return setError('Enter a valid email address, such as name@company.com.');
    const passwordError = getRegistrationPasswordError(password);
    if (passwordError) return setError(passwordError);
    if (password !== confirmPassword) return setError('Your passwords do not match.');
    if (role === 'RECRUITER' && !organization.trim()) return setError('Enter the company or organization you recruit for.');
    if (role === 'RECRUITER' && !isValidPhoneNumber(phone)) return setError('Enter a valid recruiter phone number with 7 to 15 digits.');

    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          organization: role === 'RECRUITER' ? organization.trim() : undefined,
          phone: role === 'RECRUITER' ? phone.trim() : undefined,
          department: role === 'RECRUITER' ? department.trim() : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'We could not create your account. Please try again.');
        return;
      }
      setSuccess(`Your ${role.toLowerCase()} account is ready. Taking you to sign in…`);
      window.setTimeout(() => router.replace(`/login?role=${role}`), 900);
    } catch {
      setError('Unable to connect. Please check that the application is running and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900 lg:grid lg:grid-cols-[minmax(390px,0.9fr)_1.1fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#111827] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -left-28 top-1/4 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
        <Link href="/" className="relative z-10 inline-flex w-fit items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/50"><BrainCircuit className="h-6 w-6" /></span>
          <span className="text-lg font-bold tracking-tight">InterviewAI</span>
        </Link>
        <div className="relative z-10 max-w-lg pb-10">
          <p className="mb-5 text-sm font-semibold text-indigo-300">One platform. Every next step.</p>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">Make your next career conversation count.</h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">Create a workspace that helps people find the right role and helps teams make thoughtful hiring decisions.</p>
          <div className="mt-9 space-y-4 text-sm text-slate-200">
            {['Keep applications and interviews together', 'Match skills to the work that matters', 'Use a structured, role-aware interview flow'].map((line) => <p key={line} className="flex items-center gap-3"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300"><Check className="h-3.5 w-3.5" /></span>{line}</p>)}
          </div>
        </div>
        <p className="relative z-10 text-xs text-slate-500">© 2026 InterviewAI</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[500px]">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 lg:hidden"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><BrainCircuit className="h-5 w-5" /></span>InterviewAI</Link>
          <div className="mb-7"><p className="mb-2 text-sm font-semibold text-indigo-600">Get started</p><h2 className="text-3xl font-bold tracking-tight text-slate-950">Create your account</h2><p className="mt-2 text-sm leading-6 text-slate-500">Choose the workspace that fits how you use InterviewAI.</p></div>

          <div className="mb-5 grid grid-cols-2 gap-3">
            {(['CANDIDATE', 'RECRUITER'] as Role[]).map((item) => {
              const Icon = item === 'CANDIDATE' ? UserRound : BriefcaseBusiness;
              const selected = role === item;
              return <button key={item} type="button" onClick={() => { setRole(item); setError(''); }} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${selected ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-2 ring-indigo-100' : 'border-slate-200 bg-white hover:border-slate-300'}`}><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}><Icon className="h-5 w-5" /></span><span><span className="block text-sm font-semibold text-slate-900">{item === 'CANDIDATE' ? 'Candidate' : 'Recruiter'}</span><span className="mt-0.5 block text-xs text-slate-500">{item === 'CANDIDATE' ? 'Find your next role' : 'Build your hiring team'}</span></span></button>;
            })}
          </div>

          <form onSubmit={handleRegister} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_60px_-35px_rgba(15,23,42,.28)] sm:p-7">
            {error && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
            {success && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700">{success}</div>}
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Full name</span><span className="relative block"><UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" className="h-12 w-full rounded-xl border border-slate-200 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></span></label>
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Email address</span><span className="relative block"><Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-12 w-full rounded-xl border border-slate-200 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></span></label>
            {role === 'RECRUITER' && <div className="grid gap-4 sm:grid-cols-2"><label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Company or organization</span><input required maxLength={120} value={organization} onChange={(event) => setOrganization(event.target.value)} placeholder="Company name" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></label><label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Phone number</span><input type="tel" autoComplete="tel" required maxLength={25} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 555 123 4567" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></label><label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Department <span className="font-normal text-slate-400">(optional)</span></span><input maxLength={100} value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="Talent Acquisition" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></label></div>}
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Password</span><span className="relative block"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8+ characters with upper, lower, number & symbol" className="h-12 w-full rounded-xl border border-slate-200 pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></span><span className="block text-xs text-slate-500">Use at least 8 characters, including uppercase and lowercase letters, a number, and a special character.</span></label>
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700">Confirm password</span><input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" /></label>
            <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">{loading ? 'Creating your account…' : `Create ${role.toLowerCase()} account`}{!loading && <ArrowRight className="h-4 w-4" />}</button>
            <p className="pt-1 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Sign in</Link></p>
          </form>
          <p className="mt-5 text-center text-xs leading-5 text-slate-400">Administrator access is managed by your platform administrator.</p>
        </div>
      </section>
    </main>
  );
}
