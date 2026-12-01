'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { FileText, Download } from 'lucide-react';

type ReportType = 'candidate-performance' | 'recruiter-activity' | 'security-audit';

const reports: Array<{ type: ReportType; title: string; description: string }> = [
  {
    type: 'candidate-performance',
    title: 'Candidate Interview Performance Report',
    description: 'Completed interviews and evaluated scores from the database.',
  },
  {
    type: 'recruiter-activity',
    title: 'Recruiter Activity & Job Fulfillment Report',
    description: 'Recruiter job postings, application totals, and interview totals.',
  },
  {
    type: 'security-audit',
    title: 'Proctoring & System Security Log',
    description: 'Recorded proctoring events across candidate interviews.',
  },
];

export default function AdminReportsPage() {
  const [currentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });
  const [downloading, setDownloading] = useState<ReportType | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const downloadReport = async (type: ReportType) => {
    setDownloading(type);
    setDownloadError(null);
    try {
      const response = await fetch(`/api/admin/reports?type=${type}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || 'Report download failed. Please try again.');
      }

      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition') || '';
      const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || `admin-report-${type}.csv`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Report download failed. Please try again.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">System Reports & Audit Logs</h2>
            <p className="text-xs text-slate-400 mt-1">
              Download CSV exports generated from current platform records.
            </p>
          </div>

          {downloadError && (
            <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {downloadError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reports.map((report) => (
              <div key={report.type} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{report.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{report.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void downloadReport(report.type)}
                  disabled={downloading !== null}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white rounded-lg transition border border-slate-700 flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-purple-400" />
                  {downloading === report.type ? 'Preparing Report…' : 'Download CSV Report'}
                </button>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
