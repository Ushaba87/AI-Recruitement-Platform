import type { CodingTestCase } from '@/lib/code-runner/judge0';

export interface CodingChallenge {
  key: string;
  prompt: string;
  expectedAnswer: string;
  publicTestCases: CodingTestCase[];
  hiddenTestCases: CodingTestCase[];
}

export interface HiringCodingContext {
  jobTitle: string;
  jobDescription?: string;
  responsibilities?: string;
  requiredSkills?: string[];
  resumeSkills?: string[];
}

export interface HiringCodingChallenge extends CodingChallenge {
  targetSkill: string;
  reason: string;
  resumeReference: string;
}

const challenges: CodingChallenge[] = [
  {
    key: 'two-sum',
    prompt: 'Given an integer array and a target, output the 0-based indices of any pair of distinct elements whose values sum to the target. If no pair exists, output `-1 -1`. Input is: n, then n space-separated integers, then the target, each on its own line. Output the two indices with the smaller index first. Explain time and space complexity.',
    expectedAnswer: 'Read n, the integer array, and the target from standard input. Find a valid pair of distinct indices and print the smaller index first, or -1 -1. A hash map gives expected O(n) time and O(n) extra space. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '4\n2 7 11 15\n9\n', expectedOutput: '0 1\n' },
      { input: '4\n3 3 5 5\n6\n', expectedOutput: '0 1\n' },
      { input: '3\n1 2 3\n7\n', expectedOutput: '-1 -1\n' },
    ],
    hiddenTestCases: [
      { input: '5\n-2 8 4 1 7\n6\n', expectedOutput: '0 1\n' },
      { input: '2\n0 0\n0\n', expectedOutput: '0 1\n' },
    ],
  },
  {
    key: 'longest-unique-substring',
    prompt: 'Given one input string, print the length of its longest substring that contains no repeated characters. Treat the input as a single line and count characters exactly as supplied. Explain the algorithm and its time and space complexity.',
    expectedAnswer: 'Use a sliding window and track the most recent index of each character. Print the length of the longest window with unique characters. Expected complexity is O(n) time and O(k) space for k distinct characters. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: 'abcabcbb\n', expectedOutput: '3\n' },
      { input: 'bbbbb\n', expectedOutput: '1\n' },
      { input: 'pwwkew\n', expectedOutput: '3\n' },
    ],
    hiddenTestCases: [
      { input: '\n', expectedOutput: '0\n' },
      { input: 'dvdf\n', expectedOutput: '3\n' },
    ],
  },
  {
    key: 'merge-intervals',
    prompt: 'Given n intervals as integer start/end pairs, sort them and merge all overlapping or touching intervals. Input is n followed by n lines containing start and end. Output the number of merged intervals, then each merged interval on its own line. Explain the algorithm and its complexity.',
    expectedAnswer: 'Sort intervals by start, then scan once and merge any interval whose start is less than or equal to the current end. Print the merged interval count followed by the sorted merged pairs. Expected complexity is O(n log n) time and O(n) space. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '4\n1 3\n2 6\n8 10\n15 18\n', expectedOutput: '3\n1 6\n8 10\n15 18\n' },
      { input: '3\n1 4\n4 5\n7 9\n', expectedOutput: '2\n1 5\n7 9\n' },
      { input: '3\n5 7\n1 3\n2 4\n', expectedOutput: '2\n1 4\n5 7\n' },
    ],
    hiddenTestCases: [
      { input: '0\n', expectedOutput: '0\n' },
      { input: '4\n1 10\n2 3\n4 8\n12 13\n', expectedOutput: '2\n1 10\n12 13\n' },
    ],
  },
  {
    key: 'unique-event-ids',
    prompt: 'A service receives integer event IDs in arrival order. Given n followed by n IDs, print the number of distinct IDs on the first line, then the distinct IDs on the second line in their first-seen order. For n = 0, print only 0. Explain the data structure and complexity.',
    expectedAnswer: 'Track IDs in a set while appending each ID only on its first appearance. Print the unique count and preserve arrival order. Expected O(n) time and O(n) extra space. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '6\n12 7 12 5 7 9\n', expectedOutput: '4\n12 7 5 9\n' },
      { input: '5\n4 2 4 1 2\n', expectedOutput: '3\n4 2 1\n' },
      { input: '1\n99\n', expectedOutput: '1\n99\n' },
    ],
    hiddenTestCases: [
      { input: '0\n', expectedOutput: '0\n' },
      { input: '5\n-1 -1 0 -1 2\n', expectedOutput: '3\n-1 0 2\n' },
    ],
  },
  {
    key: 'count-status-codes',
    prompt: 'A request monitoring service records integer response status codes. Given n followed by n status codes, print the number of distinct codes, then each code and its count on a separate line in ascending code order. For n = 0, print only 0. Explain the data structure and complexity.',
    expectedAnswer: 'Count each status code in a map, then sort the distinct codes and print each code with its frequency. Expected O(n + m log m) time and O(m) space for m distinct codes. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '5\n200 500 200 404 500\n', expectedOutput: '3\n200 2\n404 1\n500 2\n' },
      { input: '4\n201 201 201 204\n', expectedOutput: '2\n201 3\n204 1\n' },
      { input: '1\n418\n', expectedOutput: '1\n418 1\n' },
    ],
    hiddenTestCases: [
      { input: '0\n', expectedOutput: '0\n' },
      { input: '6\n503 200 503 200 503 429\n', expectedOutput: '3\n200 2\n429 1\n503 3\n' },
    ],
  },
  {
    key: 'rolling-window-sum',
    prompt: 'Given n, a window size k, and n integer measurements, print the sum of every contiguous window of size k in order, separated by spaces. If k is less than 1 or greater than n, print 0. Explain how to avoid recomputing each window from scratch.',
    expectedAnswer: 'Compute the first window sum, then slide the window by subtracting the outgoing value and adding the incoming value. Print each sum in order. Expected O(n) time and O(1) extra space apart from the output. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '5 3\n1 2 3 4 5\n', expectedOutput: '6 9 12\n' },
      { input: '4 1\n7 0 -2 5\n', expectedOutput: '7 0 -2 5\n' },
      { input: '3 3\n-1 4 2\n', expectedOutput: '5\n' },
    ],
    hiddenTestCases: [
      { input: '4 5\n1 2 3 4\n', expectedOutput: '0\n' },
      { input: '6 2\n1 1 1 1 1 1\n', expectedOutput: '2 2 2 2 2\n' },
    ],
  },
  {
    key: 'top-k-frequency',
    prompt: 'Given n, k, and n integers, print the k most frequent distinct integers ordered by descending frequency, breaking ties by smaller integer first. Print the selected integers separated by spaces. If k is less than 1 or there are no values, print -1. If k exceeds the number of distinct integers, print all distinct integers in the required order. Explain your approach and complexity.',
    expectedAnswer: 'Count values with a map and order distinct values by frequency descending, then numeric value ascending. Print at most k values. Expected O(n + m log m) time and O(m) space for m distinct values. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '6 2\n1 1 2 2 3 3\n', expectedOutput: '1 2\n' },
      { input: '7 2\n4 4 4 1 1 2 2\n', expectedOutput: '4 1\n' },
      { input: '5 5\n9 9 3 3 3\n', expectedOutput: '3 9\n' },
    ],
    hiddenTestCases: [
      { input: '0 3\n', expectedOutput: '-1\n' },
      { input: '6 1\n-2 4 -2 4 -2 4\n', expectedOutput: '-2\n' },
    ],
  },
  {
    key: 'sum-array',
    prompt: 'Read an integer n followed by n space-separated integers. Print their sum. If n is 0, print 0. Use a simple loop to add the numbers.',
    expectedAnswer: 'Read n, initialize a total to 0, add each of the n integers to the total, and print it. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '4\n2 3 5 1\n', expectedOutput: '11\n' },
      { input: '3\n-2 7 -1\n', expectedOutput: '4\n' },
      { input: '0\n', expectedOutput: '0\n' },
    ],
    hiddenTestCases: [
      { input: '1\n9\n', expectedOutput: '9\n' },
      { input: '5\n0 0 0 0 0\n', expectedOutput: '0\n' },
    ],
  },
  {
    key: 'largest-number',
    prompt: 'Read an integer n (n is at least 1), followed by n space-separated integers. Print the largest number. Start with the first number and compare each remaining number with it.',
    expectedAnswer: 'Read the first number as the current largest value, compare each remaining value, update the largest when needed, and print it. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '5\n3 8 2 9 1\n', expectedOutput: '9\n' },
      { input: '4\n-8 -3 -10 -5\n', expectedOutput: '-3\n' },
      { input: '1\n42\n', expectedOutput: '42\n' },
    ],
    hiddenTestCases: [
      { input: '6\n0 0 0 0 0 0\n', expectedOutput: '0\n' },
      { input: '5\n12 7 24 19 4\n', expectedOutput: '24\n' },
    ],
  },
  {
    key: 'count-even',
    prompt: 'Read an integer n followed by n space-separated integers. Print how many of the numbers are even. Zero is even. If n is 0, print 0.',
    expectedAnswer: 'Read each integer, check whether it is divisible by 2, count the even values, and print the count. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '5\n1 2 3 4 6\n', expectedOutput: '3\n' },
      { input: '4\n-3 -2 0 7\n', expectedOutput: '2\n' },
      { input: '0\n', expectedOutput: '0\n' },
    ],
    hiddenTestCases: [
      { input: '1\n8\n', expectedOutput: '1\n' },
      { input: '5\n1 3 5 7 9\n', expectedOutput: '0\n' },
    ],
  },
  {
    key: 'count-target',
    prompt: 'Read an integer n, then n space-separated integers, then a target integer. Print how many times the target appears in the list. If it does not appear, print 0.',
    expectedAnswer: 'Read the list and target, count each value equal to the target, and print the count. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: '6\n2 5 2 1 2 5\n2\n', expectedOutput: '3\n' },
      { input: '4\n1 3 5 7\n4\n', expectedOutput: '0\n' },
      { input: '3\n0 0 0\n0\n', expectedOutput: '3\n' },
    ],
    hiddenTestCases: [
      { input: '1\n-4\n-4\n', expectedOutput: '1\n' },
      { input: '5\n9 8 9 8 9\n8\n', expectedOutput: '2\n' },
    ],
  },
  {
    key: 'reverse-string',
    prompt: 'Read one line of text containing basic ASCII characters. Print the characters in reverse order. Keep spaces and punctuation as they are, only reverse their positions.',
    expectedAnswer: 'Read the line as a string, reverse the character order, and print the result. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: 'hello\n', expectedOutput: 'olleh\n' },
      { input: 'Interview 101!\n', expectedOutput: '!101 weivretnI\n' },
      { input: 'a\n', expectedOutput: 'a\n' },
    ],
    hiddenTestCases: [
      { input: '\n', expectedOutput: '\n' },
      { input: 'level\n', expectedOutput: 'level\n' },
    ],
  },
  {
    key: 'count-vowels',
    prompt: 'Read one line of text and print the number of vowels in it. Count a, e, i, o, and u in either uppercase or lowercase. Ignore spaces, digits, and punctuation.',
    expectedAnswer: 'Read the line, inspect each character without regard to letter case, count it when it is a, e, i, o, or u, and print the count. The submitted program must pass the server-verified assessment tests.',
    publicTestCases: [
      { input: 'Hello World\n', expectedOutput: '3\n' },
      { input: 'AEIOU\n', expectedOutput: '5\n' },
      { input: 'rhythm 123\n', expectedOutput: '0\n' },
    ],
    hiddenTestCases: [
      { input: '\n', expectedOutput: '0\n' },
      { input: 'Interview!\n', expectedOutput: '4\n' },
    ],
  },
];

