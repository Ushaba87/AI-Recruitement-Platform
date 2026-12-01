'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Code2, Loader2, Play, Plus, Send, Trash2, XCircle } from 'lucide-react';

interface RunnerLanguage {
  id: number;
  name: string;
}

interface TestCase {
  input: string;
  expectedOutput: string;
}

interface TestResult extends TestCase {
  index: number;
  passed: boolean;
  status: string;
  actualOutput: string;
  time: string | null;
  memory: number | null;
}

interface CodeSandboxProps {
  questionId: string;
  evaluationCriteria?: string | null;
  runEndpoint: string;
  submitting: boolean;
  defaultOpen?: boolean;
  onSubmit: (answerText: string) => Promise<void>;
}

const DEFAULT_TEST_CASES: TestCase[] = [{ input: '2 3', expectedOutput: '5' }];

function starterCode(languageName: string): string {
  const language = languageName.toLowerCase();
  if (language.includes('python')) {
    return 'import sys\n\nvalues = list(map(int, sys.stdin.read().split()))\nprint(sum(values))\n';
  }
  if (language.includes('javascript') || language.includes('node')) {
    return "const fs = require('fs');\nconst values = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).filter(Boolean).map(Number);\nconsole.log(values.reduce((sum, value) => sum + value, 0));\n";
  }
  if (language.includes('c++')) {
    return '#include <iostream>\nusing namespace std;\n\nint main() {\n    int value, sum = 0;\n    while (cin >> value) sum += value;\n    cout << sum << "\\n";\n    return 0;\n}\n';
  }
  if (language.includes('java')) {
    return 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner scanner = new Scanner(System.in);\n        int sum = 0;\n        while (scanner.hasNextInt()) sum += scanner.nextInt();\n        System.out.println(sum);\n    }\n}\n';
  }
  if (language.includes('c#') || language.includes('csharp')) {
    return 'using System;\n\nclass Program {\n    static void Main() {\n        var text = Console.In.ReadToEnd();\n        var sum = 0;\n        foreach (var part in text.Split((char[])null, StringSplitOptions.RemoveEmptyEntries))\n            sum += int.Parse(part);\n        Console.WriteLine(sum);\n    }\n}\n';
  }
  return '// Read input from standard input and write the result to standard output.\n';
}

function preferredLanguage(languages: RunnerLanguage[]): RunnerLanguage | undefined {
  const preference = [/python/i, /javascript.*node|node.*javascript/i, /c\+\+/i, /java/i];
  return preference.map((pattern) => languages.find((language) => pattern.test(language.name))).find(Boolean) || languages[0];
}

function publicTestCasesFromCriteria(criteria?: string | null): TestCase[] {
  if (!criteria) return [];
  try {
    const parsed = JSON.parse(criteria);
    return Array.isArray(parsed.publicTestCases)
      ? parsed.publicTestCases.filter((item: any) => typeof item?.input === 'string' && typeof item?.expectedOutput === 'string')
      : [];
  } catch {
    return [];
  }
}

