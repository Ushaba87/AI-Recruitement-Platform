export interface RunnerLanguage {
  id: number;
  name: string;
}

export interface CodingTestCase {
  input: string;
  expectedOutput: string;
}

export interface CodingTestResult {
  index: number;
  passed: boolean;
  status: string;
  actualOutput: string;
  expectedOutput: string;
  time: string | null;
  memory: number | null;
}

const DEFAULT_RUNNER_URL = 'https://ce.judge0.com';
const MAX_SOURCE_LENGTH = 20_000;
const MAX_TEST_CASES = 5;
const MAX_TEST_VALUE_LENGTH = 4_000;
const RUN_TIMEOUT_MS = 20_000;
const POLL_REQUEST_TIMEOUT_MS = 10_000;
const FETCH_RETRY_DELAY_MS = 350;
const SUBMISSION_POLL_INTERVAL_MS = 1_000;
const MAX_SUBMISSION_WAIT_MS = 60_000;
const RUNS_PER_MINUTE = 8;
const LANGUAGE_CACHE_MS = 5 * 60_000;
const LANGUAGE_STALE_CACHE_MS = 60 * 60_000;
const recentRuns = new Map<string, number[]>();
let languageCache: { languages: RunnerLanguage[]; expiresAt: number; staleUntil: number } | null = null;
let languageRequest: Promise<RunnerLanguage[]> | null = null;

function runnerUrl(): string {
  return (process.env.JUDGE0_API_URL?.trim() || DEFAULT_RUNNER_URL).replace(/\/+$/, '');
}

function runnerHeaders(): HeadersInit {
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' };
  const rapidApiKey = process.env.JUDGE0_RAPIDAPI_KEY?.trim();
  const rapidApiHost = process.env.JUDGE0_RAPIDAPI_HOST?.trim();
  if (rapidApiKey && rapidApiHost) {
    headers['X-RapidAPI-Key'] = rapidApiKey;
    headers['X-RapidAPI-Host'] = rapidApiHost;
  } else if (process.env.JUDGE0_API_KEY?.trim()) {
    headers['X-Auth-Token'] = process.env.JUDGE0_API_KEY.trim();
  }
  return headers;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = RUN_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timeout);
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, init: RequestInit, timeoutMs = RUN_TIMEOUT_MS): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await fetchWithTimeout(url, init, timeoutMs);
    } catch (error) {
      lastError = error;
      if (attempt === 1) throw error;
      await wait(FETCH_RETRY_DELAY_MS * (attempt + 1));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('The code runner request failed.');
}

export async function getRunnerLanguages(): Promise<RunnerLanguage[]> {
  const now = Date.now();
  if (languageCache && now < languageCache.expiresAt) return languageCache.languages;
  if (languageRequest) return languageRequest;

  languageRequest = (async () => {
    try {
      const response = await fetchWithRetry(`${runnerUrl()}/languages`, {
        method: 'GET',
        headers: runnerHeaders(),
      });
      if (!response.ok) throw new Error(`Code runner language lookup failed (${response.status}).`);
      const languages = await response.json();
      if (!Array.isArray(languages)) throw new Error('The code runner returned an invalid language list.');
      const filteredLanguages = languages
        .filter((item: any) => Number.isInteger(item?.id) && typeof item?.name === 'string' && !item?.is_archived)
        .filter((item: any) => !/multi[- ]file/i.test(item.name))
        .map((item: any) => ({ id: item.id, name: item.name }));
      if (filteredLanguages.length === 0) throw new Error('The code runner returned no supported languages.');

      const fetchedAt = Date.now();
      languageCache = {
        languages: filteredLanguages,
        expiresAt: fetchedAt + LANGUAGE_CACHE_MS,
        staleUntil: fetchedAt + LANGUAGE_STALE_CACHE_MS,
      };
      return filteredLanguages;
    } catch (error) {
      if (languageCache && Date.now() < languageCache.staleUntil) return languageCache.languages;
      throw error;
    }
  })();

  try {
    return await languageRequest;
  } finally {
    languageRequest = null;
  }
}

export function consumeCodeRunAllowance(key: string): boolean {
  const now = Date.now();
  const recent = (recentRuns.get(key) || []).filter((startedAt) => now - startedAt < 60_000);
  if (recent.length >= RUNS_PER_MINUTE) {
    recentRuns.set(key, recent);
    return false;
  }
  recent.push(now);
  recentRuns.set(key, recent);
  return true;
}