const challengeSets: Record<string, string[]> = {
  backend: ['sum-array', 'count-target', 'largest-number'],
  frontend: ['reverse-string', 'count-vowels', 'sum-array'],
  data: ['sum-array', 'count-even', 'largest-number'],
  platform: ['count-even', 'sum-array', 'count-target'],
  quality: ['count-vowels', 'count-target', 'largest-number'],
  general: ['sum-array', 'largest-number', 'reverse-string'],
};

const practiceChallengeKeys = ['two-sum', 'longest-unique-substring', 'merge-intervals'];

const profileKeywords: Record<string, string[]> = {
  backend: ['backend', 'back end', 'api', 'server', 'microservice', 'java', 'spring', 'node', 'express', 'dotnet', '.net', 'database', 'sql', 'rest', 'service', 'payment'],
  frontend: ['frontend', 'front end', 'react', 'vue', 'angular', 'javascript', 'typescript', 'ui', 'user interface', 'css', 'web application'],
  data: ['data', 'analytics', 'analyst', 'machine learning', 'deep learning', 'artificial intelligence', 'python', 'statistics', 'pandas', 'etl', 'reporting'],
  platform: ['devops', 'sre', 'cloud', 'aws', 'azure', 'gcp', 'kubernetes', 'docker', 'infrastructure', 'reliability', 'network', 'deployment', 'observability'],
  quality: ['quality assurance', 'qa', 'testing', 'test automation', 'automation testing', 'security', 'cybersecurity', 'log analysis', 'monitoring'],
};