export const CodeSandbox: React.FC<CodeSandboxProps> = ({ questionId, evaluationCriteria, runEndpoint, submitting, defaultOpen = false, onSubmit }) => {
  const providedTestCases = useMemo(() => publicTestCasesFromCriteria(evaluationCriteria), [evaluationCriteria]);
  const hasFixedTests = providedTestCases.length > 0;
  const challengeKey = JSON.stringify([questionId, evaluationCriteria ?? null]);
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [languages, setLanguages] = useState<RunnerLanguage[]>([]);
  const [languageId, setLanguageId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [testCases, setTestCases] = useState<TestCase[]>(
    () => hasFixedTests ? providedTestCases : DEFAULT_TEST_CASES
  );
  const [results, setResults] = useState<TestResult[]>([]);
  const [languageError, setLanguageError] = useState('');
  const [runError, setRunError] = useState('');
  const [isLoadingLanguages, setIsLoadingLanguages] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [languageRetry, setLanguageRetry] = useState(0);
  const codeByLanguage = useRef(new Map<number, string>());
  const currentChallengeKey = useRef(challengeKey);
  const currentHasFixedTests = useRef(hasFixedTests);
  currentHasFixedTests.current = hasFixedTests;

  const selectedLanguage = languages.find((language) => language.id === languageId);
  const passedCount = results.filter((result) => result.passed).length;
  const canSubmit = results.length > 0 && !isRunning && !isSubmitting && !submitting;

  useEffect(() => {
    let cancelled = false;
    setIsLoadingLanguages(true);
    setLanguageError('');
    fetch('/api/code-runner/languages', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'The code runner is unavailable.');
        const available = Array.isArray(data.languages) ? data.languages as RunnerLanguage[] : [];
        if (!available.length) throw new Error('The code runner did not return any supported languages.');
        if (cancelled) return;
        setLanguages(available);
        const preferred = preferredLanguage(available)!;
        setLanguageId(preferred.id);
        const initialCode = currentHasFixedTests.current ? '' : starterCode(preferred.name);
        setCode(initialCode);
        codeByLanguage.current.set(preferred.id, initialCode);
      })
      .catch((error) => {
        if (!cancelled) setLanguageError(error instanceof Error ? error.message : 'The code runner is unavailable.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLanguages(false);
      });
    return () => { cancelled = true; };
  }, [languageRetry]);

  useEffect(() => {
    if (currentChallengeKey.current === challengeKey) return;

    currentChallengeKey.current = challengeKey;
    setResults([]);
    setRunError('');
    setTestCases(hasFixedTests ? providedTestCases : DEFAULT_TEST_CASES);
    codeByLanguage.current.clear();
    if (languageId !== null && selectedLanguage) {
      const initialCode = hasFixedTests ? '' : starterCode(selectedLanguage.name);
      setCode(initialCode);
      codeByLanguage.current.set(languageId, initialCode);
    } else {
      setCode('');
    }
  }, [challengeKey, hasFixedTests, providedTestCases, languageId, selectedLanguage]);

  const allTestsLabel = useMemo(() => results.length ? `${passedCount}/${results.length} tests passed` : '', [passedCount, results.length]);

  const changeLanguage = (nextId: number) => {
    if (languageId !== null) codeByLanguage.current.set(languageId, code);
    setLanguageId(nextId);
    const nextLanguage = languages.find((language) => language.id === nextId);
    if (nextLanguage) setCode(codeByLanguage.current.get(nextId) || (hasFixedTests ? '' : starterCode(nextLanguage.name)));
    setResults([]);
    setRunError('');
  };

  const changeCode = (value: string) => {
    setCode(value);
    if (languageId !== null) codeByLanguage.current.set(languageId, value);
    setResults([]);
  };

  const changeTestCase = (index: number, field: keyof TestCase, value: string) => {
    setTestCases((current) => current.map((testCase, caseIndex) => caseIndex === index ? { ...testCase, [field]: value } : testCase));
    setResults([]);
  };

  const runAllTests = async () => {
    if (!languageId || !code.trim()) {
      setRunError('Choose a language and enter code before running tests.');
      return;
    }
    setRunError('');
    setResults([]);
    setIsRunning(true);
    try {
      const response = await fetch(runEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, languageId, sourceCode: code, testCases }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The code runner could not run the tests.');
      setResults(data.results || []);
      if (!data.results?.length) setRunError('The runner returned no test results.');
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'The code runner could not run the tests.');
    } finally {
      setIsRunning(false);
    }
  };

  const submitCodeAnswer = async () => {
    if (!selectedLanguage || !canSubmit) return;
    setIsSubmitting(true);
    const resultSummary = results.map((result) => `Test ${result.index}: ${result.passed ? 'PASSED' : result.status}.`).join('\n');
    const answer = [
      `CODING ANSWER (${selectedLanguage.name})`,
      `LANGUAGE ID: ${selectedLanguage.id}`,
      `Test summary: ${allTestsLabel}`,
      resultSummary,
      'SOURCE CODE:',
      code,
    ].join('\n\n');
    try {
      await onSubmit(answer);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <details
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="rounded-2xl border border-indigo-800/70 bg-slate-900 shadow-xl"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
        <span className="flex items-center gap-2 text-sm font-semibold text-white"><Code2 className="h-4 w-4 text-indigo-300" /> Coding Workspace</span>
        <span className="text-xs text-indigo-200">Write code, run tests, and submit your solution</span>
      </summary>

      <div className="space-y-4 border-t border-slate-800 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor={`code-language-${questionId}`} className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400">Programming language</label>
            <select
              id={`code-language-${questionId}`}
              value={languageId ?? ''}
              onChange={(event) => changeLanguage(Number(event.target.value))}
              disabled={isLoadingLanguages || languages.length === 0 || isRunning || isSubmitting || submitting}
              className="min-w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
            >
              {isLoadingLanguages && <option value="">Loading languages…</option>}
              {languages.map((language) => <option key={language.id} value={language.id}>{language.name}</option>)}
            </select>
          </div>
          {selectedLanguage && <p className="text-xs text-slate-500">Programs read from standard input and write to standard output.</p>}
        </div>

        {languageError && (
          <div className="flex flex-col gap-3 rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between" role="status">
            <span className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{languageError} The coding runner must reconnect before tests can run or a solution can be submitted.</span>
            <button
              type="button"
              onClick={() => setLanguageRetry((attempt) => attempt + 1)}
              disabled={isLoadingLanguages}
              className="shrink-0 rounded-lg border border-amber-700 px-3 py-2 font-semibold hover:bg-amber-900/40 disabled:opacity-50"
            >
              {isLoadingLanguages ? 'Retrying…' : 'Retry connection'}
            </button>
          </div>
        )}

        <div>
          <label htmlFor={`source-code-${questionId}`} className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400">Source code</label>
          <textarea
            id={`source-code-${questionId}`}
            value={code}
            onChange={(event) => changeCode(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            rows={13}
            maxLength={20_000}
            placeholder="Write your solution here…"
            className="w-full resize-y rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200 outline-none focus:border-indigo-500"
            disabled={!selectedLanguage || isRunning || isSubmitting || submitting}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-white">Test cases</h3>
              <p className="mt-1 text-[11px] text-slate-500">{hasFixedTests ? 'Sample assessment tests are fixed; additional server checks are used during scoring.' : 'Add input and expected output for each case. Up to 5 per run.'}</p>
            </div>
            {!hasFixedTests && <button
              type="button"
              onClick={() => { setTestCases((current) => current.length >= 5 ? current : [...current, { input: '', expectedOutput: '' }]); setResults([]); }}
              disabled={testCases.length >= 5 || isRunning || isSubmitting || submitting}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:border-indigo-500 disabled:opacity-50"
            ><Plus className="h-3.5 w-3.5" /> Add test</button>}
          </div>
          {testCases.map((testCase, index) => (
            <div key={`${questionId}-test-${index}`} className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 md:grid-cols-[1fr_1fr_auto]">
              <label className="text-[11px] text-slate-400">
                Test {index + 1} input
                <textarea value={testCase.input} onChange={(event) => changeTestCase(index, 'input', event.target.value)} rows={2} maxLength={4_000} disabled={hasFixedTests || isRunning || isSubmitting || submitting} className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-xs text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-60" />
              </label>
              <label className="text-[11px] text-slate-400">
                Expected output
                <textarea value={testCase.expectedOutput} onChange={(event) => changeTestCase(index, 'expectedOutput', event.target.value)} rows={2} maxLength={4_000} disabled={hasFixedTests || isRunning || isSubmitting || submitting} className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-xs text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-60" />
              </label>
              {!hasFixedTests && <button type="button" title={`Remove test case ${index + 1}`} onClick={() => { setTestCases((current) => current.length <= 1 ? current : current.filter((_, caseIndex) => caseIndex !== index)); setResults([]); }} disabled={testCases.length <= 1 || isRunning || isSubmitting || submitting} className="self-end rounded-lg p-2 text-slate-500 hover:text-rose-300 disabled:opacity-30">
                <Trash2 className="h-4 w-4" />
              </button>}
            </div>
          ))}
        </div>

        {runError && <p className="text-xs text-rose-300" role="alert">{runError}</p>}

        {results.length > 0 && (
          <section className="space-y-2" aria-live="polite">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white">Execution results</h3>
              <span className={`text-xs font-semibold ${passedCount === results.length ? 'text-emerald-300' : 'text-amber-300'}`}>{allTestsLabel}</span>
            </div>
            {results.map((result) => (
              <div key={`${questionId}-result-${result.index}`} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-medium text-slate-200">
                    {result.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <XCircle className="h-4 w-4 text-rose-400" />}
                    Test {result.index}: {result.status}
                  </p>
                  <span className="text-[10px] text-slate-500">{result.time ? `${result.time}s` : 'Runtime unavailable'}{result.memory != null ? ` · ${Math.round(result.memory / 1024)} MB` : ''}</span>
                </div>
                <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-md bg-black/30 p-2 text-[11px] text-slate-300">{result.actualOutput || '(no output)'}</pre>
                {!result.passed && <p className="mt-1 text-[10px] text-slate-500">Expected: <code className="whitespace-pre-wrap">{result.expectedOutput || '(empty)'}</code></p>}
              </div>
            ))}
          </section>
        )}

        <div className="flex flex-col gap-2 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-[10px] leading-relaxed text-slate-500">Code and test inputs are sent to the configured Judge0-compatible runner for isolated execution. Don’t include passwords, API keys, or other secrets.</p>
          <div className="flex gap-2">
            <button type="button" onClick={runAllTests} disabled={!selectedLanguage || isLoadingLanguages || isRunning || isSubmitting || submitting} className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50">
              {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
              {isRunning ? 'Running tests…' : 'Run all tests'}
            </button>
            <button type="button" onClick={submitCodeAnswer} disabled={!canSubmit} className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-700 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-950/40 disabled:cursor-not-allowed disabled:opacity-50">
              {isSubmitting || submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit code answer
            </button>
          </div>
        </div>
      </div>
    </details>
  );
};
