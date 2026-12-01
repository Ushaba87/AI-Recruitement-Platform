'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/common/Sidebar';
import { Topbar } from '@/components/common/Topbar';
import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/common/Badge';

export default function AdminQuestionsPage() {
  const [questions] = useState([
    {
      id: 'qb-1',
      question: 'Explain the React virtual DOM and how reconciliation works when state updates occur.',
      category: 'Technical',
      difficulty: 'MEDIUM',
      skill: 'React',
    },
    {
      id: 'qb-2',
      question: 'How do index scans and full table scans differ in PostgreSQL, and how do B-tree indexes optimize query performance?',
      category: 'Technical',
      difficulty: 'HARD',
      skill: 'PostgreSQL',
    },
    {
      id: 'qb-3',
      question: 'Describe a situation where a production outage occurred in a previous project. How did you diagnose and resolve it?',
      category: 'Behavioral',
      difficulty: 'MEDIUM',
      skill: 'Problem Solving',
    },
  ]);

  const [currentUser] = useState({
    name: 'Platform Administrator',
    email: 'admin@interviewai.local',
    role: 'ADMIN' as const,
  });

  const columns = [
    { header: 'Question Text', accessor: 'question' as const },
    { header: 'Category', accessor: 'category' as const },
    {
      header: 'Difficulty',
      accessor: (row: any) => (
        <Badge variant={row.difficulty === 'HARD' ? 'warning' : 'primary'}>
          {row.difficulty}
        </Badge>
      ),
    },
    { header: 'Skill Tag', accessor: 'skill' as const },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      <Sidebar role="ADMIN" />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar user={currentUser} />
        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          <div>
            <h2 className="text-xl font-bold text-white">Question Bank Management</h2>
            <p className="text-xs text-slate-400 mt-1">
              Curate technical, behavioral, and situational question templates for AI assessment generation.
            </p>
          </div>
          <DataTable columns={columns} data={questions} searchPlaceholder="Search questions..." />
        </main>
      </div>
    </div>
  );
}