function normalizeContextText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function includesTerm(text: string, term: string): boolean {
  const normalizedText = ` ${normalizeContextText(text)} `;
  const normalizedTerm = normalizeContextText(term);
  return Boolean(normalizedTerm && normalizedText.includes(` ${normalizedTerm} `));
}

function chooseProfile(context: HiringCodingContext): string {
  const sources = [
    { text: context.jobTitle || '', weight: 4 },
    { text: (context.requiredSkills || []).join(' '), weight: 3 },
    { text: context.responsibilities || '', weight: 2 },
    { text: context.jobDescription || '', weight: 1 },
    { text: (context.resumeSkills || []).join(' '), weight: 1 },
  ];
  const scores = Object.entries(profileKeywords).map(([profile, keywords]) => ({
    profile,
    score: keywords.reduce((total, keyword) => total + sources.reduce(
      (sourceScore, source) => sourceScore + (includesTerm(source.text, keyword) ? source.weight : 0),
      0
    ), 0),
  }));
  scores.sort((left, right) => right.score - left.score || left.profile.localeCompare(right.profile));
  return scores[0]?.score ? scores[0].profile : 'general';
}

function chooseTargetSkill(context: HiringCodingContext, profile: string): { skill: string; resumeMatch?: string } {
  const requiredSkills = (context.requiredSkills || []).map((skill) => skill.trim()).filter(Boolean);
  const resumeSkills = (context.resumeSkills || []).map((skill) => skill.trim()).filter(Boolean);
  const resumeMatch = requiredSkills.map((required) => ({
    required,
    resume: resumeSkills.find((candidate) => {
      const requiredText = normalizeContextText(required);
      const candidateText = normalizeContextText(candidate);
      return requiredText === candidateText || (
        Math.min(requiredText.length, candidateText.length) >= 4 &&
        (requiredText.includes(candidateText) || candidateText.includes(requiredText))
      );
    }),
  })).find((match) => match.resume);

  if (resumeMatch?.resume) return { skill: resumeMatch.required, resumeMatch: resumeMatch.resume };
  if (requiredSkills.length) return { skill: requiredSkills[0] };
  if (resumeSkills.length) return { skill: resumeSkills[0], resumeMatch: resumeSkills[0] };
  const fallbackSkills: Record<string, string> = {
    backend: 'Backend data structures',
    frontend: 'Frontend data processing',
    data: 'Data processing and algorithms',
    platform: 'Monitoring and time-series processing',
    quality: 'Test and event data analysis',
    general: 'Algorithms and data structures',
  };
  return { skill: fallbackSkills[profile] || fallbackSkills.general };
}

