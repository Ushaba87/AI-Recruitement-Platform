'use client';

import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface InterviewTimerProps {
  currentQuestionIndex: number;
  totalQuestions: number;
}

export const InterviewTimer: React.FC<InterviewTimerProps> = ({
  currentQuestionIndex,
  totalQuestions,
}) => {
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-6 bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl">
      <div className="text-xs">
        <span className="text-slate-400 font-medium">Question </span>
        <span className="text-indigo-400 font-bold">{currentQuestionIndex}</span>
        <span className="text-slate-400"> of {totalQuestions}</span>
      </div>

      <div className="h-4 w-px bg-slate-800"></div>

      <div className="flex items-center gap-2 text-xs">
        <Clock className="w-3.5 h-3.5 text-emerald-400" />
        <span className="text-slate-400 font-medium">Time:</span>
        <span className="font-mono font-bold text-emerald-400">{formatTime(secondsElapsed)}</span>
      </div>
    </div>
  );
};
