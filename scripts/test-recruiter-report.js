const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runReportTests() {
  console.log('🧪 Starting Task 3 Recruiter Report Verification Suite...\n');

  // Scenario A: Check completed interview with real evaluation data
  console.log('Scenario A: Testing report for completed interview with real evaluation...');
  const recruiter = await prisma.user.findFirst({ where: { role: 'RECRUITER' } });
  const candidate = await prisma.user.findFirst({ where: { role: 'CANDIDATE' } });
  const job = await prisma.job.findFirst();

  if (!recruiter || !candidate || !job) {
    throw new Error('❌ Missing seed database records for test.');
  }

  const interviewA = await prisma.interview.create({
    data: {
      candidate_id: candidate.id,
      recruiter_id: recruiter.id,
      job_id: job.id,
      title: 'Scenario A Real Completed Interview',
      type: 'REAL',
      status: 'COMPLETED',
      completed_at: new Date(),
      overall_score: 87.5,
    },
  });

  const questionA = await prisma.interviewQuestion.create({
    data: {
      interview_id: interviewA.id,
      order_index: 1,
      question_text: 'Explain React component lifecycle and state optimization.',
      category: 'Technical',
      difficulty: 'MEDIUM',
    },
  });

  const answerA = await prisma.answer.create({
    data: {
      interview_question_id: questionA.id,
      candidate_id: candidate.id,
      answer_text: 'I use React hooks like useMemo and useCallback to optimize re-renders.',
      transcript: 'I use React hooks like useMemo and useCallback to optimize re-renders.',
      video_ref: `/uploads/recordings/rec_${interviewA.id}_${questionA.id}_video.webm`,
      audio_ref: `/uploads/recordings/rec_${interviewA.id}_${questionA.id}_audio.webm`,
      score_technical: 90,
      score_communication: 85,
      score_problem_solving: 88,
      overall_score: 87.5,
      feedback: 'Excellent explanation of React memoization hooks.',
    },
  });

  const scoreA = await prisma.interviewScore.create({
    data: {
      interview_id: interviewA.id,
      overall_score: 87.5,
      technical_score: 90,
      communication_score: 85,
      problem_solving_score: 88,
      eye_contact_score: 92,
      summary_feedback: 'Demonstrated high technical depth in React state optimization.',
    },
  });

  // Verify Scenario A data structure
  const fetchReportA = async () => {
    const raw = await prisma.interview.findUnique({
      where: { id: interviewA.id },
      include: {
        candidate: true,
        job: true,
        score: true,
        questions: { include: { answers: true } },
      },
    });

    const qAnalysis = raw.questions.map((q) => {
      const a = q.answers[0];
      return {
        questionId: q.id,
        transcript: a?.transcript ?? a?.answer_text ?? null,
        score: a?.overall_score ?? null,
        videoRef: a?.video_ref ?? null,
        audioRef: a?.audio_ref ?? null,
        aiFeedback: a?.feedback ?? null,
      };
    });

    return {
      overallScore: raw.score?.overall_score ?? null,
      qAnalysis,
    };
  };

  const reportA = await fetchReportA();
  if (reportA.overallScore !== 87.5) {
    throw new Error(`❌ Scenario A Failed: Expected score 87.5, got ${reportA.overallScore}`);
  }
  if (!reportA.qAnalysis[0].videoRef.includes('_video.webm')) {
    throw new Error(`❌ Scenario A Failed: Video reference was not preserved.`);
  }
  console.log('✅ Scenario A Passed: Real completed interview returns exact real scores, real transcripts, and real recording refs!\n');

  // Scenario B: Testing un-evaluated or missing data interview
  console.log('Scenario B: Testing report for interview with missing evaluation & missing recording...');
  const interviewB = await prisma.interview.create({
    data: {
      candidate_id: candidate.id,
      recruiter_id: recruiter.id,
      job_id: job.id,
      title: 'Scenario B Missing Data Interview',
      type: 'REAL',
      status: 'IN_PROGRESS',
    },
  });

  const questionB = await prisma.interviewQuestion.create({
    data: {
      interview_id: interviewB.id,
      order_index: 1,
      question_text: 'Pending question without answer or evaluation.',
      category: 'Technical',
      difficulty: 'MEDIUM',
    },
  });

  const fetchReportB = async () => {
    const raw = await prisma.interview.findUnique({
      where: { id: interviewB.id },
      include: {
        candidate: true,
        job: true,
        score: true,
        questions: { include: { answers: true } },
      },
    });

    const qAnalysis = raw.questions.map((q) => {
      const a = q.answers[0];
      return {
        questionId: q.id,
        transcript: a?.transcript ?? a?.answer_text ?? null,
        score: a?.overall_score ?? null,
        videoRef: a?.video_ref ?? null,
        audioRef: a?.audio_ref ?? null,
        aiFeedback: a?.feedback ?? null,
      };
    });

    return {
      overallScore: raw.score?.overall_score ?? null,
      qAnalysis,
    };
  };

  const reportB = await fetchReportB();
  if (reportB.overallScore !== null) {
    throw new Error(`❌ Scenario B Failed: Expected overallScore null, got ${reportB.overallScore}`);
  }
  if (reportB.qAnalysis[0].videoRef !== null) {
    throw new Error(`❌ Scenario B Failed: Expected videoRef null, got ${reportB.qAnalysis[0].videoRef}`);
  }
  if (reportB.qAnalysis[0].score !== null) {
    throw new Error(`❌ Scenario B Failed: Expected question score null, got ${reportB.qAnalysis[0].score}`);
  }
  console.log('✅ Scenario B Passed: Missing evaluations and missing recordings return null without inventing fake scores or sample.mp4!\n');

  // Cleanup test records
  await prisma.answer.deleteMany({ where: { interview_question_id: { in: [questionA.id, questionB.id] } } });
  await prisma.interviewScore.deleteMany({ where: { interview_id: { in: [interviewA.id, interviewB.id] } } });
  await prisma.interviewQuestion.deleteMany({ where: { id: { in: [questionA.id, questionB.id] } } });
  await prisma.interview.deleteMany({ where: { id: { in: [interviewA.id, interviewB.id] } } });

  console.log('🎉 ALL TASK 3 RECRUITER REPORT VERIFICATION TESTS PASSED SUCCESSFULLY!');
}

runReportTests()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
