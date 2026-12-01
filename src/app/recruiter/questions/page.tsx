'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';

export default function RecruiterQuestionsPage() {
  const [questions] = useState([
    {
      id: 'rq-1',
      question: 'How do you handle state management across deeply nested components in React?',
      category: 'Technical',
      difficulty: 'MEDIUM',
      skill: 'React',
    },
    {
      id: 'rq-2',
      question: 'How would you optimize a slow PostgreSQL query returning 500,000 rows across joined tables?',
      category: 'Technical',
      difficulty: 'HARD',
      skill: 'PostgreSQL',
    },
  ]);

  const [currentUser, setCurrentUser] = useState({
    name: 'Recruiter',
    email: '',
    role: 'RECRUITER' as const,
  });

  const columns = [
    { header: 'Question', accessor: 'question' as const },
    { header: 'Category', accessor: 'category' as const },
    {
      header: 'Difficulty',
      accessor: (row: any) => (
        <Badge variant={row.difficulty === 'HARD' ? 'warning' : 'primary'}>
          {row.difficulty}
        </Badge>
      ),
    },
    { header: 'Target Skill', accessor: 'skill' as const },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="RECRUITER" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Recruiter Question Bank</h2>
            <p className="text-xs text-slate-400 mt-1">
              Curate technical & behavioral question templates for live candidate interviews.
            </p>
          </div>
          <DataTable columns={columns} data={questions} searchPlaceholder="Search recruiter questions..." />
        </main>
      </div>
    </div>
  );
}
