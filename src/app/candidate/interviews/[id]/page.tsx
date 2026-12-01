'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { VoiceInterviewTerminal } from '@/components/interview/VoiceInterviewTerminal';
import { CodingInterviewTerminal } from '@/components/interview/CodingInterviewTerminal';
import { isCodingInterview } from '@/lib/interview/coding-round';
import { BrainCircuit } from 'lucide-react';

export default function LiveInterviewScreenPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const interviewId = params.id;

  const [interview, setInterview] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [questionIndex, setQuestionIndex] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState(5);

  const [submitting, setSubmitting] = useState(false);
  const [difficulty, setDifficulty] = useState<string>('MEDIUM');
  const [isCompleted, setIsCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    async function initInterviewSession() {
      try {
        setLoading(true);
        setSessionError('');

        // 1. Fetch interview details
        const res = await fetch(`/api/interviews/${interviewId}`);
        const d = await res.json();
        if (!res.ok || !d.interview) {
          throw new Error(d.error || 'This interview could not be loaded.');
        }
        setInterview(d.interview);
        setDifficulty(d.interview.current_difficulty || 'MEDIUM');
        setTotalQuestions(d.interview.question_count || 5);

        if (d.interview.status === 'COMPLETED') {
          router.replace(`/candidate/interviews/${interviewId}/review`);
          return;
        }
        if (['CANCELLED', 'EXPIRED'].includes(d.interview.status)) {
          throw new Error('This interview is no longer available. Ask the recruiter to send a new invitation.');
        }
        if (d.interview.expires_at && new Date(d.interview.expires_at).getTime() < Date.now()) {
          throw new Error('This interview invitation has expired. Ask the recruiter to send a new invitation.');
        }

        // Start or resume the session. The server returns the first unanswered
        // question and can safely recover a missing next question after a retry.
        const startRes = await fetch(`/api/interviews/${interviewId}/start`, { method: 'POST' });
        const startData = await startRes.json();
        if (!startRes.ok) {
          throw new Error(startData.error || 'The interview could not be started.');
        }

        if (startData.currentQuestion) {
          setCurrentQuestion(startData.currentQuestion);
          setQuestionIndex(startData.currentQuestion.order_index || 1);
        } else if (startData.isCompleted) {
          const completeRes = await fetch(`/api/interviews/${interviewId}/complete`, { method: 'POST' });
          const completeData = await completeRes.json();
          if (!completeRes.ok) throw new Error(completeData.error || 'The completed interview could not be finalized.');
          router.replace(`/candidate/interviews/${interviewId}/review`);
        } else {
          throw new Error('No interview question is available yet. Please retry, or ask the recruiter to resend the invitation.');
        }
      } catch (err) {
        console.error('Failed to initialize interview session:', err);
        setCurrentQuestion(null);
        setSessionError(err instanceof Error ? err.message : 'The interview could not be started.');
      } finally {
        setLoading(false);
      }
    }

    initInterviewSession();
  }, [interviewId, router]);

  const handleAnswerSubmit = async (transcript: string, audioBlob?: Blob, videoBlob?: Blob) => {
    if (!currentQuestion) throw new Error('There is no active question to submit.');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('questionId', currentQuestion.id);
      formData.append('answerText', transcript);
      formData.append('transcript', transcript);
      formData.append('responseTimeSeconds', '45');

      if (audioBlob) {
        formData.append('audio', audioBlob, 'audio.webm');
      }
      if (videoBlob) {
        formData.append('video', videoBlob, 'video.webm');
      }

      const res = await fetch(`/api/interviews/${interviewId}/answer`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Your answer could not be submitted.');
      if (data.nextDifficulty) setDifficulty(data.nextDifficulty);

      if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        setQuestionIndex(data.nextQuestion.order_index || questionIndex + 1);
      } else if (data.isCompleted) {
        const completeRes = await fetch(`/api/interviews/${interviewId}/complete`, { method: 'POST' });
        const completeData = await completeRes.json();
        if (!completeRes.ok) throw new Error(completeData.error || 'Your interview could not be finalized.');
        setIsCompleted(true);
        setTimeout(() => {
          router.push(`/candidate/interviews/${interviewId}/review`);
        }, 1500);
      } else {
        // Recover the next unanswered question if answer persistence succeeded
        // but question generation was interrupted or the response was retried.
        const resumeRes = await fetch(`/api/interviews/${interviewId}/start`, { method: 'POST' });
        const resumeData = await resumeRes.json();
        if (!resumeRes.ok) throw new Error(resumeData.error || 'Your answer was saved, but the next question could not be loaded.');
        if (resumeData.currentQuestion) {
          setCurrentQuestion(resumeData.currentQuestion);
          setQuestionIndex(resumeData.currentQuestion.order_index || questionIndex + 1);
        } else if (resumeData.isCompleted) {
          const completeRes = await fetch(`/api/interviews/${interviewId}/complete`, { method: 'POST' });
          const completeData = await completeRes.json();
          if (!completeRes.ok) throw new Error(completeData.error || 'Your interview could not be finalized.');
          setIsCompleted(true);
          setTimeout(() => router.push(`/candidate/interviews/${interviewId}/review`), 1500);
        } else {
          throw new Error('Your answer was saved, but the next question is not available yet. Retry in a moment.');
        }
      }
    } catch (e) {
      console.error('Answer submission error:', e);
      throw e;
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-slate-400 text-xs">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-indigo-400 animate-spin" />
          <span>Loading Voice AI Interview Terminal...</span>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-amber-800/60 bg-slate-900 p-7 text-center space-y-4">
          <BrainCircuit className="w-9 h-9 text-amber-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Interview unavailable</h1>
          <p className="text-sm leading-relaxed text-slate-300">{sessionError}</p>
          <Link href="/candidate/interviews" className="inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
            Back to My Interviews
          </Link>
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-sm text-slate-300">
        Preparing your first interview question…
      </div>
    );
  }

  const proctoringEndpoint = `/api/interviews/${interviewId}/proctoring`;
  const codeRunEndpoint = `/api/interviews/${interviewId}/code-run`;

  if (isCodingInterview(interview?.title)) {
    return (
      <CodingInterviewTerminal
        jobTitle={interview?.job?.title || interview?.title || 'Technical Coding Interview'}
        candidateName={interview?.candidate?.name || 'Candidate'}
        currentQuestionIndex={questionIndex}
        totalQuestions={totalQuestions}
        currentQuestion={currentQuestion}
        onAnswerSubmit={(answer) => handleAnswerSubmit(answer)}
        submitting={submitting}
        isCompleted={isCompleted}
        proctoringEndpoint={proctoringEndpoint}
        codeRunEndpoint={codeRunEndpoint}
      />
    );
  }

  return (
    <VoiceInterviewTerminal
      jobTitle={interview?.title || 'Technical AI Interview'}
      candidateName={interview?.candidate?.name || 'Candidate'}
      currentQuestionIndex={questionIndex}
      totalQuestions={totalQuestions}
      currentQuestion={currentQuestion}
      difficulty={difficulty}
      onAnswerSubmit={handleAnswerSubmit}
      submitting={submitting}
      isCompleted={isCompleted}
      proctoringEndpoint={proctoringEndpoint}
      interviewId={interviewId}
    />
  );
}
