import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Create Organization
  const org = await prisma.organization.upsert({
    where: { id: 'org-interviewai-001' },
    update: {},
    create: {
      id: 'org-interviewai-001',
      name: 'InterviewAI Global',
      domain: 'interviewai.local',
    },
  });
  console.log('✅ Created Organization:', org.name);

  // Password hashes
  const adminPasswordHash = await bcrypt.hash('Admin@123456', 10);
  const recruiterPasswordHash = await bcrypt.hash('Recruiter@123456', 10);
  const candidatePasswordHash = await bcrypt.hash('Candidate@123456', 10);

  // 2. Create Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'admin@interviewai.local' },
    update: {},
    create: {
      id: 'usr-admin-001',
      name: 'Platform Administrator',
      email: 'admin@interviewai.local',
      password_hash: adminPasswordHash,
      role: 'ADMIN',
      organization_id: org.id,
      is_active: true,
    },
  });
  console.log('✅ Created Admin user:', admin.email);

  // 3. Create Recruiter User
  const recruiter = await prisma.user.upsert({
    where: { email: 'recruiter@interviewai.local' },
    update: { name: 'Lead Recruiter' },
    create: {
      id: 'usr-recruiter-001',
      name: 'Lead Recruiter',
      email: 'recruiter@interviewai.local',
      password_hash: recruiterPasswordHash,
      role: 'RECRUITER',
      organization_id: org.id,
      is_active: true,
    },
  });

  await prisma.recruiterProfile.upsert({
    where: { user_id: recruiter.id },
    update: {},
    create: {
      user_id: recruiter.id,
      department: 'Engineering Talent Acquisition',
      title: 'Lead Technical Recruiter',
      phone: '+1 (555) 234-5678',
    },
  });
  console.log('✅ Created Recruiter user:', recruiter.email);

  // 4. Create Candidate User
  const candidate = await prisma.user.upsert({
    where: { email: 'candidate@interviewai.local' },
    update: { name: 'Candidate User' },
    create: {
      id: 'usr-candidate-001',
      name: 'Candidate User',
      email: 'candidate@interviewai.local',
      password_hash: candidatePasswordHash,
      role: 'CANDIDATE',
      organization_id: org.id,
      is_active: true,
    },
  });

  await prisma.candidateProfile.upsert({
    where: { user_id: candidate.id },
    update: {},
    create: {
      user_id: candidate.id,
      phone: '+1 (555) 987-6543',
      location: 'San Francisco, CA',
      education: 'Master of Computer Applications (MCA)',
      degree: 'MCA',
      college: 'State University of Technology',
      graduation_year: 2025,
      bio: 'Full-stack software developer passionate about building scalable web applications and AI-driven systems.',
      linkedin: 'https://linkedin.com/in/candidate-dev',
      github: 'https://github.com/candidate-dev',
      portfolio: 'https://candidate.dev',
    },
  });
  console.log('✅ Created Candidate user:', candidate.email);

  // 5. Create Sample Jobs
  const job1 = await prisma.job.upsert({
    where: { id: 'job-fullstack-001' },
    update: {},
    create: {
      id: 'job-fullstack-001',
      organization_id: org.id,
      recruiter_id: recruiter.id,
      title: 'Senior Full Stack Software Engineer',
      department: 'Core Product Engineering',
      location: 'Remote / San Francisco',
      employment_type: 'FULL_TIME',
      experience_req: '2-4 Years',
      salary_range: '$120,000 - $150,000 USD',
      description: 'We are seeking a Full Stack Software Engineer to build scalable APIs, modern frontends, and AI integrations.',
      responsibilities: 'Build React UI components, maintain Node.js REST APIs, optimize PostgreSQL queries, write automated tests.',
      required_skills: 'React, Node.js, PostgreSQL, TypeScript, System Design',
      preferred_skills: 'Docker, AWS, Redis, GraphQL',
      status: 'OPEN',
    },
  });

  const job2 = await prisma.job.upsert({
    where: { id: 'job-aispecialist-002' },
    update: {},
    create: {
      id: 'job-aispecialist-002',
      organization_id: org.id,
      recruiter_id: recruiter.id,
      title: 'AI & Data Science Specialist',
      department: 'AI Innovations',
      location: 'Hybrid / New York',
      employment_type: 'FULL_TIME',
      experience_req: '3+ Years',
      salary_range: '$140,000 - $170,000 USD',
      description: 'Design and deploy deep learning models, LLM wrappers, and intelligent automation pipelines.',
      responsibilities: 'Train transformer models, evaluate LLM prompts, implement vector databases, build data pipelines.',
      required_skills: 'Python, PyTorch, Machine Learning, SQL, NLP',
      preferred_skills: 'LangChain, Vector DBs, FastAPI, Docker',
      status: 'OPEN',
    },
  });
  console.log('✅ Created Sample Jobs:', job1.title, '&', job2.title);

  // 6. Create Resume for Candidate
  const resume = await prisma.resume.upsert({
    where: { id: 'res-candidate-001' },
    update: {
      extracted_text: `Candidate User - Full Stack Developer
Email: candidate@interviewai.local | Phone: +1 (555) 987-6543
Education: Master of Computer Applications (MCA), State University of Technology (2025)
Skills: React, Node.js, JavaScript, TypeScript, SQL, PostgreSQL, Express, Git, Tailwind CSS, Python.
Experience: Software Developer Intern at Tech Solutions (8 months).
Projects: Built an AI-powered code evaluator and full-stack real-time analytics dashboard using React & Node.js.`,
      structured_json: JSON.stringify({
        name: 'Candidate User',
        email: 'candidate@interviewai.local',
        skills: ['React', 'Node.js', 'JavaScript', 'TypeScript', 'SQL', 'PostgreSQL', 'Express', 'Git', 'Python'],
        degree: 'MCA',
      }),
    },
    create: {
      id: 'res-candidate-001',
      candidate_id: candidate.id,
      file_path: '/uploads/resumes/candidate_resume.pdf',
      extracted_text: `Candidate User - Full Stack Developer
Email: candidate@interviewai.local | Phone: +1 (555) 987-6543
Education: Master of Computer Applications (MCA), State University of Technology (2025)
Skills: React, Node.js, JavaScript, TypeScript, SQL, PostgreSQL, Express, Git, Tailwind CSS, Python.
Experience: Software Developer Intern at Tech Solutions (8 months).
Projects: Built an AI-powered code evaluator and full-stack real-time analytics dashboard using React & Node.js.`,
      structured_json: JSON.stringify({
        name: 'Candidate User',
        email: 'candidate@interviewai.local',
        skills: ['React', 'Node.js', 'JavaScript', 'TypeScript', 'SQL', 'PostgreSQL', 'Express', 'Git', 'Python'],
        degree: 'MCA',
      }),
    },
  });

  // 7. Create Job Application
  const application = await prisma.application.upsert({
    where: { job_id_candidate_id: { job_id: job1.id, candidate_id: candidate.id } },
    update: {},
    create: {
      id: 'app-alex-job1-001',
      job_id: job1.id,
      candidate_id: candidate.id,
      status: 'INTERVIEW',
      match_score: 85.0,
      notes: 'Strong resume match with React and Node.js core stack. Recommended for live AI technical assessment.',
    },
  });

  // 8. Create Question Bank items
  const questionBankItems = [
      {
        question: 'Explain the React virtual DOM and how reconciliation works when state updates occur.',
        category: 'Technical',
        difficulty: 'MEDIUM',
        skill: 'React',
        expected_answer: 'Virtual DOM is a lightweight JS object copy. Reconciliation diffs fiber trees and batches real DOM updates.',
        evaluation_criteria: 'Mentions Fiber architecture, diffing algorithm, key props, and batched updates.',
      },
      {
        question: 'How do index scans and full table scans differ in PostgreSQL, and how do B-tree indexes optimize query performance?',
        category: 'Technical',
        difficulty: 'HARD',
        skill: 'PostgreSQL',
        expected_answer: 'B-tree indexes provide logarithmic time lookups avoiding O(N) sequential table scans.',
        evaluation_criteria: 'Explains tree traversal, execution plan EXPLAIN output, and write overhead trade-offs.',
      },
      {
        question: 'Describe a situation where a production outage occurred in a previous project. How did you diagnose and resolve it?',
        category: 'Behavioral',
        difficulty: 'MEDIUM',
        skill: 'Problem Solving',
        expected_answer: 'STAR method response: situation context, diagnostic log inspection, root cause fix, and post-mortem.',
        evaluation_criteria: 'Clarity, calm problem resolution, logging tools, and preventive measures.',
      },
  ];
  for (const question of questionBankItems) {
    const existingQuestion = await prisma.questionBank.findFirst({
      where: { question: question.question, category: question.category, difficulty: question.difficulty, skill: question.skill },
    });
    if (!existingQuestion) await prisma.questionBank.create({ data: question });
  }

  // 9. Create Completed Interview & Scores
  const existingInterview = await prisma.interview.findUnique({
    where: { id: 'int-alex-001' },
  });

  if (!existingInterview) {
    const interview = await prisma.interview.create({
      data: {
        id: 'int-alex-001',
        application_id: application.id,
        candidate_id: candidate.id,
        recruiter_id: recruiter.id,
        job_id: job1.id,
        title: 'Technical AI Interview - Senior Full Stack Engineer',
        type: 'REAL',
        status: 'COMPLETED',
        current_difficulty: 'HARD',
        overall_score: 86.5,
        started_at: new Date(Date.now() - 3600000),
        completed_at: new Date(Date.now() - 1800000),
        questions: {
          create: [
            {
              order_index: 1,
              question_text: 'How do you handle state management across deeply nested components in React?',
              category: 'Technical',
              difficulty: 'MEDIUM',
              expected_answer: 'Context API, Redux Toolkit, or Zustand to avoid prop drilling.',
              evaluation_criteria: 'State lifting vs global state hooks.',
              answers: {
                create: [
                  {
                    candidate_id: candidate.id,
                    answer_text: 'I prefer using Zustand or React Context API depending on application scale. For global user authentication and theme state, Context API works cleanly. For complex async data flows, Zustand provides lightweight selectors without unnecessary re-renders.',
                    score_technical: 88,
                    score_communication: 90,
                    score_problem_solving: 85,
                    score_confidence: 88,
                    relevance_score: 92,
                    overall_score: 88.5,
                    feedback: 'Excellent explanation of state isolation and render optimization.',
                    response_time_seconds: 45,
                  },
                ],
              },
            },
            {
              order_index: 2,
              question_text: 'How would you optimize a slow PostgreSQL query returning 500,000 rows across joined tables?',
              category: 'Technical',
              difficulty: 'HARD',
              expected_answer: 'EXPLAIN ANALYZE, indexing foreign keys, pagination, filtering unnecessary columns.',
              evaluation_criteria: 'Database query execution plan understanding.',
              answers: {
                create: [
                  {
                    candidate_id: candidate.id,
                    answer_text: 'I would start by executing EXPLAIN ANALYZE to identify sequential scans. Then add composite B-tree indexes on join foreign keys and WHERE clause fields. Additionally, implement cursor pagination (keyset pagination) rather than OFFSET to limit query payload size.',
                    score_technical: 92,
                    score_communication: 88,
                    score_problem_solving: 90,
                    score_confidence: 86,
                    relevance_score: 95,
                    overall_score: 91.2,
                    feedback: 'Outstanding technical depth covering query planning and cursor pagination.',
                    response_time_seconds: 60,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    // Score summary
    await prisma.interviewScore.create({
      data: {
        interview_id: interview.id,
        overall_score: 89.8,
        technical_score: 90.0,
        communication_score: 89.0,
        problem_solving_score: 87.5,
        confidence_score: 87.0,
        eye_contact_score: 92.0,
        summary_feedback: 'Candidate demonstrated strong technical depth in React state architecture and PostgreSQL indexing optimization. Communication was clear and confidence was consistent.',
        strengths: 'React state hooks, Database query optimization, Clear structured communication',
        improvement_areas: 'Elaborate further on cloud infrastructure deployment pipelines',
      },
    });
  }

  console.log('✅ Created Demo Interview & Scoring Records');
  console.log('🎉 Database Seeding Complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
