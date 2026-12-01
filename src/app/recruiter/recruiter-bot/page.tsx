'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { RecruiterBotChat } from '@/components/recruiter/RecruiterBotChat';

export default function RecruiterBotPage() {
  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">AI Hiring Assistant</h2>
            <p className="text-xs text-slate-400 mt-1">
              Analyze job descriptions, generate screening questions, identify candidate resume matches, and build tailored candidate scorecards.
            </p>
          </div>

          <RecruiterBotChat />
        </main>
      </div>
    </div>
  );
}
