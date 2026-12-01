const LEGACY_SALARY_PLACEHOLDERS = new Set(['competitive', '$120,000 - $150,000']);

export function formatSalaryRange(value: unknown): string {
  const salary = typeof value === 'string' ? value.trim() : '';
  if (!salary || LEGACY_SALARY_PLACEHOLDERS.has(salary.toLocaleLowerCase())) return 'Not specified';
  return salary;
}
