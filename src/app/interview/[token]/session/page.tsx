'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { VoiceInterviewTerminal } from '@/components/interview/VoiceInterviewTerminal';
import { CodingInterviewTerminal } from '@/components/interview/CodingInterviewTerminal';
import { isCodingInterview } from '@/lib/interview/coding-round';
import { BrainCircuit } from 'lucide-react';

export default function CandidatePublicInterviewSessionPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [invitation, setInvitation] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [questionIndex, setQuestionIndex] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState(5);

  const [submitting, setSubmitting] = useState(false);
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [isCompleted, setIsCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const invitationResponse = await fetch(`/api/interview/${token}`);
        const invitationData = await invitationResponse.json();
        if (!invitationResponse.ok || !invitationData.invitation) {
          throw new Error(invitationData.error || 'This interview invitation could not be loaded.');
        }
        if (!active) return;
        setInvitation(invitationData.invitation);
        setTotalQuestions(invitationData.invitation.interview.totalQuestions || 5);
        setDifficulty(invitationData.invitation.interview.currentDifficulty || 'MEDIUM');

        const startResponse = await fetch(`/api/interview/${token}/start`, { method: 'POST' });
        const startData = await startResponse.json();
        if (!startResponse.ok) throw new Error(startData.error || 'This interview could not be started.');
        if (startData.firstQuestion) {
          setCurrentQuestion(startData.firstQuestion);
          setQuestionIndex(startData.firstQuestion.order_index || 1);
        } else if (startData.isCompleted) {
          const completeResponse = await fetch(`/api/interview/${token}/complete`, { method: 'POST' });
          const completeData = await completeResponse.json();
          if (!completeResponse.ok) throw new Error(completeData.error || 'Your interview could not be finalized.');
          setIsCompleted(true);
        } else {
          throw new Error('No question is available for this interview yet. Please contact the recruiter.');
        }
      } catch (error) {
        if (active) setSessionError(error instanceof Error ? error.message : 'This interview could not be started.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialize();
    return () => { active = false; };
  }, [token]);

  const handleAnswerSubmit = async (transcript: string, audioBlob?: Blob, videoBlob?: Blob) => {
    if (!currentQuestion) return;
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

      const res = await fetch(`/api/interview/${token}/response`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Your answer could not be submitted.');
      if (data.nextDifficulty) setDifficulty(data.nextDifficulty);

      if (data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        setQuestionIndex(data.nextQuestion.order_index || (questionIndex + 1));
      } else if (data.isCompleted) {
        const completeResponse = await fetch(`/api/interview/${token}/complete`, { method: 'POST' });
        const completeData = await completeResponse.json();
        if (!completeResponse.ok) throw new Error(completeData.error || 'Your interview could not be finalized.');
        setIsCompleted(true);
      } else if (data.resumeRequired) {
        const resumeResponse = await fetch(`/api/interview/${token}/start`, { method: 'POST' });
        const resumeData = await resumeResponse.json();
        if (!resumeResponse.ok) throw new Error(resumeData.error || 'Your answer was saved, but the next question could not be loaded.');
        if (resumeData.firstQuestion) {
          setCurrentQuestion(resumeData.firstQuestion);
          setQuestionIndex(resumeData.firstQuestion.order_index || questionIndex + 1);
        } else if (resumeData.isCompleted) {
          const completeResponse = await fetch(`/api/interview/${token}/complete`, { method: 'POST' });
          const completeData = await completeResponse.json();
          if (!completeResponse.ok) throw new Error(completeData.error || 'Your interview could not be finalized.');
          setIsCompleted(true);
        } else {
          throw new Error('Your answer was saved, but the next question is not available yet. Please retry.');
        }
      } else {
        throw new Error('The answer was submitted, but the next question was not returned. Please retry.');
      }
    } catch (e) {
      console.error(e);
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
          <span>Initializing Voice AI Interview Terminal...</span>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <main className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-lg rounded-2xl border border-amber-800/60 bg-slate-900 p-7 text-center">
          <BrainCircuit className="mx-auto h-9 w-9 text-amber-400" />
          <h1 className="mt-3 text-lg font-bold text-white">Interview unavailable</h1>
          <p className="mt-2 text-sm text-slate-300">{sessionError}</p>
        </div>
      </main>
    );
  }

  const proctoringEndpoint = `/api/interview/${token}/proctoring`;
  const codeRunEndpoint = `/api/interview/${token}/code-run`;

  if (isCodingInterview(invitation?.interview?.title)) {
    return (
      <CodingInterviewTerminal
        jobTitle={invitation?.job?.title || invitation?.interview?.title || 'Technical Coding Interview'}
        candidateName={invitation?.candidate?.name || 'Candidate'}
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
      jobTitle={invitation?.interview?.title || invitation?.job?.title || 'Target Role'}
      candidateName={invitation?.candidate?.name || 'Candidate'}
      currentQuestionIndex={questionIndex}
      totalQuestions={totalQuestions}
      currentQuestion={currentQuestion}
      difficulty={difficulty}
      onAnswerSubmit={handleAnswerSubmit}
      submitting={submitting}
      isCompleted={isCompleted}
      proctoringEndpoint={proctoringEndpoint}
      speechToTextToken={token}
    />
  );
}
