/**
 * Comprehensive Interview Scoring & Feedback Evaluator
 */

export interface AggregatedScores {
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  problemSolvingScore: number;
  confidenceScore: number | null;
  eyeContactScore: number | null;
  summaryFeedback: string;
  strengths: string[];
  improvementAreas: string[];
}

export interface InterviewScoreAnswer {
  evaluation_status?: string | null;
  overall_score?: number | null;
  score_technical?: number | null;
  score_communication?: number | null;
  score_problem_solving?: number | null;
  score_confidence?: number | null;
  relevance_score?: number | null;
  feedback?: string | null;
}

export function summarizeInterviewScores(answers: InterviewScoreAnswer[], codingAssessment = false) {
  const evaluatedAnswers = answers.filter(isEvaluatedAnswer);
  const failedAnswer = answers.find((answer) =>
    answer.evaluation_status === 'FAILED' || answer.feedback?.trim().toLowerCase().startsWith('offline evidence-matching estimate.')
  );

  return {
    score: evaluatedAnswers.length ? computeFinalInterviewScore(answers, 0, codingAssessment) : null,
    scoreAvailability: !evaluatedAnswers.length
      ? 'UNAVAILABLE' as const
      : evaluatedAnswers.length < answers.length
        ? 'PARTIAL' as const
        : 'AVAILABLE' as const,
    evaluatedAnswerCount: evaluatedAnswers.length,
    recordedAnswerCount: answers.length,
    scoringIssue: failedAnswer?.feedback || null,
  };
}

export function isEvaluatedAnswer(answer: {
  evaluation_status?: string | null;
  overall_score?: number | null;
  feedback?: string | null;
} | null | undefined): boolean {
  const feedback = answer?.feedback?.trim().toLowerCase() || '';
  const isLegacyOfflineEstimate = feedback.startsWith('offline evidence-matching estimate.');
  return Boolean(
    answer &&
    answer.evaluation_status !== 'FAILED' &&
    answer.evaluation_status !== 'EMPTY' &&
    answer.evaluation_status !== 'OFFLINE_ESTIMATE' &&
    !isLegacyOfflineEstimate &&
    typeof answer.overall_score === 'number' &&
    Number.isFinite(answer.overall_score) &&
    answer.overall_score >= 0 &&
    answer.overall_score <= 100
  );
}

export function computeCodingAnswerScores(
  testResults: Array<{ passed: boolean }>,
  evaluation: {
    problemSolvingScore: number | null;
    relevanceScore: number | null;
    feedback: string;
  }
) {
  const passedCount = testResults.filter((result) => result.passed).length;
  const technicalScore = testResults.length ? Math.round((passedCount / testResults.length) * 100) : null;

  return {
    technicalScore,
    communicationScore: null,
    problemSolvingScore: evaluation.problemSolvingScore,
    relevanceScore: evaluation.relevanceScore,
    // The coding round's overall score comes directly from hidden and visible
    // server-run tests. AI feedback remains supporting context, not a score boost.
    overallScore: technicalScore,
    evaluationStatus: (testResults.length ? 'SUCCESS' : 'FAILED') as 'SUCCESS' | 'FAILED',
    feedback: testResults.length
      ? `${evaluation.feedback} Server-verified code tests: ${passedCount}/${testResults.length} passed.`
      : 'Score unavailable: no server-verified test results were returned. The submitted code was saved for review.',
  };
}

export function computeFinalInterviewScore(
  answers: Array<{
    score_technical?: number | null;
    score_communication?: number | null;
    score_problem_solving?: number | null;
    score_confidence?: number | null;
    relevance_score?: number | null;
    overall_score?: number | null;
    evaluation_status?: string | null;
  }>,
  proctoringEventsCount: number = 0,
  codingAssessment = false
): AggregatedScores {
  const validAnswers = (answers || []).filter(isEvaluatedAnswer);

  if (validAnswers.length === 0) {
    return {
      overallScore: 0,
      technicalScore: 0,
      communicationScore: 0,
      problemSolvingScore: 0,
      confidenceScore: null,
      eyeContactScore: null,
      summaryFeedback: 'Interview was completed without evaluated answers.',
      strengths: [],
      improvementAreas: [],
    };
  }

  const average = (key: 'score_technical' | 'score_communication' | 'score_problem_solving' | 'score_confidence' | 'relevance_score') => {
    const values = validAnswers.map((answer) => answer[key]).filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
    return values.length ? Math.round(values.reduce((sum, score) => sum + score, 0) / values.length) : null;
  };
  const avgTech = average('score_technical') ?? 0;
  const avgComms = average('score_communication') ?? 0;
  const avgProblem = average('score_problem_solving') ?? 0;
  const avgConfidence = average('score_confidence');
  const avgRelevance = average('relevance_score') ?? 0;

  // Confidence and eye contact are not inferred from a text transcript.
  const scoredDimensions = [
    { score: average('score_technical'), weight: codingAssessment ? 0.65 : 0.4 },
    { score: average('relevance_score'), weight: codingAssessment ? 0.1 : 0.2 },
    { score: average('score_problem_solving'), weight: codingAssessment ? 0.25 : 0.2 },
    { score: codingAssessment ? null : average('score_communication'), weight: codingAssessment ? 0 : 0.2 },
  ].filter((item): item is { score: number; weight: number } => item.score !== null);
  const totalWeight = scoredDimensions.reduce((sum, item) => sum + item.weight, 0);
  const weightedOverallScore = totalWeight
    ? Math.round(scoredDimensions.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight)
    : 0;
  const overallScore = codingAssessment
    ? Math.round(validAnswers.reduce((sum, answer) => sum + (answer.overall_score || 0), 0) / validAnswers.length)
    : weightedOverallScore;

  const strengths: string[] = [];
  const improvementAreas: string[] = [];

  if (avgTech >= 75) strengths.push('Strong technical domain knowledge & architectural clarity');
  else improvementAreas.push('Enhance deep technical syntax & system design knowledge');

  if (!codingAssessment) {
    if (avgComms >= 75) strengths.push('Articulate communication & clear explanations');
    else improvementAreas.push('Improve response structure and concise delivery');
  }

  if (avgProblem >= 75) strengths.push('Structured analytical problem-solving approach');
  else improvementAreas.push('Practice breaking down complex algorithmic scenarios');

  const summaryFeedback = `Candidate completed ${validAnswers.length} evaluated question${validAnswers.length === 1 ? '' : 's'} with an overall score of ${overallScore}/100. ` +
    `Average technical score: ${avgTech}%, job relevance: ${avgRelevance}%, and problem solving: ${avgProblem}%. ` +
    (codingAssessment
      ? 'The coding round overall score is the average server-verified test pass rate; AI reasoning and relevance feedback are supporting context and do not change it. Communication was not separately scored. '
      : `Average communication score: ${avgComms}%. `) +
    (avgConfidence === null ? 'Confidence was not scored from text.' : `Confidence indicators averaged ${avgConfidence}%.`);

  return {
    overallScore,
    technicalScore: avgTech,
    communicationScore: avgComms,
    problemSolvingScore: avgProblem,
    confidenceScore: avgConfidence,
    eyeContactScore: null,
    summaryFeedback,
    strengths,
    improvementAreas,
  };
}
