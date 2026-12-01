import { getCodingChallenge, getHiringCodingChallenge } from '@/lib/interview/coding-round';

/**
 * AIService - Berri Bot Recruitment Agent & True AI Evaluation Engine
 * Evaluates candidate spoken transcripts using real AI LLM semantic analysis.
 * Removes all fake/heuristic word-count and keyword-matching scores.
 */

export interface GeneratedQuestionItem {
  question_text: string;
  category: string;
  difficulty: string;
  target_skill: string;
  reason: string;
  resume_reference: string;
  expected_answer?: string;
  codingProblemKey?: string;
  publicTestCases?: { input: string; expectedOutput: string }[];
}

export interface SkillEvaluationItem {
  skill: string;
  score: number;
  evidence: string;
  feedback: string;
}

export interface EvaluationResult {
  status: 'SUCCESS' | 'FAILED' | 'EMPTY';
  overallScore: number | null;
  technicalScore: number | null;
  communicationScore: number | null;
  relevanceScore: number | null;
  problemSolvingScore: number | null;
  confidenceScore: number | null;
  strengths: string[];
  weaknesses: string[];
  feedback: string;
  reasoning?: string;
  skillEvaluations?: SkillEvaluationItem[];
}

export class AIService {
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.AI_API_KEY || '';
    this.baseUrl = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
    this.model = process.env.AI_MODEL || 'gpt-4o-mini';
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  /**
   * Helper: Parse required skills from Job
   */
  private extractJobSkills(job: { title: string; description?: string; requiredSkills?: string[] }): string[] {
    if (Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0) {
      return job.requiredSkills.filter(Boolean);
    }
    if (job.description && job.description.trim()) {
      // Extract comma or space separated keywords if available in description
      const matches = job.description.match(/\b([A-Z][a-zA-Z0-9.+#]{1,15})\b/g);
      if (matches && matches.length > 0) {
        return Array.from(new Set(matches)).slice(0, 5);
      }
    }
    return [];
  }

  /**
   * Build a predictable, entry-level question sequence for real hiring interviews.
   * These questions are deliberately independent of adaptive difficulty so a strong
   * earlier answer does not turn the screening round into an advanced exam.
   */
  private generateHiringScreeningQuestion(params: {
    candidateResume: any;
    job: { title: string; companyName?: string; description?: string; responsibilities?: string; requiredSkills?: string[] };
    questionIndex: number;
  }): GeneratedQuestionItem {
    const candidateSkills: string[] = Array.isArray(params.candidateResume?.skills)
      ? (params.candidateResume.skills as unknown[]).filter((skill): skill is string => typeof skill === 'string' && Boolean(skill.trim()))
      : [];
    const requiredSkills = (params.job.requiredSkills || [])
      .filter((skill): skill is string => typeof skill === 'string' && Boolean(skill.trim()));
    const matchedSkill = requiredSkills.find((required) =>
      candidateSkills.some((candidate) => candidate.toLowerCase().includes(required.toLowerCase()) || required.toLowerCase().includes(candidate.toLowerCase()))
    );
    const focusSkill = matchedSkill || requiredSkills[0] || candidateSkills[0] || 'a relevant skill';
    const projects = Array.isArray(params.candidateResume?.projects) ? params.candidateResume.projects : [];
    const project = projects.find((item: any) => typeof item?.title === 'string' && item.title.trim());
    const experiences = Array.isArray(params.candidateResume?.experience) ? params.candidateResume.experience : [];
    const experience = experiences.find((item: any) => typeof item?.role === 'string' && item.role.trim());
    const role = params.job.title || 'this role';
    const company = params.job.companyName?.trim() || 'the company';
    const roleDetails = params.job.responsibilities?.trim() || params.job.description?.trim() || '';
    const firstResponsibility = roleDetails
      .split(/\n|(?<=[.!?])\s+/)
      .map((item) => item.replace(/^[-*•\d.\s]+/, '').trim())
      .find(Boolean)
      ?.slice(0, 180);

    const questions: GeneratedQuestionItem[] = [
      {
        question_text: `Please introduce yourself and briefly share your education, experience, or interests that relate to the ${role} role. Take a moment to think before you answer.`,
        category: 'Introduction', difficulty: 'EASY', target_skill: 'Introduction',
        reason: 'Opening question for a clear and welcoming start to the hiring interview.',
        resume_reference: 'Candidate introduction',
        expected_answer: 'A clear, relevant introduction that describes the candidate’s background, education, experience, or interests in their own words.',
      },
      {
        question_text: `What do you know about ${company}, and what interests you about working here? You may also share what you would like to learn about the company.`,
        category: 'HR', difficulty: 'EASY', target_skill: 'Motivation',
        reason: 'Basic company-interest question for the first-round interview.',
        resume_reference: 'Candidate’s own explanation',
        expected_answer: 'A personal explanation of what interests the candidate about the company or role, including something they know or hope to learn.',
      },
      {
        question_text: firstResponsibility
          ? `The job posting mentions “${firstResponsibility}.” In your own words, what do you understand this responsibility to involve?`
          : `In your own words, what do you understand about the main responsibilities of the ${role} role?`,
        category: 'Role Specific', difficulty: 'EASY', target_skill: 'Role Understanding',
        reason: 'Checks the candidate’s basic understanding of the advertised role.',
        resume_reference: 'Job title and responsibilities',
        expected_answer: 'A simple explanation of one or more responsibilities described in the job posting, in the candidate’s own words.',
      },
      {
        question_text: project
          ? `Your resume mentions the project “${String(project.title).slice(0, 100)}.” What was the project for, and what part did you personally contribute?`
          : experience
            ? `Your resume mentions your experience as ${String(experience.role).slice(0, 100)}. Could you describe one task you worked on and what you personally contributed?`
            : 'Please describe a project, coursework assignment, or personal activity you worked on and explain what you personally contributed.',
        category: 'Resume Project', difficulty: 'EASY', target_skill: 'Project Contribution',
        reason: 'Invites the candidate to explain a real project or experience in straightforward terms.',
        resume_reference: project ? `Resume project: ${project.title}` : experience ? `Resume experience: ${experience.role}` : 'Candidate-selected project or coursework',
        expected_answer: 'A concrete description of the project or task and the candidate’s own contribution. Credit clear examples without requiring advanced technical detail.',
      },
      {
        question_text: matchedSkill
          ? `Your resume lists ${matchedSkill}, which is also relevant to this job. Can you share one simple example of when you used it?`
          : `Which skill from your experience feels most relevant to this job? Please give one simple example of how you have used it or learned it.`,
        category: 'Role Specific', difficulty: 'EASY', target_skill: focusSkill,
        reason: 'Connects one resume or job skill to a simple example from the candidate.',
        resume_reference: matchedSkill ? `Matching resume and job skill: ${matchedSkill}` : 'Candidate-selected relevant skill',
        expected_answer: 'A skill relevant to the role is identified and supported with a clear example of use, learning, or practice.',
      },
      {
        question_text: project
          ? `What was one challenge you faced while working on “${String(project.title).slice(0, 100)},” and how did you handle it?`
          : 'Tell me about one challenge you faced in a project or task and what you did to address it.',
        category: 'Behavioral', difficulty: 'EASY', target_skill: 'Problem Solving',
        reason: 'Basic behavioral question focused on the candidate’s own actions.',
        resume_reference: project ? `Resume project: ${project.title}` : 'Candidate-selected example',
        expected_answer: 'A simple challenge, the candidate’s action, and what happened or what they learned. No complex system-design answer is expected.',
      },
      {
        question_text: 'When you work with other people on a project, what part do you usually take responsibility for?',
        category: 'Behavioral', difficulty: 'EASY', target_skill: 'Teamwork',
        reason: 'Simple teamwork question that allows candidates to describe their own contribution.',
        resume_reference: 'Candidate’s own example',
        expected_answer: 'A clear description of the candidate’s role or contribution when working with others, supported by an example where possible.',
      },
      {
        question_text: `What is one skill you would like to develop further for the ${role} role?`,
        category: 'Role Specific', difficulty: 'EASY', target_skill: focusSkill,
        reason: 'Encourages a brief, job-related reflection without requiring advanced knowledge.',
        resume_reference: 'Candidate’s own learning goal',
        expected_answer: 'A reasonable learning goal related to the role and a brief explanation of why it is useful.',
      },
      {
        question_text: `If you joined as a ${role}, what is one part of the role you would be interested in learning or helping with first?`,
        category: 'Situational', difficulty: 'EASY', target_skill: 'Role Interest',
        reason: 'Basic forward-looking question about role interest and learning.',
        resume_reference: 'Job title and candidate’s interests',
        expected_answer: 'A reasonable first area of interest or learning related to the role. Credit a thoughtful answer without requiring prior experience.',
      },
      {
        question_text: 'Is there anything about your experience or interest in this role that you would like the recruiter to know?',
        category: 'Closing', difficulty: 'EASY', target_skill: 'Additional Information',
        reason: 'Gives the candidate a clear opportunity to add relevant information before the interview ends.',
        resume_reference: 'Candidate’s own explanation',
        expected_answer: 'Any relevant additional information the candidate chooses to share. A concise answer is acceptable.',
      },
    ];

    return questions[(Math.max(1, params.questionIndex) - 1) % questions.length];
  }

  /**
   * Generate personalized interview questions matching real Candidate Resume + real Job Description (Preview / Batch)
   */
  async generatePersonalizedQuestions(params: {
    candidateResume: any;
    job: {
      title: string;
      description?: string;
      requiredSkills?: string[];
      responsibilities?: string;
      experienceReq?: string;
    };
    settings?: {
      totalQuestions?: number;
      difficulty?: string;
      category?: string;
    };
  }): Promise<GeneratedQuestionItem[]> {
    const totalQuestions = Math.min(Math.max(Math.round(params.settings?.totalQuestions || 5), 1), 10);
    const job = {
      title: params.job.title,
      description: params.job.description || '',
      requiredSkills: params.job.requiredSkills || [],
      responsibilities: params.job.responsibilities || '',
      experienceReq: params.job.experienceReq || '',
    };
    const q1 = await this.generateFirstQuestion({
      candidateResume: params.candidateResume,
      job,
      difficulty: params.settings?.difficulty || 'MEDIUM',
    });

    const questions: GeneratedQuestionItem[] = [q1];
    if (this.isConfigured()) {
      try {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: `Create ${totalQuestions} fair, job-specific interview questions. Use the complete job description, required skills and responsibilities, and the candidate's actual resume evidence. Ask about role requirements the resume supports, and probe gaps without assuming experience the resume does not show. Questions must be distinct and answerable. Do not ask about protected characteristics. Return JSON only: {"questions":[{"question_text":"...","category":"Technical|Behavioral|Situational|Role Specific","difficulty":"EASY|MEDIUM|HARD|EXPERT","target_skill":"...","reason":"...","resume_reference":"...","expected_answer":"..."}]}.`,
              },
              { role: 'user', content: JSON.stringify({ job, candidateResume: params.candidateResume, difficulty: params.settings?.difficulty || 'MEDIUM', category: params.settings?.category || 'Role Specific' }) },
            ],
            temperature: 0.25,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(String(content).replace(/```json|```/g, '').trim());
            const generated = Array.isArray(parsed) ? parsed : parsed.questions;
            if (Array.isArray(generated)) {
              const seen = new Set([q1.question_text.trim().toLowerCase()]);
              for (const item of generated) {
                if (typeof item?.question_text !== 'string' || !item.question_text.trim()) continue;
                const key = item.question_text.trim().toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                questions.push({
                  question_text: item.question_text.trim(),
                  category: item.category || 'Role Specific',
                  difficulty: item.difficulty || params.settings?.difficulty || 'MEDIUM',
                  target_skill: item.target_skill || '',
                  reason: item.reason || 'Generated from the job requirements and candidate profile.',
                  resume_reference: item.resume_reference || 'Candidate resume reviewed',
                  expected_answer: item.expected_answer || undefined,
                });
                if (questions.length >= totalQuestions) break;
              }
            }
          }
        }
      } catch (error) {
        console.warn('AI personalized question batch failed; completing with contextual questions:', error);
      }
    }

