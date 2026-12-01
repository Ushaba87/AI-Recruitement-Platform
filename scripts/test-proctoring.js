const { computeFinalInterviewScore } = require('../src/lib/scoring/evaluator');

function runProctoringTests() {
  console.log('🧪 Starting Task 4 Proctoring & Eye-Contact Verification Suite...\n');

  // Test 1: Verify overall score calculation is 100% competence-based with zero eye-contact penalty
  console.log('Test 1: Verifying overall score calculation (zero eye-contact penalty)...');
  const answers = [
    { score_technical: 90, score_communication: 80, score_problem_solving: 85, score_confidence: 80, overall_score: 85 },
    { score_technical: 90, score_communication: 80, score_problem_solving: 85, score_confidence: 80, overall_score: 85 },
  ];

  // Score with 0 proctoring warnings
  const scoreWith0Warnings = computeFinalInterviewScore(answers, 0);
  // Score with 10 proctoring warnings
  const scoreWith10Warnings = computeFinalInterviewScore(answers, 10);

  console.log(`Score with 0 warnings: ${scoreWith0Warnings.overallScore}`);
  console.log(`Score with 10 warnings: ${scoreWith10Warnings.overallScore}`);

  if (scoreWith0Warnings.overallScore !== scoreWith10Warnings.overallScore) {
    throw new Error('❌ Test 1 Failed: Candidate competence score was improperly reduced by proctoring count!');
  }
  console.log('✅ Test 1 Passed: Candidate overall score is 100% competence-based and immune to proctoring penalties!\n');

  // Test 2: Verify weights add up to 100% (90*0.45 + 80*0.25 + 85*0.20 + 80*0.10 = 40.5 + 20 + 17 + 8 = 85.5 -> 86)
  console.log('Test 2: Verifying mathematical score weights...');
  const expectedScore = Math.round(90 * 0.45 + 80 * 0.25 + 85 * 0.20 + 80 * 0.10);
  if (scoreWith0Warnings.overallScore !== expectedScore) {
    throw new Error(`❌ Test 2 Failed: Expected score ${expectedScore}, got ${scoreWith0Warnings.overallScore}`);
  }
  console.log(`✅ Test 2 Passed: Score calculated as exactly ${scoreWith0Warnings.overallScore}% using technical, communication, problem-solving, and confidence weights!\n`);

  console.log('🎉 ALL TASK 4 PROCTORING & EYE-CONTACT VERIFICATION TESTS PASSED SUCCESSFULLY!');
}

runProctoringTests();
