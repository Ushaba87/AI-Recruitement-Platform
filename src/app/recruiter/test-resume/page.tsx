'use client';

import React, { useState } from 'react';
import Link from 'next/link';

interface QuestionWithMeta {
  question: string;
  category: string;
  difficulty: string;
  source: 'resume' | 'job_description' | 'both';
  resumeReference?: string;
  jobRequirementReference?: string;
  expectedKeywords?: string[];
}

const SAMPLE_RESUMES = {
  mca: `ALEX RIVERA
Email: alex.rivera@example.com | Phone: +1 (555) 234-5678 | City: Tech City

SUMMARY:
Highly motivated MCA 4th Semester Student with hands-on experience building full-stack web applications, microservices, and AI-assisted tools. Proficient in React, Next.js, Node.js, and PostgreSQL.

EDUCATION:
Master of Computer Applications (MCA), Tech Institute of Technology, 2025 | CGPA: 8.8 / 10.0
Bachelor of Computer Applications (BCA), State University, 2023 | 82%

TECHNICAL SKILLS:
Languages & Frameworks: JavaScript, TypeScript, Python, C++, React, Next.js, Node.js, Express, Tailwind CSS
Databases & Cloud: PostgreSQL, Prisma ORM, MongoDB, Redis, Docker, Git, REST APIs

EXPERIENCE & INTERNSHIPS:
Full Stack Engineer Intern | CloudScale Solutions (Jan 2024 - Aug 2024)
- Developed responsive user interfaces using Next.js 14 and Tailwind CSS.
- Optimized database query execution speed by 35% through indexing and caching in Redis.
- Implemented JWT authentication and role-based access control for 5,000 active users.

Web Developer Intern | TechCorp Labs (Jun 2023 - Dec 2023)
- Built interactive dashboard components and connected front-end to RESTful microservices.

PROJECTS:
1. AI Interview & Proctoring Platform
- Designed an automated AI recruiter video interview suite with camera-based proctoring and voice synthesis.
- Built using Next.js, React, WebRTC, Prisma, and PostgreSQL.

2. E-Commerce Microservices Platform
- Architected payment gateways and inventory tracking services using Node.js and PostgreSQL.

CERTIFICATIONS & ACHIEVEMENTS:
- AWS Certified Cloud Practitioner (2024)
- 1st Place in University National MCA Hackathon 2025`,

  senior: `SARAH CHEN
Email: sarah.chen@techlead.dev | Phone: +1 (555) 987-6543 | San Francisco, CA

SUMMARY:
Senior Full Stack Engineer with 6+ years of experience designing distributed systems, cloud microservices, and AI-driven enterprise software. Expertise in React, Node.js, Python, PostgreSQL, and AWS infrastructure.

TECHNICAL SKILLS:
Languages: TypeScript, JavaScript, Python, Go, SQL
Frontend: React, Next.js, Redux Toolkit, Tailwind CSS, Webpack
Backend & Databases: Node.js, Express, FastAPI, Django, PostgreSQL, Redis, DynamoDB
DevOps & Tools: Docker, Kubernetes, AWS (EC2, S3, ECS, Lambda), Terraform, CI/CD, Git

WORK EXPERIENCE:
Lead Software Engineer | Enterprise AI Systems (2022 - Present)
- Led team of 8 engineers building real-time data processing pipelines handling 10M+ daily events.
- Migrated monolithic monolith architecture into scalable Kubernetes microservices, reducing cloud costs by 28%.
- Integrated OpenAI LLM APIs and vector embeddings into customer support automation products.

Senior Full Stack Engineer | DataFlow Tech (2019 - 2022)
- Built high-throughput backend APIs in Node.js and PostgreSQL for enterprise metrics dashboard.
- Implemented real-time WebSockets streaming for live analytics graphs used by 200k daily users.

EDUCATION:
B.S. in Computer Science | University of California, Berkeley (2019)`,
};

const SAMPLE_JOBS = {
  fullstack: `JOB TITLE: Senior Full Stack Developer (React & Node.js)
DEPARTMENT: Engineering
LOCATION: Remote / Hybrid

JOB DESCRIPTION:
We are seeking a skilled Full Stack Engineer to join our high-growth platform team. You will lead the development of enterprise web applications, integrate AI services, and optimize scalable database infrastructure.

KEY RESPONSIBILITIES:
- Architect and build modern web applications using React, Next.js, TypeScript, and Node.js.
- Design high-performance PostgreSQL database schemas, write complex queries, and ensure data safety.
- Collaborate with product designers and AI engineers to build real-time voice and video features.
- Write unit, integration, and end-to-end tests to guarantee high system reliability.

REQUIRED SKILLS & QUALIFICATIONS:
- 3+ years of software development experience with React and Node.js.
- Strong proficiency in TypeScript, PostgreSQL, REST APIs, and Git version control.
- Experience with Docker containerization and cloud deployment on AWS or GCP.
- Excellent communication skills and ability to thrive in a collaborative environment.`,

  mca: `JOB TITLE: MCA Graduate / Junior Software Engineer
DEPARTMENT: Software Development

JOB DESCRIPTION:
Great opportunity for fresh MCA / BCA graduates or junior developers! You will work on full-stack web applications, REST APIs, and database integrations under the mentorship of senior engineers.

REQUIREMENTS:
- Strong foundations in Web Development (JavaScript, React, Node.js).
- Basic understanding of relational databases (PostgreSQL or MySQL).
- Good problem solving skills and passion for learning new technologies.`,
};

