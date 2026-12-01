'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { Info } from 'lucide-react';

export default function AdminSettingsPage() {
  const [currentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">System &amp; AI Settings</h2>
            <p className="text-xs text-slate-400 mt-1">
              Configure the AI provider used by interview question generation and answer evaluation.
            </p>
          </div>

          <section className="max-w-2xl bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-5">
            <div className="flex gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-4">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">AI settings are read from the server environment</h3>
                <p className="text-xs leading-5 text-slate-300">
                  This page does not save API credentials. Add these variables to the project root <code className="text-indigo-200">.env</code> file, then restart the development server for changes to take effect.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs">
              <p><span className="text-slate-400">AI_API_KEY=</span><span className="text-slate-500">your-provider-secret-key</span></p>
              <p><span className="text-slate-400">AI_BASE_URL=</span><span className="text-slate-500">https://api.groq.com/openai/v1</span></p>
              <p><span className="text-slate-400">AI_MODEL=</span><span className="text-slate-500">your-provider-model-name</span></p>
            </div>

            <p className="text-xs leading-5 text-slate-400">
              Use the base URL and model name supplied by your AI provider. Keep the API key in the server-side <code className="text-slate-300">.env</code> file; never paste it into browser code or commit it to source control. Without a working AI key, interview answers that need AI evaluation will show as unavailable rather than receiving an estimated score.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
