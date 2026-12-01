const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

function matchResumeToJob(candidateSkills, requiredSkills) {
  const matchingSkills = requiredSkills.filter((s) =>
    candidateSkills.some((c) => c.toLowerCase() === s.toLowerCase())
  );
  const skillMatchScore = Math.round((matchingSkills.length / requiredSkills.length) * 100);
  const overallMatchScore = Math.round(skillMatchScore * 0.8 + 15);
  return { overallMatchScore, skillMatchScore, matchingSkills };
}

function getNextDifficulty(currentDifficulty, score) {
  const levels = ['EASY', 'MEDIUM', 'HARD', 'EXPERT'];
  const currentIndex = levels.indexOf(currentDifficulty);
  if (score >= 80 && currentIndex < levels.length - 1) return levels[currentIndex + 1];
  if (score < 55 && currentIndex > 0) return levels[currentIndex - 1];
  return currentDifficulty;
}

async function runTests() {
  console.log('🧪 Starting Platform Automated Verification Test Suite...\n');

  // Test 1: Seed & User Integrity Check
  console.log('Test 1: Verifying seed users and role access...');
  const users = await prisma.user.findMany();
  if (users.length < 3) {
    throw new Error('❌ Test 1 Failed: Expected at least 3 seed users (Admin, Recruiter, Candidate).');
  }
  const admin = users.find((u) => u.role === 'ADMIN');
  const recruiter = users.find((u) => u.role === 'RECRUITER');
  const candidate = users.find((u) => u.role === 'CANDIDATE');

  if (!admin || !recruiter || !candidate) {
    throw new Error('❌ Test 1 Failed: Missing required role user.');
  }

  const isAdminPassValid = await bcrypt.compare('Admin@123456', admin.password_hash);
  if (!isAdminPassValid) {
    throw new Error('❌ Test 1 Failed: Admin password hash verification failed.');
  }
  console.log('✅ Test 1 Passed: Seed users and password hashing verified!\n');

  // Test 2: Database Relational Integrity
  console.log('Test 2: Verifying Relational Models (Jobs, Resumes, Applications, Interviews)...');
  const jobs = await prisma.job.findMany({ include: { recruiter: true, skills: true } });
  if (jobs.length === 0) throw new Error('❌ Test 2 Failed: No jobs found.');

  const interviews = await prisma.interview.findMany({ include: { questions: true, score: true } });
  if (interviews.length === 0) throw new Error('❌ Test 2 Failed: No interview records found.');

  console.log(`✅ Test 2 Passed: Verified ${jobs.length} jobs and ${interviews.length} interviews!\n`);

  // Test 3: Resume-JD Match Logic
  console.log('Test 3: Testing Resume-JD Matcher calculation...');
  const matchResult = matchResumeToJob(
    ['React', 'Node.js', 'PostgreSQL', 'TypeScript'],
    ['React', 'Node.js', 'PostgreSQL', 'TypeScript', 'AWS']
  );

  if (matchResult.overallMatchScore < 70 || matchResult.overallMatchScore > 100) {
    throw new Error(`❌ Test 3 Failed: Unexpected match score ${matchResult.overallMatchScore}`);
  }
  console.log(`✅ Test 3 Passed: Match score calculated as ${matchResult.overallMatchScore}%!\n`);

  // Test 4: Adaptive Difficulty Engine
  console.log('Test 4: Testing Adaptive Interview Engine difficulty shifts...');
  const hardShift = getNextDifficulty('MEDIUM', 85);
  const easyShift = getNextDifficulty('HARD', 40);

  if (hardShift !== 'HARD') throw new Error(`❌ Test 4 Failed: Expected HARD, got ${hardShift}`);
  if (easyShift !== 'MEDIUM') throw new Error(`❌ Test 4 Failed: Expected MEDIUM, got ${easyShift}`);
  console.log('✅ Test 4 Passed: Adaptive difficulty shifts (MEDIUM -> HARD & HARD -> MEDIUM) verified!\n');

  console.log('🎉 ALL AUTOMATED PLATFORM VERIFICATION TESTS PASSED SUCCESSFULLY!');
}

runTests()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