export default function TestResumePage() {
  const [resumeText, setResumeText] = useState<string>(SAMPLE_RESUMES.mca);
  const [jobDescription, setJobDescription] = useState<string>(SAMPLE_JOBS.fullstack);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [result, setResult] = useState<{
    rawText?: string;
    structuredJson?: any;
    questions?: QuestionWithMeta[];
    matchScore?: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<'questions' | 'json' | 'raw'>('questions');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage('The resume file must be 15 MB or smaller.');
      e.target.value = '';
      return;
    }
    setResumeFile(file);
    setFileName(file.name);
    setResumeText('');
    setResult(null);
    setErrorMessage('');
  };

  const handleRunParser = async () => {
    if ((!resumeFile && !resumeText.trim()) || !jobDescription.trim()) {
      setErrorMessage('Enter both a resume and a job description before running the analysis.');
      return;
    }
    setLoading(true);
    setResult(null);
    setErrorMessage('');

    try {
      let res: Response;
      if (resumeFile) {
        const formData = new FormData();
        formData.append('file', resumeFile);
        formData.append('jobDescriptionText', jobDescription);
        res = await fetch('/api/ai/match-resume-job', { method: 'POST', body: formData });
      } else {
        res = await fetch('/api/ai/match-resume-job', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resumeText, jobDescriptionText: jobDescription }),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Resume analysis failed. Please try again.');
      setResult({
        rawText: data.rawText || resumeText,
        structuredJson: data.parsedResume,
        questions: Array.isArray(data.questions) ? data.questions : [],
        matchScore: data.matchScore ?? data.matchResult?.overallMatchScore ?? 0,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Resume analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Navigation Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl backdrop-blur-md">
          <div>
            <div className="flex items-center gap-3">
              <span className="bg-purple-500/20 text-purple-400 text-xs font-semibold px-3 py-1 rounded-full border border-purple-500/30">
                Developer & Recruiter Debug Testing Lab
              </span>
              <span className="text-xs text-slate-400">Resume + Job Analysis</span>
            </div>
            <h1 className="text-2xl font-bold text-white mt-2">Resume Parser & Question Generator Debugger</h1>
            <p className="text-sm text-slate-400 mt-1">
              Test live PDF/DOCX/TXT resume parsing, inspect raw text & structured JSON schema, and verify personalized AI questions with source metadata pills.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/recruiter/resume-review"
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2.5 rounded-xl font-medium text-sm transition border border-slate-700 flex items-center gap-2"
            >
              <span>📋</span> Recruiter Resume Review
            </Link>
            <Link
              href="/recruiter/interviews/builder"
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition shadow-lg shadow-indigo-600/20 flex items-center gap-2"
            >
              <span>🚀</span> Interview Builder
            </Link>
          </div>
        </div>

        {/* Input Laboratory Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Resume Upload / Input */}
          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <span>📄</span> Candidate Resume Input
              </h2>
              <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-700 transition">
                <span>📁 Upload File (PDF/DOCX/TXT)</span>
                <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            {fileName && (
              <p className="text-xs text-emerald-300">Selected resume: {fileName}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Quick Presets:</span>
              <button
                type="button"
                onClick={() => { setResumeFile(null); setFileName(''); setResumeText(SAMPLE_RESUMES.mca); }}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded border border-slate-800 transition"
              >
                MCA Fresh Graduate
              </button>
              <button
                type="button"
                onClick={() => { setResumeFile(null); setFileName(''); setResumeText(SAMPLE_RESUMES.senior); }}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded border border-slate-800 transition"
              >
                Senior Full Stack Engineer
              </button>
            </div>

            <textarea
              rows={12}
              value={resumeText}
              onChange={(e) => { setResumeText(e.target.value); setResumeFile(null); setFileName(''); }}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 outline-none focus:ring-1 focus:ring-purple-500"
              placeholder="Paste raw resume text here or upload document above..."
            />
          </div>

          {/* Job Description Input */}
          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <span>🎯</span> Job Description & Requirements Input
              </h2>
              <span className="text-xs text-slate-400">Target Role Criteria</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Quick Presets:</span>
              <button
                type="button"
                onClick={() => setJobDescription(SAMPLE_JOBS.fullstack)}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded border border-slate-800 transition"
              >
                Senior Full Stack Developer
              </button>
              <button
                type="button"
                onClick={() => setJobDescription(SAMPLE_JOBS.mca)}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded border border-slate-800 transition"
              >
                Junior MCA Developer
              </button>
            </div>

            <textarea
              rows={12}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 outline-none focus:ring-1 focus:ring-purple-500"
              placeholder="Paste target job description and requirements here..."
            />
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-center pt-2">
          <button
            onClick={handleRunParser}
            disabled={loading || (!resumeFile && !resumeText.trim()) || !jobDescription.trim()}
            className="bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white px-8 py-3.5 rounded-2xl font-bold text-base shadow-xl shadow-indigo-600/30 transition transform hover:-translate-y-0.5 disabled:opacity-50 flex items-center gap-3"
          >
            {loading ? (
              <>
                <span className="animate-spin text-lg">⚙️</span>
                <span>Parsing Resume & Matching AI Engine...</span>
              </>
            ) : (
              <>
                <span>🚀 Run Multi-Section Parser & Generate Personalized Questions</span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <div role="alert" className="mx-auto max-w-3xl rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {errorMessage}
          </div>
        )}

        {/* Results Area */}
        {result && (
          <div className="bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl p-6 space-y-6">
            {/* Results Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-4">
                <div className="bg-emerald-500/20 text-emerald-400 p-3 rounded-xl border border-emerald-500/30 text-center">
                  <span className="text-2xl font-bold">{result.matchScore}%</span>
                  <p className="text-[10px] font-semibold uppercase tracking-wider">Match Score</p>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Parser & Matching Results</h3>
                  <p className="text-xs text-slate-400">
                    Candidate: <span className="text-indigo-400 font-semibold">{result.structuredJson?.name || 'Candidate'}</span> | Extracted {result.structuredJson?.skills?.length || 0} Skills
                  </p>
                </div>
              </div>

              {/* View Selector Tabs */}
              <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                <button
                  onClick={() => setActiveTab('questions')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'questions'
                      ? 'bg-purple-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ✨ AI Questions & Metadata
                </button>
                <button
                  onClick={() => setActiveTab('json')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'json'
                      ? 'bg-purple-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  &#123;&#125; Parsed Resume JSON
                </button>
                <button
                  onClick={() => setActiveTab('raw')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'raw'
                      ? 'bg-purple-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  📄 Raw Text
                </button>
              </div>
            </div>

            {/* Questions Tab */}
            {activeTab === 'questions' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-300">
                    Generated Personalized Interview Questions ({result.questions?.length || 0})
                  </h4>
                  <span className="text-xs text-indigo-400 font-mono">Grounded in the supplied resume and job description</span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {result.questions?.map((q, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-950 p-5 rounded-xl border border-slate-800/90 space-y-3 shadow-md hover:border-slate-700 transition"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-400">Question #{idx + 1}</span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                              q.source === 'resume'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : q.source === 'job_description'
                                ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            Source: {q.source === 'both' ? 'Resume + Job Description' : q.source === 'resume' ? 'Candidate Resume' : 'Job Requirements'}
                          </span>
                          <span className="text-[11px] font-semibold bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full">
                            {q.difficulty}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm text-indigo-100 font-medium leading-relaxed">{q.question}</p>

                      {/* Source Metadata References */}
                      <div className="pt-2 border-t border-slate-900 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                        {q.resumeReference && (
                          <div className="bg-slate-900/60 p-2 rounded border border-amber-900/30 text-amber-200/90">
                            <span className="font-semibold text-amber-400">📌 Resume Match: </span>
                            {q.resumeReference}
                          </div>
                        )}
                        {q.jobRequirementReference && (
                          <div className="bg-slate-900/60 p-2 rounded border border-sky-900/30 text-sky-200/90">
                            <span className="font-semibold text-sky-400">🎯 Job Requirement: </span>
                            {q.jobRequirementReference}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {!result.questions?.length && (
                    <p className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
                      No interview questions were generated for this analysis.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* JSON Tab */}
            {activeTab === 'json' && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-300">Structured Resume JSON Schema Output</h4>
                <pre className="bg-slate-950 text-indigo-300 p-5 rounded-xl border border-slate-800 text-xs font-mono overflow-x-auto max-h-[600px]">
                  {JSON.stringify(result.structuredJson, null, 2)}
                </pre>
              </div>
            )}

            {/* Raw Text Tab */}
            {activeTab === 'raw' && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-300">Raw Extracted Document Text</h4>
                <pre className="bg-slate-950 text-slate-300 p-5 rounded-xl border border-slate-800 text-xs font-mono whitespace-pre-wrap max-h-[600px]">
                  {result.rawText}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
