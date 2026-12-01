'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Code2, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { CameraPreview } from '@/components/interview/CameraPreview';
import { CodeSandbox } from '@/components/interview/CodeSandbox';
import { InterviewTimer } from '@/components/interview/InterviewTimer';
import { ProctoringMonitor } from '@/components/interview/ProctoringMonitor';

interface CodingInterviewTerminalProps {
  jobTitle: string;
  candidateName: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  currentQuestion: {
    id: string;
    question_text: string;
    evaluation_criteria?: string | null;
  };
  onAnswerSubmit: (answer: string) => Promise<void>;
  submitting: boolean;
  isCompleted: boolean;
  proctoringEndpoint: string;
  codeRunEndpoint: string;
}

export const CodingInterviewTerminal: React.FC<CodingInterviewTerminalProps> = ({
  jobTitle,
  candidateName,
  currentQuestionIndex,
  totalQuestions,
  currentQuestion,
  onAnswerSubmit,
  submitting,
  isCompleted,
  proctoringEndpoint,
  codeRunEndpoint,
}) => {
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);

  if (isCompleted) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
        <section className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
          <h1 className="mt-4 text-xl font-bold">Coding round submitted</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">Thank you, {candidateName}. Your code and server-verified test results have been submitted to the hiring team.</p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600"><Code2 className="h-5 w-5" /></div>
          <div>
            <p className="text-sm font-bold text-white">{jobTitle}</p>
            <p className="text-[10px] font-medium text-indigo-300">Round 2 · Technical coding assessment</p>
          </div>
        </div>
        <InterviewTimer currentQuestionIndex={currentQuestionIndex} totalQuestions={totalQuestions} />
        <Badge variant="primary">Candidate: {candidateName}</Badge>
      </header>

      <main className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-8">
          <article className="rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">Coding question {currentQuestionIndex} of {totalQuestions}</p>
                <h1 className="mt-1 text-lg font-bold text-white">Solve the problem in the workspace</h1>
              </div>
              <Badge variant="secondary">Technical assessment</Badge>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-200">{currentQuestion.question_text}</p>
          </article>

          <CodeSandbox
            questionId={currentQuestion.id}
            evaluationCriteria={currentQuestion.evaluation_criteria}
            runEndpoint={codeRunEndpoint}
            submitting={submitting}
            defaultOpen
            onSubmit={onAnswerSubmit}
          />
        </section>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-300" /> Camera proctoring
            </div>
            <CameraPreview requireMicrophone={false} onStreamReady={setMediaStream} />
            <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-300" />
              Keep your camera on and remain on this interview page while completing the assessment.
            </p>
          </div>
          <ProctoringMonitor stream={mediaStream} endpoint={proctoringEndpoint} monitorMicrophone={false} />
        </aside>
      </main>
    </div>
  );
};