function selectJobFocus(context: HiringCodingContext, targetSkill: string): string {
  const description = [context.responsibilities, context.jobDescription].filter(Boolean).join(' ');
  const sentences = description.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
  const matchedSentence = sentences.find((sentence) => includesTerm(sentence, targetSkill));
  return (matchedSentence || sentences[0] || `${context.jobTitle} role requirements`).replace(/\s+/g, ' ').slice(0, 220);
}

/** Select a stable, server-tested coding challenge set using both job and resume context. */
export function getHiringCodingChallenge(index: number, context: HiringCodingContext): HiringCodingChallenge {
  const profile = chooseProfile(context);
  const challengeKeys = challengeSets[profile] || challengeSets.general;
  const challengeKey = challengeKeys[(Math.max(1, index) - 1) % challengeKeys.length];
  const challenge = getChallengeByKey(challengeKey) || challenges[0];
  const { skill, resumeMatch } = chooseTargetSkill(context, profile);
  const jobFocus = selectJobFocus(context, skill);
  const jobTitle = context.jobTitle.trim() || 'the role';
  return {
    ...challenge,
    targetSkill: skill,
    reason: `Selected a beginner-level ${profile} coding challenge for ${jobTitle}. The three coding tasks check foundational programming skills; the set is selected using the role requirements and available resume skills.`,
    resumeReference: resumeMatch
      ? `Resume skill: ${resumeMatch}`
      : (context.resumeSkills || []).length
        ? `Resume skills reviewed: ${(context.resumeSkills || []).slice(0, 4).join(', ')}`
        : 'No structured resume skills were available; selected from the job requirements.',
    prompt: `Beginner-level technical coding round for the ${jobTitle} role. These questions check core programming fundamentals. Use any supported language and follow the input and output instructions below.\n\n${challenge.prompt}`,
  };
}

