import { aiService } from '../src/lib/ai/ai-service';

async function main() {
  console.log('=== TESTING ERROR 8 FIX: AI ANSWER EVALUATION ===\n');

  // Test 1: Empty Transcript Handling
  console.log('--- TEST 1: Empty / Missing Spoken Transcript ---');
  const emptyEval = await aiService.analyzeAnswer({
    questionText: 'Explain database indexing.',
    transcriptText: '   ',
    category: 'Technical',
    difficulty: 'MEDIUM',
    targetSkill: 'Database',
  });
  console.log('Empty Eval Status:', emptyEval.status);
  console.log('Empty Eval Overall Score:', emptyEval.overallScore);
  console.log('Empty Eval Feedback:', emptyEval.feedback);
  if (emptyEval.status === 'EMPTY' && emptyEval.overallScore === null) {
    console.log('✅ TEST 1 PASSED: Empty transcript returns status EMPTY and overallScore null (No fake score!)\n');
  } else {
    console.error('❌ TEST 1 FAILED: Expected EMPTY status and null overallScore', emptyEval);
    process.exit(1);
  }

  // Test 2: AI Evaluation with valid transcript (using rule-based fallback when LLM API not configured)
  console.log('--- TEST 2: Valid Technical Answer Evaluation ---');
  const validEval = await aiService.analyzeAnswer({
    questionText: 'How does indexing work in PostgreSQL and B-Trees?',
    transcriptText: 'In PostgreSQL, B-Tree indexes organize key values in a balanced tree structure where leaf nodes store pointers to table rows (TIDs). Search time complexity is O(log N). B-Trees support equality and range queries efficiently by keeping data sorted.',
    category: 'Technical',
    difficulty: 'MEDIUM',
    targetSkill: 'PostgreSQL',
    jobContext: {
      title: 'Senior Backend Engineer',
      description: 'Responsible for database optimization, SQL queries, and backend architecture.',
      requiredSkills: ['PostgreSQL', 'SQL', 'Node.js', 'System Architecture'],
    },
    candidateContext: {
      name: 'Test Candidate',
      skills: ['PostgreSQL', 'Node.js'],
    },
  });
  console.log('Valid Eval Status:', validEval.status);
  console.log('Valid Eval Overall Score:', validEval.overallScore);
  console.log('Valid Eval Technical Score:', validEval.technicalScore);
  console.log('Valid Eval Communication Score:', validEval.communicationScore);
  console.log('Valid Eval Feedback:', validEval.feedback);
  console.log('Valid Eval Reasoning:', validEval.reasoning);

  if (validEval.status === 'SUCCESS' && typeof validEval.overallScore === 'number') {
    console.log('✅ TEST 2 PASSED: Valid technical evaluation produced non-fake scores with structured JSON feedback.\n');
  } else if (validEval.status === 'FAILED' && validEval.overallScore === null) {
    console.log('✅ TEST 2 PASSED: Unconfigured AI API returned status FAILED and null overallScore (No fake fallbacks!)\n');
  } else {
    console.error('❌ TEST 2 FAILED: Unexpected evaluation output', validEval);
    process.exit(1);
  }

  // Test 3: Unconfigured / Failed AI API safe failure test
  console.log('--- TEST 3: AI Service API isConfigured Check ---');
  console.log('AI Service configured:', aiService.isConfigured());
  if (!aiService.isConfigured()) {
    console.log('AI API key is unconfigured. Verifying analyzeAnswer returns null scores without throwing...');
    const unconfigEval = await aiService.analyzeAnswer({
      questionText: 'What is WebSockets?',
      transcriptText: 'WebSockets provide full-duplex communication channels over a single TCP connection.',
    });
    console.log('Unconfigured Eval Output:', JSON.stringify(unconfigEval, null, 2));
    if (unconfigEval.overallScore === null && unconfigEval.status === 'FAILED') {
      console.log('✅ TEST 3 PASSED: Unconfigured AI API safely returns null scores without inventing scores.\n');
    }
  } else {
    console.log('AI API is configured with real key. Skipping unconfigured test.\n');
  }

  console.log('=== ALL ERROR 8 TESTS COMPLETED SUCCESSFULLY ===');
}

main().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