export async function runCodingTestCases(params: {
  sourceCode: unknown;
  languageId: unknown;
  testCases: unknown;
}): Promise<CodingTestResult[]> {
  const sourceCode = typeof params.sourceCode === 'string' ? params.sourceCode : '';
  const languageId = Number(params.languageId);
  const testCases = params.testCases as CodingTestCase[];

  if (!sourceCode.trim() || sourceCode.length > MAX_SOURCE_LENGTH) {
    throw new Error(`Enter code up to ${MAX_SOURCE_LENGTH.toLocaleString()} characters.`);
  }
  if (!Number.isInteger(languageId) || languageId < 1 || languageId > 100_000) {
    throw new Error('Choose a supported programming language.');
  }
  if (!Array.isArray(testCases) || testCases.length < 1 || testCases.length > MAX_TEST_CASES) {
    throw new Error(`Add between 1 and ${MAX_TEST_CASES} test cases.`);
  }
  for (const testCase of testCases) {
    if (typeof testCase?.input !== 'string' || typeof testCase?.expectedOutput !== 'string') {
      throw new Error('Each test case needs input and expected output text.');
    }
    if (testCase.input.length > MAX_TEST_VALUE_LENGTH || testCase.expectedOutput.length > MAX_TEST_VALUE_LENGTH) {
      throw new Error(`Each test input and output must be ${MAX_TEST_VALUE_LENGTH.toLocaleString()} characters or fewer.`);
    }
  }

  const response = await fetchWithRetry(`${runnerUrl()}/submissions/batch?base64_encoded=false`, {
    method: 'POST',
    headers: runnerHeaders(),
    body: JSON.stringify({
      submissions: testCases.map((testCase) => ({
        source_code: sourceCode,
        language_id: languageId,
        stdin: testCase.input,
        expected_output: testCase.expectedOutput,
        cpu_time_limit: 5,
        cpu_extra_time: 1,
        wall_time_limit: 10,
        memory_limit: 131_072,
        max_file_size: 1_024,
        max_processes_and_or_threads: 20,
        enable_network: false,
      })),
    }),
  });
  if (!response.ok) throw new Error(`Code runner submission failed (${response.status}).`);

  const submitted = await response.json();
  if (!Array.isArray(submitted) || submitted.length !== testCases.length) {
    throw new Error('The code runner did not accept all assessment test cases.');
  }

  const tokens = submitted.map((item: any) => item?.token);
  if (tokens.some((token: unknown) => typeof token !== 'string' || !token)) {
    throw new Error('The code runner could not queue one or more assessment test cases.');
  }

  const deadline = Date.now() + MAX_SUBMISSION_WAIT_MS;
  while (Date.now() < deadline) {
    await wait(Math.min(SUBMISSION_POLL_INTERVAL_MS, Math.max(0, deadline - Date.now())));
    const query = new URLSearchParams({
      tokens: tokens.join(','),
      base64_encoded: 'false',
      fields: 'token,stdout,stderr,compile_output,message,status,time,memory',
    });
    const pollResponse = await fetchWithRetry(`${runnerUrl()}/submissions/batch?${query.toString()}`, {
      method: 'GET',
      headers: runnerHeaders(),
    }, POLL_REQUEST_TIMEOUT_MS);
    if (!pollResponse.ok) throw new Error(`Code runner status check failed (${pollResponse.status}).`);

    const payload = await pollResponse.json();
    if (!Array.isArray(payload?.submissions)) {
      throw new Error('The code runner returned an invalid assessment result.');
    }
    const byToken = new Map(payload.submissions.map((item: any) => [item?.token, item]));
    const results = tokens.map((token: string) => byToken.get(token));
    if (results.some((result) => !result)) {
      throw new Error('The code runner did not return every assessment result.');
    }

    const allFinished = results.every((result: any) => Number(result.status?.id) >= 3);
    if (!allFinished) continue;

    return results.map((result: any, index): CodingTestResult => {
      const status = result.status?.description || result.message || 'Unknown status';
      const actualOutput = typeof result.stdout === 'string'
        ? result.stdout
        : [result.compile_output, result.stderr, result.message].filter(Boolean).join('\n') || 'No output';

      return {
        index: index + 1,
        passed: result.status?.id === 3,
        status,
        actualOutput: actualOutput.slice(0, MAX_TEST_VALUE_LENGTH),
        expectedOutput: testCases[index].expectedOutput,
        time: typeof result.time === 'string' ? result.time : null,
        memory: typeof result.memory === 'number' ? result.memory : null,
      };
    });
  }

  throw new Error('Code runner is taking too long to return results. Please try again.');
}