    const requiredSkills = job.requiredSkills.filter(Boolean);
    const candidateSkills = Array.isArray(params.candidateResume?.skills) ? params.candidateResume.skills.filter(Boolean) : [];
    const focusSkills = [...new Set([...requiredSkills, ...candidateSkills])];
    const responsibilities = [job.responsibilities, job.description].filter(Boolean).join(' ');
    const responsibilitySentence = responsibilities.match(/[^.!?]+[.!?]?/)?.[0]?.trim() || `the core responsibilities of the ${job.title} role`;
    while (questions.length < totalQuestions) {
      const skill = focusSkills[(questions.length - 1) % Math.max(focusSkills.length, 1)] || job.title;
      const previousQuestions = questions.map((question) => question.question_text.toLowerCase());
      const candidateProject = Array.isArray(params.candidateResume?.projects) ? params.candidateResume.projects[0] : null;
      const resumeReference = candidateProject?.title ? `Resume project: ${candidateProject.title}` : `Resume skills: ${candidateSkills.slice(0, 4).join(', ') || 'no structured skills listed'}`;
      let questionText = `The ${job.title} role involves ${responsibilitySentence} Your resume lists ${skill}. Describe a specific example of how you used ${skill}, the decisions you made, and how you would apply that experience to this role.`;
      if (previousQuestions.includes(questionText.toLowerCase())) {
        questionText = `For this ${job.title} position, how would you use ${skill} to meet a key requirement in the job description? Explain your approach, trade-offs, and how you would measure the result.`;
      }
      const questionAngles = ['test the approach', 'monitor it in production', 'handle a failure case', 'explain the main trade-off', 'measure the outcome', 'review a deployment', 'manage data quality', 'communicate a decision', 'improve reliability', 'evaluate an alternative'];
      let variation = 0;
      while (previousQuestions.includes(questionText.toLowerCase()) && variation < questionAngles.length) {
        const angle = questionAngles[variation % questionAngles.length];
        questionText = `For the ${job.title} role, explain how you would ${angle} when applying ${skill} to ${responsibilitySentence} (${variation + 1})`;
        variation += 1;
      }
      questions.push({
        question_text: questionText,
        category: params.settings?.category || 'Role Specific',
        difficulty: params.settings?.difficulty || 'MEDIUM',
        target_skill: skill,
        reason: `Tests ${skill} against the job requirements and asks the candidate to connect their resume evidence to the role.`,
        resume_reference: resumeReference,
      });
    }
    return questions.slice(0, totalQuestions);
  }

  /**
   * Generate FIRST Question for Candidate Interview on-the-fly
   */
  async generateFirstQuestion(params: {
    candidateResume: {
      name?: string | null;
      summary?: string | null;
      skills?: string[];
      education?: any[];
      experience?: any[];
      projects?: any[];
      rawText?: string;
    };
    job: {
      title: string;
      description?: string;
      requiredSkills?: string[];
      responsibilities?: string;
      experienceReq?: string;
    };
    interviewMode?: 'CODING' | 'HIRING_CODING' | 'HIRING_SCREENING';
    difficulty?: string;
    companyName?: string;
  }): Promise<GeneratedQuestionItem> {
    const defaultDifficulty = params.difficulty || 'MEDIUM';
    const requiredSkills = this.extractJobSkills(params.job);
    const candidateSkills = Array.isArray(params.candidateResume?.skills) ? params.candidateResume.skills : [];
    const candidateProjects = Array.isArray(params.candidateResume?.projects) ? params.candidateResume.projects : [];
    const candidateExperience = Array.isArray(params.candidateResume?.experience) ? params.candidateResume.experience : [];
    const targetSkill = requiredSkills.find((required) => candidateSkills.some((candidate) => candidate.toLowerCase().includes(required.toLowerCase()) || required.toLowerCase().includes(candidate.toLowerCase()))) || requiredSkills[0] || candidateSkills[0] || 'Role Requirements';

    if (params.interviewMode === 'HIRING_CODING') {
      const challenge = getHiringCodingChallenge(1, {
        jobTitle: params.job.title,
        jobDescription: params.job.description,
        responsibilities: params.job.responsibilities,
        requiredSkills,
        resumeSkills: candidateSkills,
      });
      return {
        question_text: challenge.prompt,
        category: 'Coding',
        difficulty: defaultDifficulty,
        target_skill: challenge.targetSkill,
        reason: challenge.reason,
        resume_reference: challenge.resumeReference,
        expected_answer: challenge.expectedAnswer,
        codingProblemKey: challenge.key,
        publicTestCases: challenge.publicTestCases,
      };
    }

    if (params.interviewMode === 'CODING') {
      const codingRole = params.job.title.replace(/^AI Practice:\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim() || params.job.title;
      const challenge = getCodingChallenge(1, codingRole);
      return {
        question_text: challenge.prompt,
        category: 'Coding',
        difficulty: defaultDifficulty,
        target_skill: 'Algorithms and Data Structures',
        reason: `Technical coding practice assessment for ${codingRole}.`,
        resume_reference: candidateSkills.length ? `Resume skills: ${candidateSkills.slice(0, 4).join(', ')}` : 'Role-based coding practice',
        expected_answer: challenge.expectedAnswer,
        codingProblemKey: challenge.key,
        publicTestCases: challenge.publicTestCases,
      };
    }

    if (params.interviewMode === 'HIRING_SCREENING') {
      return this.generateHiringScreeningQuestion({
        candidateResume: params.candidateResume,
        job: { ...params.job, companyName: params.companyName },
        questionIndex: 1,
      });
    }

    // Try LLM API if configured
    if (this.isConfigured()) {
      try {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: `You are a fair AI interviewer. Generate the FIRST interview question for a candidate. Use the full job description, responsibilities, required skills, and the candidate's actual resume evidence. Connect a real resume project or skill to a requirement of the role. Do not invent candidate experience or ask about protected characteristics. ${params.interviewMode === 'CODING' ? 'This is a technical coding interview: present one concrete, runnable programming problem aligned with the target role, include clear input/output expectations and a small example, and ask the candidate to explain complexity and implement it in the coding workspace.' : ''} Output JSON only with fields: question_text, category, difficulty, target_skill, reason, resume_reference.`,
              },
              {
                role: 'user',
                content: JSON.stringify({
                  candidateResume: params.candidateResume,
                  job: params.job,
                  jobTitle: params.job.title,
                  jobDescription: params.job.description || '',
                  requiredSkills,
                  responsibilities: params.job.responsibilities || '',
                  experienceReq: params.job.experienceReq || '',
                  difficulty: defaultDifficulty,
                  interviewMode: params.interviewMode || 'STANDARD',
                }),
              },
            ],
            temperature: 0.3,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            const cleanJson = content.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleanJson);
            if (parsed.question_text) {
              return parsed;
            }
          }
        }
      } catch (err) {
        console.warn('AI API first question call failed, using rule-based generator:', err);
      }
    }

    // Deterministic Rule-Based First Question Generator
    const candidateName = params.candidateResume?.name || 'Candidate';
    const topCandSkill = targetSkill;
    const focusSource = params.job.responsibilities?.trim() || params.job.description?.trim() || '';
    const firstJobFocus = focusSource.split(/[.!?]\s+/).find((sentence) => sentence.trim().length > 24)?.trim() || focusSource;
    const jobFocus = firstJobFocus.replace(/\s+/g, ' ').slice(0, 220) || `the requirements of the ${params.job.title} role`;

    if (params.interviewMode === 'CODING') {
      const codingRole = params.job.title.replace(/^AI Practice:\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim() || params.job.title;
      return {
        question_text: `Technical coding interview for ${codingRole}: Given an array of integers and a target value, return the indices of two different elements whose values add up to the target. Return no pair if none exists. Example: [2, 7, 11, 15], target 9 → [0, 1]. Explain your approach and time/space complexity, then implement it in the coding workspace.`,
        category: 'Coding',
        difficulty: defaultDifficulty,
        target_skill: 'Algorithms and Data Structures',
        reason: 'Technical coding practice question with a runnable implementation and complexity discussion.',
        resume_reference: candidateSkills.length ? `Resume skills: ${candidateSkills.slice(0, 4).join(', ')}` : 'Role-based coding practice',
      };
    }

    if (candidateProjects.length > 0 && candidateProjects[0].title) {
      const proj = candidateProjects[0];
      const tech = Array.isArray(proj.technologies) && proj.technologies.length > 0 ? proj.technologies.join(', ') : topCandSkill;
      return {
        question_text: `Welcome, ${candidateName}. Your resume highlights the project "${proj.title}"${proj.description ? ` (${String(proj.description).slice(0, 180)})` : ''}, and the job posting emphasizes: "${jobFocus}". Walk me through how you used ${tech} in that project and how the experience would help you deliver this responsibility.`,
        category: 'Introduction',
        difficulty: defaultDifficulty,
        target_skill: topCandSkill,
        reason: `First question introduces candidate focusing on real project "${proj.title}" from their resume.`,
        resume_reference: `Project: ${proj.title}`,
      };
    }

    if (candidateExperience.length > 0 && candidateExperience[0].role) {
      const exp = candidateExperience[0];
      return {
        question_text: `Welcome, ${candidateName}. Looking at your experience as ${exp.role}${exp.company ? ` at ${exp.company}` : ''}, describe a result you delivered that relates to this job requirement: "${jobFocus}". Include what you personally did and the outcome.`,
        category: 'Introduction',
        difficulty: defaultDifficulty,
        target_skill: topCandSkill,
        reason: `First question introduces candidate based on work experience as ${exp.role}.`,
        resume_reference: `Experience: ${exp.role}`,
      };
    }

    return {
        question_text: candidateSkills.length > 0
        ? `Welcome, ${candidateName}. Your resume lists ${candidateSkills.slice(0, 4).join(', ')}. The job posting emphasizes: "${jobFocus}". Choose one of those skills and describe a specific example of how you used it to handle work like this requirement.`
        : `Welcome, ${candidateName}. The job posting emphasizes: "${jobFocus}". Could you introduce yourself and describe relevant experience or a project that prepares you to handle this responsibility?`,
      category: 'Introduction',
      difficulty: defaultDifficulty,
      target_skill: topCandSkill,
      reason: `First question introduces candidate based on resume skills (${candidateSkills.slice(0, 3).join(', ')}).`,
      resume_reference: candidateSkills.length > 0 ? `Skills: ${candidateSkills.slice(0, 3).join(', ')}` : 'Resume Overview',
    };
  }

  /**
   * Generate Next Adaptive Question ON-THE-FLY based on Spoken Transcript Performance
   */
  async generateNextAdaptiveQuestion(params: {
    candidateResume: any;
    job: { title: string; description?: string; requiredSkills?: string[]; responsibilities?: string; experienceReq?: string };
    previousQuestions: Array<{ question: string; category?: string; skill?: string }>;
    previousAnswers: Array<{ transcript: string; score: number | null; feedback?: string }>;
    currentDifficulty: string;
    nextQuestionIndex: number;
    interviewMode?: 'CODING' | 'HIRING_CODING' | 'HIRING_SCREENING';
    lastEvaluation?: EvaluationResult;
    companyName?: string;
  }): Promise<GeneratedQuestionItem> {
    const requiredSkills = this.extractJobSkills(params.job);
    const lastAnswer = params.previousAnswers[params.previousAnswers.length - 1];
    const lastScore = params.lastEvaluation?.overallScore ?? lastAnswer?.score ?? null;

    if (params.interviewMode === 'HIRING_SCREENING') {
      return this.generateHiringScreeningQuestion({
        candidateResume: params.candidateResume,
        job: { ...params.job, companyName: params.companyName },
        questionIndex: params.nextQuestionIndex,
      });
    }

    // Determine Next Difficulty Level: EASY -> MEDIUM -> HARD -> EXPERT
    let nextDifficulty = params.currentDifficulty || 'MEDIUM';
    if (lastScore !== null) {
      if (lastScore >= 80) {
        if (nextDifficulty === 'EASY') nextDifficulty = 'MEDIUM';
        else if (nextDifficulty === 'MEDIUM') nextDifficulty = 'HARD';
        else if (nextDifficulty === 'HARD') nextDifficulty = 'EXPERT';
      } else if (lastScore < 60) {
        if (nextDifficulty === 'EXPERT') nextDifficulty = 'HARD';
        else if (nextDifficulty === 'HARD') nextDifficulty = 'MEDIUM';
        else if (nextDifficulty === 'MEDIUM') nextDifficulty = 'EASY';
      }
    }

    // Determine Untested Required Job Skill
    const askedQuestionsText = params.previousQuestions.map((q) => (q.question || '').toLowerCase()).join(' ');
    const unaskedSkills = requiredSkills.filter((s) => !askedQuestionsText.includes(s.toLowerCase()));
    const targetSkill = params.interviewMode === 'CODING' || params.interviewMode === 'HIRING_CODING'
      ? 'Algorithms and Data Structures'
      : unaskedSkills[0] || requiredSkills[params.nextQuestionIndex % requiredSkills.length] || requiredSkills[0] || 'System Architecture';

    if (params.interviewMode === 'HIRING_CODING') {
      const resumeSkills = Array.isArray(params.candidateResume?.skills) ? params.candidateResume.skills : [];
      const challenge = getHiringCodingChallenge(params.nextQuestionIndex, {
        jobTitle: params.job.title,
        jobDescription: params.job.description,
        responsibilities: params.job.responsibilities,
        requiredSkills,
        resumeSkills,
      });
      return {
        question_text: challenge.prompt,
        category: 'Coding',
        difficulty: nextDifficulty,
        target_skill: challenge.targetSkill,
        reason: `${challenge.reason} Difficulty: ${nextDifficulty}.`,
        resume_reference: challenge.resumeReference,
        expected_answer: challenge.expectedAnswer,
        codingProblemKey: challenge.key,
        publicTestCases: challenge.publicTestCases,
      };
    }

    if (params.interviewMode === 'CODING') {
      const codingRole = params.job.title.replace(/^AI Practice:\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim() || params.job.title;
      const challenge = getCodingChallenge(params.nextQuestionIndex, codingRole);
      return {
        question_text: challenge.prompt,
        category: 'Coding',
        difficulty: nextDifficulty,
        target_skill: targetSkill,
        reason: `Technical coding practice assessment adapted to ${nextDifficulty}.`,
        resume_reference: Array.isArray(params.candidateResume?.skills) && params.candidateResume.skills.length
          ? `Resume skills: ${params.candidateResume.skills.slice(0, 4).join(', ')}`
          : 'Role-based coding practice',
        expected_answer: challenge.expectedAnswer,
        codingProblemKey: challenge.key,
        publicTestCases: challenge.publicTestCases,
      };
    }

    // Try LLM API if configured
    if (this.isConfigured()) {
      try {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: `You are a fair AI Interviewer generating Question ${params.nextQuestionIndex} on-the-fly.
STRICT RULES:
1. Base question on candidate's previous performance, target skill (${targetSkill}), the full job description, responsibilities and required skills (${requiredSkills.join(', ')}), and relevant evidence from the candidate's resume.
2. DO NOT repeat any of the previous questions: ${JSON.stringify(params.previousQuestions.map(q => q.question))}.
3. Do not invent resume experience or ask about protected characteristics.
${params.interviewMode === 'CODING' ? '4. This is a technical coding interview. Give a distinct runnable programming problem aligned to the target role, with clear input/output and an example. Ask for an implementation and complexity explanation; keep the question code-focused.' : ''}
4. Output JSON object ONLY with fields: question_text, category, difficulty, target_skill, reason, resume_reference.`,
              },
              {
                role: 'user',
                content: JSON.stringify({
                  candidateResume: params.candidateResume,
                  jobTitle: params.job.title,
                  jobDescription: params.job.description || '',
                  responsibilities: params.job.responsibilities || '',
                  experienceReq: params.job.experienceReq || '',
                  requiredSkills,
                  targetSkill,
                  nextDifficulty,
                  lastAnswerTranscript: lastAnswer?.transcript || '',
                  lastScore,
                  nextQuestionIndex: params.nextQuestionIndex,
                  interviewMode: params.interviewMode || 'STANDARD',
                }),
              },
            ],
            temperature: 0.3,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            const cleanJson = content.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleanJson);
            if (parsed.question_text) {
              return parsed;
            }
          }
        }
      } catch (err) {
        console.warn('AI API next question call failed, using rule-based generator:', err);
      }
    }

    // Contextual offline adaptive question generator
    let questionText = '';
    let reason = '';
    let ref = '';
    const roleContext = params.job.responsibilities || params.job.description || `the responsibilities of the ${params.job.title} role`;
    const firstResponsibility = roleContext.match(/[^.!?]+[.!?]?/)?.[0]?.trim() || roleContext;
    const resumeProject = Array.isArray(params.candidateResume?.projects) ? params.candidateResume.projects[0]?.title : '';
    const resumeExperience = Array.isArray(params.candidateResume?.experience) ? params.candidateResume.experience[0]?.role : '';
    const resumeReference = resumeProject ? `your resume project "${resumeProject}"` : resumeExperience ? `your resume experience as ${resumeExperience}` : 'the experience in your resume';
    const priorEvidence = lastAnswer?.transcript ? ` In your last answer you described: "${lastAnswer.transcript.slice(0, 180)}".` : '';

    if (params.interviewMode === 'CODING') {
      const codingRole = params.job.title.replace(/^AI Practice:\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim() || params.job.title;
      const exercises = [
        'Given a string, find the length of its longest substring without repeating characters. Example: "abcabcbb" → 3. Explain the approach and complexity, then implement it.',
        'Given a list of meeting intervals, merge every overlapping interval and return the merged list. Explain the sorting approach and complexity, then implement it.',
        'Given an integer array, return the k most frequent values. Explain how you would handle ties and analyze the complexity, then implement it.',
        'Given a string containing parentheses, brackets, and braces, determine whether every opening symbol is closed in the correct order. Explain the data structure choice and implement it.',
        'Design and implement an LRU cache with get and put operations in average O(1) time. Explain the data structures and their complexity.',
      ];
      const exercise = exercises[(params.nextQuestionIndex - 2) % exercises.length];
      return {
        question_text: `Technical coding interview for ${codingRole}: ${exercise} Use the coding workspace to run at least one test case.`,
        category: 'Coding',
        difficulty: nextDifficulty,
        target_skill: targetSkill,
        reason: `Distinct coding exercise adapted to ${nextDifficulty} difficulty after the prior answer.`,
        resume_reference: params.candidateResume?.skills?.length ? `Resume skills: ${params.candidateResume.skills.slice(0, 4).join(', ')}` : 'Role-based coding practice',
      };
    }

    if (nextDifficulty === 'EXPERT' || nextDifficulty === 'HARD') {
      questionText = `The ${params.job.title} role includes ${firstResponsibility} Based on ${resumeReference}, explain how you would use ${targetSkill} to design a production solution for this requirement. Discuss architecture, trade-offs, failure handling, and how you would measure the result.${priorEvidence}`;
      reason = `Adaptive difficulty increased to ${nextDifficulty} after strong candidate performance (Score: ${lastScore}%). Testing advanced architecture in ${targetSkill}.`;
      ref = `Adaptive Deep-Dive: ${targetSkill}`;
    } else if (nextDifficulty === 'EASY') {
      questionText = `For the ${params.job.title} role, what are the core ${targetSkill} concepts needed for ${firstResponsibility} Describe a practical example you have worked on, one common pitfall, and how you would test the result.${priorEvidence}`;
      reason = `Adaptive difficulty adjusted to EASY (Score: ${lastScore}%) to evaluate core foundational understanding of ${targetSkill}.`;
      ref = `Adaptive Foundation Check: ${targetSkill}`;
    } else {
      questionText = `Your resume points to ${resumeReference}; this job calls for ${firstResponsibility} How would you apply ${targetSkill} to that work, what design choice would you make, and what trade-off would you explain to your team?${priorEvidence}`;
      reason = `Adaptive difficulty set to MEDIUM for balanced technical evaluation of ${targetSkill}.`;
      ref = `Adaptive Technical Check: ${targetSkill}`;
    }

    const questionAngles = ['test this design', 'monitor it in production', 'handle a failure case', 'measure the outcome', 'review a deployment', 'manage data quality', 'communicate a decision', 'improve reliability', 'evaluate an alternative', 'plan for scale'];
    const previousQuestionTexts = new Set(params.previousQuestions.map((question) => question.question.trim().toLowerCase()));
    let variation = 0;
    while (previousQuestionTexts.has(questionText.trim().toLowerCase()) && variation < questionAngles.length) {
      const angle = questionAngles[variation % questionAngles.length];
      questionText = `For the ${params.job.title} role, how would you ${angle} a solution using ${targetSkill} for this requirement: ${firstResponsibility} (${variation + 1})`;
      variation += 1;
    }

    return {
      question_text: questionText,
      category: nextDifficulty === 'EXPERT' || nextDifficulty === 'HARD' ? 'Problem Solving' : 'Technical',
      difficulty: nextDifficulty,
      target_skill: targetSkill,
      reason,
      resume_reference: ref,
    };
  }

  /**
   * Real AI Evaluation of Candidate Spoken Transcript
   * Evaluates semantic correctness, technical depth, problem-solving, and communication clarity.
   * Uses configured semantic AI evaluation and labels the transparent offline fallback clearly.
   */
  async analyzeAnswer(params: {
    questionText: string;
    transcriptText: string;
    category?: string;
    difficulty?: string;
    targetSkill?: string;
    expectedAnswer?: string;
    jobContext?: { title: string; description?: string; responsibilities?: string; experienceReq?: string; requiredSkills?: string[] };
    candidateContext?: { name?: string; skills?: string[]; experience?: any[]; projects?: any[] };
    scoringMode?: 'PERFORMANCE_ONLY';
  }): Promise<EvaluationResult> {
    const transcript = (params.transcriptText || '').trim();

    // 1. Handle Empty/Missing Spoken Transcript
    if (!transcript || transcript.length === 0) {
      console.log('ℹ️ Answer transcript is empty. Evaluation marked as EMPTY.');
      return {
        status: 'EMPTY',
        overallScore: null,
        technicalScore: null,
        communicationScore: null,
        relevanceScore: null,
        problemSolvingScore: null,
        confidenceScore: null,
        strengths: [],
        weaknesses: ['No spoken response provided by candidate'],
        feedback: 'No spoken transcript was recorded for this question.',
        reasoning: 'Transcript is empty or unrecorded.',
        skillEvaluations: [],
      };
    }

    console.log(`🤖 Starting Real AI Answer Evaluation for question: "${params.questionText.slice(0, 50)}..."`);

    // 2. Evaluate using a configured semantic evaluator. Never turn a local
    // keyword heuristic into a hiring score: it cannot reliably judge meaning.
    let evaluationUnavailableReason = 'AI_API_KEY is not configured.';
    if (this.isConfigured()) {
      try {
        const performanceOnly = params.scoringMode === 'PERFORMANCE_ONLY';
        const systemPrompt = performanceOnly
          ? `You are an evidence-based interview answer assessor. Score only the candidate's submitted response to the question using the question and its expected-answer rubric. Use a consistent 0-100 rubric: answer accuracy or coverage 40%, directness and relevance to the question 20%, reasoning or a concrete example when the question calls for one 20%, and understandable organization 20%. Accept valid alternative answers. A short correct answer can score well; do not reward length or exact keyword copying. Do not use resume contents, resume-to-job match, credentials, job history, proctoring alerts, camera events, tab changes, appearance, accent, grammar perfection, gender, race, age, disability, or other protected traits to set any score. Do not infer confidence or personality from a transcript; set confidenceScore to null. Cite only evidence present in the transcript. Return ONLY a JSON object with this schema: {\"overallScore\": number (0-100), \"technicalScore\": number (0-100), \"communicationScore\": number (0-100), \"relevanceScore\": number (0-100), \"problemSolvingScore\": number (0-100), \"confidenceScore\": null, \"strengths\": string[], \"weaknesses\": string[], \"feedback\": string, \"reasoning\": string, \"skillEvaluations\": [{\"skill\": string, \"score\": number, \"evidence\": string, \"feedback\": string}]}. The overallScore must agree with the four component scores using the stated weights.`
          : `You are an evidence-based hiring assessment assistant. Assess only the candidate's answer against the interview question, expected concepts, job description, and relevant resume evidence.
Use a consistent 0-100 rubric: technical or role knowledge 40%, job relevance 20%, reasoning and evidence 20%, and communication clarity 20%. For behavioral questions, assess the situation, actions, result, and learning. Credit correct alternative approaches. Do not reward verbosity or exact keyword repetition by itself. Cite short phrases from the transcript as evidence and never invent evidence.
STRICT RULES:
1. Never infer ability from accent, fluency, grammar, gender, race, appearance, disability, age, or other protected traits.
2. Do not estimate a candidate's confidence or personality from a text transcript. Set confidenceScore to null; it is not included in the score without valid voice evidence.
3. Give specific strengths and improvement areas tied to the question. The overall score must reflect the rubric and component scores.
4. Return ONLY a JSON object with this schema:
{
  "overallScore": number (0-100),
  "technicalScore": number (0-100),
  "communicationScore": number (0-100),
  "relevanceScore": number (0-100),
  "problemSolvingScore": number (0-100),
  "confidenceScore": null,
  "strengths": string[],
  "weaknesses": string[],
  "feedback": string,
  "reasoning": string,
  "skillEvaluations": [
    { "skill": string, "score": number (0-100), "evidence": string, "feedback": string }
  ]
}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30_000);
        let response: Response;
        try {
          response = await fetch(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.apiKey}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: this.model,
              messages: [
                { role: 'system', content: systemPrompt },
                {
                  role: 'user',
                  content: JSON.stringify(performanceOnly
                    ? {
                        questionText: params.questionText,
                        candidateTranscript: transcript,
                        category: params.category || 'Interview',
                        expectedAnswerRubric: params.expectedAnswer || 'Assess how well the candidate answers the question directly, using evidence in the response.',
                      }
                    : {
                        questionText: params.questionText,
                        candidateTranscript: transcript,
                        category: params.category || 'Technical',
                        difficulty: params.difficulty || 'MEDIUM',
                        targetSkill: params.targetSkill || 'Not available',
                        expectedAnswer: params.expectedAnswer,
                        job: params.jobContext,
                        candidateProfile: params.candidateContext,
                      }),
                },
              ],
              temperature: 0.1,
              max_tokens: 1200,
            }),
          });
        } finally {
          clearTimeout(timeout);
        }

        if (!response.ok) {
          evaluationUnavailableReason = `AI evaluator returned HTTP ${response.status}.`;
          throw new Error(evaluationUnavailableReason);
        }
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) {
          evaluationUnavailableReason = 'AI evaluator returned an empty response.';
          throw new Error(evaluationUnavailableReason);
        }

        const cleanJson = content.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanJson);
        const toScore = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value)
          ? Math.min(Math.max(Math.round(value), 0), 100)
          : null;
        const technicalScore = toScore(parsed.technicalScore);
        const relevanceScore = toScore(parsed.relevanceScore);
        const problemSolvingScore = toScore(parsed.problemSolvingScore);
        const communicationScore = toScore(parsed.communicationScore);
        if ([technicalScore, relevanceScore, problemSolvingScore, communicationScore].some((value) => value === null)) {
          evaluationUnavailableReason = 'AI evaluator returned incomplete score components.';
          throw new Error(evaluationUnavailableReason);
        }

        // Keep the final score deterministic. The model cannot return a
        // contradictory overall score that disagrees with its own rubric.
        const overallScore = Math.round(
          technicalScore! * 0.4 + relevanceScore! * 0.2 + problemSolvingScore! * 0.2 + communicationScore! * 0.2
        );
        return {
          status: 'SUCCESS',
          overallScore,
          technicalScore,
          communicationScore,
          relevanceScore,
          problemSolvingScore,
          confidenceScore: null,
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter((item: unknown): item is string => typeof item === 'string').slice(0, 8) : [],
          weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.filter((item: unknown): item is string => typeof item === 'string').slice(0, 8) : [],
          feedback: typeof parsed.feedback === 'string' && parsed.feedback.trim() ? parsed.feedback.trim() : 'Candidate transcript evaluated against the interview rubric.',
          reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning.trim() : '',
          skillEvaluations: Array.isArray(parsed.skillEvaluations) ? parsed.skillEvaluations : [],
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          evaluationUnavailableReason = 'AI evaluator request timed out.';
        } else if (!(err instanceof Error) || err.message !== evaluationUnavailableReason) {
          evaluationUnavailableReason = 'AI evaluator request or response could not be processed.';
        }
        // Do not log candidate transcripts, API response bodies, or credentials.
        console.warn('AI answer evaluation unavailable:', evaluationUnavailableReason);
      }
    }

    return {
      status: 'FAILED',
      overallScore: null,
      technicalScore: null,
      communicationScore: null,
      relevanceScore: null,
      problemSolvingScore: null,
      confidenceScore: null,
      strengths: [],
      weaknesses: ['A reliable score was not generated. The recruiter can review the saved response and transcript.'],
      feedback: `Score unavailable: ${evaluationUnavailableReason} The response was saved, but no numeric score was generated.`,
      reasoning: 'A hiring score is withheld when the semantic evaluator is unavailable or returns an invalid rubric; no keyword-based substitute is used.',
      skillEvaluations: [],
    };
  }

  /**
   * AI Hiring Assistant
   */
  async recruiterAssistant(params: {
    message: string;
    jobContext?: any;
    candidateContext?: any;
    candidateResume?: any;
    chatHistory?: any[];
  }) {
    const msg = params.message.toLowerCase();
    const candidateName = params.candidateContext?.name || params.candidateResume?.name || 'Selected Candidate';
    const jobTitle = params.jobContext?.title || 'Target Job Position';

    if (msg.includes('why') || msg.includes('summary') || msg.includes('match')) {
      const skills = Array.isArray(params.candidateResume?.skills) ? params.candidateResume.skills.join(', ') : 'React, Node.js';
      return {
        reply: `### AI Hiring Assistant Evaluation for ${candidateName}
**Target Job**: ${jobTitle}
**Resume Evidence**:
- **Matched Technical Skills**: ${skills}
- **Experience**: Evaluated from database resume records.
- **Recommendation**: Candidate match based on parsed skills and background evidence.`,
        suggestedActions: ['Generate Scorecard', 'Review Interview Report', 'Schedule Next Round'],
      };
    }

    return {
      reply: `Hello! I am your **AI Hiring Assistant**. I provide candidate match analysis, candidate resume verification, personalized interview question reviews, and interview scorecard summaries using database records. How can I assist your recruitment process for **${jobTitle}**?`,
      suggestedActions: ['Analyze Candidate Match', 'Review Candidate Resume', 'Summarize Interview Scores'],
    };
  }
}

export const aiService = new AIService();
