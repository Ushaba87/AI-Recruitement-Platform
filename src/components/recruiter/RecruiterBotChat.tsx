'use client';

import React, { useState, useEffect } from 'react';
import { Send, Bot, User, Sparkles, CheckCircle2, AlertCircle, FileText, Briefcase } from 'lucide-react';
import { Badge } from '../common/Badge';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  suggestedActions?: string[];
}

export const RecruiterBotChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hello! I am your **AI Hiring Assistant**. Select a Job and Candidate context on the right to analyze candidate resume match, generate adaptive interview questions, or review interview scorecards using real database records.`,
      suggestedActions: ['Generate Interview Questions', 'Analyze Candidate Match', 'Create Scorecard'],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Selected Context State (Loaded from DB)
  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedCandId, setSelectedCandId] = useState('');

  useEffect(() => {
    fetch('/api/jobs')
      .then((res) => res.json())
      .then((d) => {
        if (d.jobs && d.jobs.length > 0) {
          setJobs(d.jobs);
          setSelectedJobId(d.jobs[0].id);
        }
      });

    fetch('/api/candidates')
      .then((res) => res.json())
      .then((d) => {
        if (d.candidates && d.candidates.length > 0) {
          setCandidates(d.candidates);
          setSelectedCandId(d.candidates[0].id);
        }
      });
  }, []);

  const selectedJobObj = jobs.find((j) => j.id === selectedJobId) || jobs[0];
  const selectedCandObj = candidates.find((c) => c.id === selectedCandId) || candidates[0];

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const userMsg: Message = { role: 'user', content: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/recruiter-bot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          jobContext: selectedJobObj ? { title: selectedJobObj.title, id: selectedJobObj.id } : null,
          candidateContext: selectedCandObj ? { name: selectedCandObj.name, id: selectedCandObj.id } : null,
          chatHistory: messages,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || 'AI Hiring Assistant analysis generated.',
          suggestedActions: data.suggestedActions || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Error connecting to AI Hiring Assistant service. Please verify database connection.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[720px]">
      {/* Left 2 Cols: Chat Window */}
      <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Chat Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                AI Hiring Assistant
                <Badge variant="primary" size="sm">
                  Active Assistant
                </Badge>
              </h3>
              <p className="text-[11px] text-slate-400">Intelligent Recruitment & Candidate Evaluation Guide</p>
            </div>
          </div>
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/30 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-none'
                    : 'bg-slate-950 text-slate-200 border border-slate-800 rounded-tl-none'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1.5 border-t border-slate-800/80">
                    {msg.suggestedActions.map((action, aIdx) => (
                      <button
                        key={aIdx}
                        onClick={() => handleSend(action)}
                        className="px-2.5 py-1 bg-purple-950/60 hover:bg-purple-900/60 border border-purple-700/50 text-purple-300 rounded-lg text-[10px] font-semibold transition"
                      >
                        ⚡ {action}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="w-7 h-7 rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/30 flex items-center justify-center">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-slate-950 text-slate-400 border border-slate-800 rounded-2xl p-3 text-xs flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                <span>AI Hiring Assistant is analyzing database records...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-2 focus-within:border-indigo-500">
            <input
              type="text"
              placeholder="Ask AI Hiring Assistant (e.g. 'Why consider this candidate?' or 'Summarize interview scores')"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none px-2"
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition disabled:opacity-50 flex items-center gap-1.5 shadow-lg"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right 1 Col: Context Sidebar (Loaded from Database) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-2xl space-y-4">
        <div className="space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Active Assistant Context
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">Select DB job and candidate records to target analysis</p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
              Select Target Job:
            </label>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white outline-none focus:border-indigo-500"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.department})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-purple-400" />
              Select Candidate:
            </label>
            <select
              value={selectedCandId}
              onChange={(e) => setSelectedCandId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white outline-none focus:border-indigo-500"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>

          {selectedCandObj && (
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1.5">
              <span className="text-slate-400 font-semibold block">Database Candidate Record:</span>
              <p className="text-white font-bold">{selectedCandObj.name}</p>
              <p className="text-slate-400 text-[11px]">{selectedCandObj.email}</p>
            </div>
          )}
        </div>

        <button
          onClick={() => handleSend(`Summarize ${selectedCandObj?.name || 'candidate'} match for ${selectedJobObj?.title || 'job'}`)}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-xl text-xs font-semibold transition border border-slate-700 flex items-center justify-center gap-2"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Generate Match Report</span>
        </button>
      </div>
    </div>
  );
};
