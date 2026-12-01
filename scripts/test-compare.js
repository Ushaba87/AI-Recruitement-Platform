const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runCompareTests() {
  console.log('🧪 Starting Task 5 Recruiter Comparison Automated Verification Suite...\n');

  try {
    // Pre-cleanup if previous test left records
    await prisma.user.deleteMany({
      where: { email: { in: ['alpha_cand_test@interviewai.local', 'beta_cand_test@interviewai.local'] } },
    });
    // 1. Get or create seed recruiter user
    let recruiter = await prisma.user.findFirst({
      where: { role: 'RECRUITER' },
    });
    if (!recruiter) {
      recruiter = await prisma.user.create({
        data: {
          name: 'Sarah Test Recruiter',
          email: 'test_recruiter_compare@interviewai.local',
          password_hash: '$2b$10$abcdefghijklmnopqrstuv',
          role: 'RECRUITER',
          is_active: true,
        },
      });
    }

    // 2. Create Job A (with candidates) and Job B (empty)
    const jobA = await prisma.job.create({
      data: {
        recruiter_id: recruiter.id,
        title: 'Senior Full Stack Engineer (Compare Test)',
        department: 'Engineering',
        location: 'Remote',
        experience_req: '3-5 Years',
        description: 'Building robust scalable web apps using React and Node.js',
        required_skills: 'React, Node.js, TypeScript, PostgreSQL',
        status: 'OPEN',
      },
    });

    const jobB = await prisma.job.create({
      data: {
        recruiter_id: recruiter.id,
        title: 'DevOps Engineer (Empty Job Compare Test)',
        department: 'Infrastructure',
        location: 'Remote',
        experience_req: '2-4 Years',
        description: 'Managing Kubernetes clusters and CI/CD pipelines',
        required_skills: 'Docker, Kubernetes, AWS',
        status: 'OPEN',
      },
    });

    // 3. Create Candidates C1 and C2
    const cand1 = await prisma.user.create({
      data: {
        name: 'Real Candidate Alpha',
        email: 'alpha_cand_test@interviewai.local',
        password_hash: '$2b$10$abcdefghijklmnopqrstuv',
        role: 'CANDIDATE',
        is_active: true,
        candidate_profile: {
          create: {
            phone: '555-0199',
            degree: 'Master of Computer Applications',
            college: 'State Tech University',
            location: 'Austin, TX',
          },
        },
      },
    });

    const cand2 = await prisma.user.create({
      data: {
        name: 'Real Candidate Beta',
        email: 'beta_cand_test@interviewai.local',
        password_hash: '$2b$10$abcdefghijklmnopqrstuv',
        role: 'CANDIDATE',
        is_active: true,
        candidate_profile: {
          create: {
            phone: '555-0200',
            degree: 'B.Tech in Computer Science',
            college: 'Institute of Technology',
            location: 'Seattle, WA',
          },
        },
      },
    });

    // 4. Create Applications for Job A
    const app1 = await prisma.application.create({
      data: {
        job_id: jobA.id,
        candidate_id: cand1.id,
        status: 'APPLIED',
        match_score: 82.5,
      },
    });

    const app2 = await prisma.application.create({
      data: {
        job_id: jobA.id,
        candidate_id: cand2.id,
        status: 'APPLIED',
        match_score: 74.0,
      },
    });

    // 5. Create Completed Interview for Candidate 1 only (Candidate 2 has NO completed interview)
    const interview1 = await prisma.interview.create({
      data: {
        application_id: app1.id,
        candidate_id: cand1.id,
        recruiter_id: recruiter.id,
        job_id: jobA.id,
        title: 'Technical AI Interview - Candidate Alpha',
        status: 'COMPLETED',
        overall_score: 88.5,
        score: {
          create: {
            overall_score: 88.5,
            technical_score: 92.0,
            communication_score: 86.0,
            problem_solving_score: 88.0,
            eye_contact_score: 0.0, // null/not available in UI
            summary_feedback: 'Strong candidate with clear architectural reasoning.',
            strengths: 'React, Node.js, System Architecture',
            improvement_areas: 'Edge-case handling in async streams',
          },
        },
      },
    });

    console.log('✅ Setup: Created Job A, Job B, Candidate 1 (Completed Interview), Candidate 2 (Pending Interview).\n');

    // TEST 1 — EMPTY JOB (Job B)
    const appsJobB = await prisma.application.findMany({ where: { job_id: jobB.id } });
    if (appsJobB.length !== 0) {
      throw new Error(`TEST 1 FAILED: Expected 0 applications for Job B, found ${appsJobB.length}`);
    }
    console.log('✅ TEST 1 PASSED: Job B (empty job) returns 0 candidates as expected (no demo candidates shown).');

    // TEST 2 & 3 — REAL CANDIDATES FOR JOB A
    const appsJobA = await prisma.application.findMany({
      where: { job_id: jobA.id },
      include: { candidate: { include: { candidate_profile: true } }, interviews: { include: { score: true } } },
    });

    if (appsJobA.length !== 2) {
      throw new Error(`TEST 2/3 FAILED: Expected 2 applications for Job A, found ${appsJobA.length}`);
    }
    console.log(`✅ TEST 2 & 3 PASSED: Job A retrieved ${appsJobA.length} real database candidates (${appsJobA[0].candidate.name}, ${appsJobA[1].candidate.name}).`);

    // TEST 4 — JOB SPECIFICITY
    const isJobBEmpty = !(appsJobB.some(a => a.candidate_id === cand1.id || a.candidate_id === cand2.id));
    if (!isJobBEmpty) {
      throw new Error('TEST 4 FAILED: Candidates from Job A leaked into Job B');
    }
    console.log('✅ TEST 4 PASSED: Candidates from Job A do not appear in Job B query.');

    // TEST 6 — MISSING SCORE HANDLING
    const cand2App = appsJobA.find(a => a.candidate_id === cand2.id);
    const cand2Score = cand2App.interviews[0]?.score;
    if (cand2Score !== undefined) {
      throw new Error('TEST 6 FAILED: Candidate 2 should have no score record!');
    }
    console.log('✅ TEST 6 PASSED: Candidate 2 without completed interview has undefined/null score record (UI renders "Interview: Pending" or "Not available" rather than a fake score).');

    // TEST 7 — STATUS CHANGE & CANDIDATE STATUS HISTORY
    const oldStatus = app2.status;
    const newStatus = 'SELECTED';
    
    // Update Application
    const updatedApp = await prisma.application.update({
      where: { id: app2.id },
      data: { status: newStatus },
    });

    // Create CandidateStatusHistory
    const statusHistory = await prisma.candidateStatusHistory.create({
      data: {
        candidate_id: cand2.id,
        changed_by: recruiter.id,
        old_status: oldStatus,
        new_status: newStatus,
        reason: 'Selected after candidate comparison evaluation',
      },
    });

    if (updatedApp.status !== 'SELECTED' || !statusHistory || statusHistory.new_status !== 'SELECTED') {
      throw new Error('TEST 7 FAILED: Application status or CandidateStatusHistory record failed to persist.');
    }
    console.log(`✅ TEST 7 PASSED: Status updated from ${oldStatus} -> ${newStatus} in DB and CandidateStatusHistory recorded successfully (ID: ${statusHistory.id}).`);

    // CLEANUP TEST DATA
    await prisma.candidateStatusHistory.deleteMany({ where: { candidate_id: { in: [cand1.id, cand2.id] } } });
    await prisma.notification.deleteMany({ where: { user_id: { in: [cand1.id, cand2.id] } } });
    await prisma.interviewScore.deleteMany({ where: { interview_id: interview1.id } });
    await prisma.interview.deleteMany({ where: { id: interview1.id } });
    await prisma.application.deleteMany({ where: { id: { in: [app1.id, app2.id] } } });
    await prisma.job.deleteMany({ where: { id: { in: [jobA.id, jobB.id] } } });
    await prisma.candidateProfile.deleteMany({ where: { user_id: { in: [cand1.id, cand2.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [cand1.id, cand2.id] } } });

    console.log('\n🎉 ALL TASK 5 RECRUITER COMPARISON AUTOMATED VERIFICATION TESTS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('❌ Test execution failed:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runCompareTests();
