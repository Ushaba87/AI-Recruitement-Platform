'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { FileText, Download, Loader2 } from 'lucide-react';

export default function RecruiterReportsPage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((d) => {
        if (d.user) setCurrentUser(d.user);
      });
  }, []);

  async function exportScorecards() {
    setExporting(true);
    setExportMessage('');
    setExportError('');
    try {
      const response = await fetch('/api/recruiter/reports/scorecards', { cache: 'no-store' });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Could not download scorecards. Please try again.');
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `candidate-scorecards-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setExportMessage('Scorecards downloaded.');
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Could not download scorecards. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Recruitment Reports & Insights</h2>
            <p className="text-xs text-slate-400 mt-1">
              Export candidate score summaries, skill match statistics, and hiring pipeline speed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 shadow-xl">
              <FileText className="w-6 h-6 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">Candidate AI Scorecard Summary</h3>
              <p className="text-xs text-slate-400">Download formatted PDF scorecards and evidence breakdown.</p>
              <button
                type="button"
                onClick={exportScorecards}
                disabled={exporting}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white rounded-lg transition flex items-center gap-2 border border-slate-700 disabled:cursor-wait disabled:opacity-60"
              >
                {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" /> : <Download className="w-3.5 h-3.5 text-indigo-400" />}
                {exporting ? 'Preparing PDF…' : 'Export Scorecards'}
              </button>
              {exportMessage && <p role="status" className="text-xs text-emerald-400">{exportMessage}</p>}
              {exportError && <p role="alert" className="text-xs text-rose-400">{exportError}</p>}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