export function isTechnicalCodingRound(title: string | null | undefined): boolean {
  const normalizedTitle = title?.toLowerCase() || '';
  return normalizedTitle.includes('technical coding interview') && normalizedTitle.includes('[round 2]');
}

export function isCodingInterview(title: string | null | undefined): boolean {
  return Boolean(title?.toLowerCase().includes('technical coding interview'));
}

export function getCodingChallenge(index: number, jobTitle = 'the role'): CodingChallenge {
  const practiceKey = practiceChallengeKeys[(Math.max(1, index) - 1) % practiceChallengeKeys.length];
  const challenge = getChallengeByKey(practiceKey) || challenges[0];
  return {
    ...challenge,
    prompt: `Technical coding assessment for ${jobTitle}. ${challenge.prompt}`,
    publicTestCases: challenge.publicTestCases.map((testCase) => ({ ...testCase })),
    hiddenTestCases: challenge.hiddenTestCases.map((testCase) => ({ ...testCase })),
  };
}

export function getChallengeByKey(key: string): CodingChallenge | null {
  const challenge = challenges.find((item) => item.key === key);
  return challenge ? {
    ...challenge,
    publicTestCases: challenge.publicTestCases.map((testCase) => ({ ...testCase })),
    hiddenTestCases: challenge.hiddenTestCases.map((testCase) => ({ ...testCase })),
  } : null;
}

export function publicCodingQuestionCriteria(question: {
  reason: string;
  resume_reference: string;
  codingProblemKey?: string;
  publicTestCases?: CodingTestCase[];
}) {
  return JSON.stringify({
    reason: question.reason,
    resume_reference: question.resume_reference,
    ...(question.codingProblemKey ? {
      codingProblemKey: question.codingProblemKey,
      publicTestCases: question.publicTestCases || [],
    } : {}),
  });
}

export function parseCodingSubmission(answerText: string): { languageId: number; sourceCode: string } | null {
  const languageMatch = answerText.match(/^LANGUAGE ID:\s*(\d+)\s*$/im);
  const codeMatch = answerText.match(/(?:^|\n)SOURCE CODE:\s*\n([\s\S]*)$/i);
  if (!languageMatch || !codeMatch?.[1]?.trim()) return null;
  const languageId = Number(languageMatch[1]);
  if (!Number.isInteger(languageId) || languageId < 1) return null;
  return { languageId, sourceCode: codeMatch[1].trim() };
}

export function getQuestionCodingChallenge(evaluationCriteria: string | null | undefined): CodingChallenge | null {
  if (!evaluationCriteria) return null;
  try {
    const parsed = JSON.parse(evaluationCriteria);
    return typeof parsed.codingProblemKey === 'string' ? getChallengeByKey(parsed.codingProblemKey) : null;
  } catch {
    return null;
  }
}
