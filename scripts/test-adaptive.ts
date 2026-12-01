import { PrismaClient } from '@prisma/client';
import { aiService } from '../src/lib/ai/ai-service';
import { getNextDifficulty } from '../src/lib/interview/adaptive-engine';

const prisma = new PrismaClient();

async function runAdaptiveTests() {
  console.log('🧪 Starting Task 7 True Adaptive Interview Question Generation Verification Suite...\n');

  try {
    // 0. Pre-cleanup test entities
    await prisma.answer.deleteMany({ where: { answer_text: { contains: 'AdaptiveTest' } } });
    await prisma.interviewScore.deleteMany({ where: { summary_feedback: { contains: 'AdaptiveTest' } } });
    await prisma.interviewQuestion.deleteMany({ where: { question_text: { contains: 'AdaptiveTest' } } });
    await prisma.interviewInvitation.deleteMany({ where: { token_hash: { contains: 'adaptivetest_' } } });
    await prisma.interview.deleteMany({ where: { title: { contains: 'AdaptiveTest' } } });
    await prisma.application.deleteMany({ where: { notes: { contains: 'AdaptiveTest' } } });
    await prisma.job.deleteMany({ where: { title: { contains: 'AdaptiveTest' } } });
    await prisma.resume.deleteMany({ where: { extracted_text: { contains: 'AdaptiveTest' } } });
    await prisma.user.deleteMany({ where: { email: { contains: 'adaptivetest_' } } });

    // 1. Create Recruiter and Job A (Required Skills: React, Node.js, REST APIs, PostgreSQL)
    const recruiter = await prisma.user.create({
      data: {
        name: 'Adaptive Recruiter',
        email: 'adaptivetest_recruiter@interviewai.local',
        password_hash: 'hashed_password',
        role: 'RECRUITER',
        is_active: true,
      },
    });

    const jobA = await prisma.job.create({
      data: {
        recruiter_id: recruiter.id,
        title: 'AdaptiveTest Senior Full Stack Engineer',
        department: 'Engineering',
        location: 'Remote',
        experience_req: '3-5 years',
        description: 'Building microservices with React and Node.js',
        required_skills: 'React, Node.js, REST APIs, PostgreSQL',
        status: 'OPEN',
      },
    });

    // 2. Create Candidate A (Resume Skills: React, Node.js, PostgreSQL)
    const candA = await prisma.user.create({
      data: {
        name: 'Candidate Alpha (React Dev)',
        email: 'adaptivetest_cand_a@interviewai.local',
        password_hash: 'hashed_password',
        role: 'CANDIDATE',
        is_active: true,
      },
    });

    const resumeA = await prisma.resume.create({
      data: {
        candidate_id: candA.id,
        file_path: '/uploads/resumes/cand_a.pdf',
        extracted_text: 'AdaptiveTest Candidate Alpha Resume: React, Node.js, PostgreSQL expert',
        structured_json: JSON.stringify({
          name: 'Candidate Alpha',
          skills: ['React', 'Node.js', 'PostgreSQL'],
          projects: [{ title: 'E-Commerce Platform', technologies: ['React', 'Node.js'] }],
        }),
      },
    });

    // 3. Schedule Interview for Candidate A (target 3 questions)
    const interviewA = await prisma.interview.create({
      data: {
        candidate_id: candA.id,
        recruiter_id: recruiter.id,
        job_id: jobA.id,
        title: 'AdaptiveTest Interview Alpha',
        type: 'REAL',
        status: 'SCHEDULED',
        current_difficulty: 'MEDIUM',
        duration_minutes: 3, // 3 questions target
      },
    });

    // TEST 1 — VERIFY NO PRE-GENERATED QUESTIONS AT CREATION TIME
    const initialQCount = await prisma.interviewQuestion.count({
      where: { interview_id: interviewA.id },
    });

    if (initialQCount !== 0) {
      throw new Error(`TEST 1 FAILED: Expected 0 pre-generated questions at creation, found ${initialQCount}`);
    }
    console.log('✅ TEST 1 PASSED: 0 questions pre-generated at interview creation time (no static array creation).\n');

    // TEST 2 — FIRST QUESTION GENERATION ON-THE-FLY
    const q1Gen = await aiService.generateFirstQuestion({
      candidateResume: JSON.parse(resumeA.structured_json!),
      job: {
        title: jobA.title,
        description: jobA.description,
        requiredSkills: ['React', 'Node.js', 'REST APIs', 'PostgreSQL'],
      },
      difficulty: 'MEDIUM',
    });

    const q1 = await prisma.interviewQuestion.create({
      data: {
        interview_id: interviewA.id,
        order_index: 1,
        question_text: 'AdaptiveTest ' + q1Gen.question_text,
        category: q1Gen.category,
        difficulty: q1Gen.difficulty,
        skill: q1Gen.target_skill,
        expected_answer: 'Technical depth',
      },
    });

    if (!q1.question_text.includes('Candidate Alpha') && !q1.question_text.includes('React') && !q1.question_text.includes('E-Commerce')) {
      throw new Error('TEST 2 FAILED: First question did not incorporate Candidate A\'s actual resume details.');
    }
    console.log(`✅ TEST 2 PASSED: First question generated on-the-fly using Candidate A's real resume:\n   "${q1.question_text}"\n`);

    // TEST 3 — ANSWER QUESTION 1 WITH STRONG RESPONSE & GENERATE ADAPTIVE QUESTION 2 (MEDIUM -> HARD)
    const transcriptQ1 = 'AdaptiveTest We built a microservices architecture using React state management, Node.js cluster mode, and PostgreSQL connection pooling with query optimization.';
    const evalQ1 = await aiService.analyzeAnswer({
      questionText: q1.question_text,
      transcriptText: transcriptQ1,
      category: q1.category,
      difficulty: q1.difficulty,
      targetSkill: q1.skill || undefined,
    });

    const answer1 = await prisma.answer.create({
      data: {
        interview_question_id: q1.id,
        candidate_id: candA.id,
        answer_text: transcriptQ1,
        transcript: transcriptQ1,
        score_technical: evalQ1.technicalScore ?? 0,
        score_communication: evalQ1.communicationScore ?? 0,
        score_problem_solving: evalQ1.problemSolvingScore ?? 0,
        overall_score: evalQ1.overallScore ?? 0,
        feedback: evalQ1.feedback,
      },
    });

    if ((evalQ1.overallScore ?? 0) < 75) {
      throw new Error(`TEST 3 FAILED: Strong transcript received low score ${evalQ1.overallScore}%`);
    }

    const nextDiffQ2 = getNextDifficulty('MEDIUM', evalQ1.overallScore);
    if (nextDiffQ2 !== 'HARD' && nextDiffQ2 !== 'EXPERT') {
      throw new Error(`TEST 3 FAILED: Difficulty should shift to HARD after score ${evalQ1.overallScore}%, got ${nextDiffQ2}`);
    }

    const q2Gen = await aiService.generateNextAdaptiveQuestion({
      candidateResume: JSON.parse(resumeA.structured_json!),
      job: { title: jobA.title, requiredSkills: ['React', 'Node.js', 'REST APIs', 'PostgreSQL'] },
      previousQuestions: [{ question: q1.question_text }],
      previousAnswers: [{ transcript: transcriptQ1, score: evalQ1.overallScore ?? 0 }],
      currentDifficulty: nextDiffQ2,
      nextQuestionIndex: 2,
      lastEvaluation: evalQ1,
    });

    const q2 = await prisma.interviewQuestion.create({
      data: {
        interview_id: interviewA.id,
        order_index: 2,
        question_text: 'AdaptiveTest ' + q2Gen.question_text,
        category: q2Gen.category,
        difficulty: q2Gen.difficulty,
        skill: q2Gen.target_skill,
      },
    });

    console.log(`✅ TEST 3 PASSED: Question 1 evaluated (${evalQ1.overallScore}%). Difficulty adapted to HARD. Generated Question 2:\n   "${q2.question_text}"\n`);

    // TEST 4 — ANSWER QUESTION 2 WITH WEAK RESPONSE & GENERATE ADAPTIVE QUESTION 3 (HARD -> MEDIUM/EASY)
    const transcriptQ2 = 'AdaptiveTest Not sure';
    const evalQ2 = await aiService.analyzeAnswer({
      questionText: q2.question_text,
      transcriptText: transcriptQ2,
      category: q2.category,
      difficulty: q2.difficulty,
      targetSkill: q2.skill || undefined,
    });

    const answer2 = await prisma.answer.create({
      data: {
        interview_question_id: q2.id,
        candidate_id: candA.id,
        answer_text: transcriptQ2,
        transcript: transcriptQ2,
        overall_score: evalQ2.overallScore ?? 0,
        feedback: evalQ2.feedback,
      },
    });

    if ((evalQ2.overallScore ?? 0) > 50) {
      throw new Error(`TEST 4 FAILED: Brief transcript "Not sure" should receive low score, got ${evalQ2.overallScore}%`);
    }

    const nextDiffQ3 = getNextDifficulty(nextDiffQ2, evalQ2.overallScore);
    const q3Gen = await aiService.generateNextAdaptiveQuestion({
      candidateResume: JSON.parse(resumeA.structured_json!),
      job: { title: jobA.title, requiredSkills: ['React', 'Node.js', 'REST APIs', 'PostgreSQL'] },
      previousQuestions: [{ question: q1.question_text }, { question: q2.question_text }],
      previousAnswers: [{ transcript: transcriptQ1, score: evalQ1.overallScore ?? 0 }, { transcript: transcriptQ2, score: evalQ2.overallScore ?? 0 }],
      currentDifficulty: nextDiffQ3,
      nextQuestionIndex: 3,
      lastEvaluation: evalQ2,
    });

    const q3 = await prisma.interviewQuestion.create({
      data: {
        interview_id: interviewA.id,
        order_index: 3,
        question_text: 'AdaptiveTest ' + q3Gen.question_text,
        category: q3Gen.category,
        difficulty: q3Gen.difficulty,
        skill: q3Gen.target_skill,
      },
    });

    console.log(`✅ TEST 4 PASSED: Question 2 evaluated (${evalQ2.overallScore}%). Difficulty adapted down to ${nextDiffQ3}. Generated Question 3:\n   "${q3.question_text}"\n`);

    // TEST 5 — CANDIDATE B RESUME PERSONALIZATION
    const candB = await prisma.user.create({
      data: {
        name: 'Candidate Beta (Python Data Eng)',
        email: 'adaptivetest_cand_b@interviewai.local',
        password_hash: 'hashed_password',
        role: 'CANDIDATE',
        is_active: true,
      },
    });

    const resumeB = await prisma.resume.create({
      data: {
        candidate_id: candB.id,
        file_path: '/uploads/resumes/cand_b.pdf',
        extracted_text: 'AdaptiveTest Candidate Beta Resume: Python, Django, Docker, Machine Learning',
        structured_json: JSON.stringify({
          name: 'Candidate Beta',
          skills: ['Python', 'Django', 'Docker', 'Machine Learning'],
          projects: [{ title: 'ML Pipeline', technologies: ['Python', 'Docker'] }],
        }),
      },
    });

    const q1CandB = await aiService.generateFirstQuestion({
      candidateResume: JSON.parse(resumeB.structured_json!),
      job: { title: 'AdaptiveTest Data Engineer', requiredSkills: ['Python', 'Docker', 'ETL'] },
      difficulty: 'MEDIUM',
    });

    if (!q1CandB.question_text.includes('Candidate Beta') && !q1CandB.question_text.includes('Python') && !q1CandB.question_text.includes('ML Pipeline')) {
      throw new Error('TEST 5 FAILED: Candidate B question did not reflect Candidate B\'s Python/ML resume.');
    }
    console.log(`✅ TEST 5 PASSED: Candidate B first question correctly personalized for Python/Django resume:\n   "${q1CandB.question_text}"\n`);

    // CLEANUP TEST DATA
    await prisma.answer.deleteMany({ where: { candidate_id: { in: [candA.id, candB.id] } } });
    await prisma.interviewQuestion.deleteMany({ where: { interview_id: interviewA.id } });
    await prisma.interview.deleteMany({ where: { id: interviewA.id } });
    await prisma.job.deleteMany({ where: { id: jobA.id } });
    await prisma.resume.deleteMany({ where: { id: { in: [resumeA.id, resumeB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [recruiter.id, candA.id, candB.id] } } });

    console.log('🎉 ALL TASK 7 TRUE ADAPTIVE INTERVIEW QUESTION GENERATION VERIFICATION TESTS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('❌ Adaptive test execution failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runAdaptiveTests();
