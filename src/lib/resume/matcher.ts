/**
 * Resume + Job Description Matching Engine
 * Compares candidate resume against job requirements to calculate exact percentage scores,
 * skill overlap, gaps, and tailored interview question recommendations.
 */

export interface MatchResult {
  overallMatchScore: number;
  skillMatchScore: number;
  experienceMatchScore: number;
  educationMatchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  recommendedQuestions: string[];
}

export function matchResumeToJob(
  candidateSkills: string[],
  requiredSkills: string[],
  preferredSkills: string[] = [],
  resumeText = '',
  jobDescriptionText = ''
): MatchResult {
  const normCandSkills = candidateSkills.map((s) => s.trim().toLowerCase());
  const normReqSkills = requiredSkills.map((s) => s.trim().toLowerCase());

  // Matching & Missing skills
  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  requiredSkills.forEach((reqSkill) => {
    const norm = reqSkill.trim().toLowerCase();
    if (normCandSkills.some((c) => c === norm || c.includes(norm) || norm.includes(c))) {
      matchingSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  });

  // Calculate Skill Match % strictly from requiredSkills
  const skillMatchScore = requiredSkills.length > 0
    ? Math.round((matchingSkills.length / requiredSkills.length) * 100)
    : 0;

  // Calculate Experience Match % from actual level/years keyword overlap
  let experienceMatchScore = 0;
  if (resumeText.trim() && jobDescriptionText.trim()) {
    const resLower = resumeText.toLowerCase();
    const jdLower = jobDescriptionText.toLowerCase();

    let matchesCount = 0;
    const keywords = ['senior', 'lead', 'architect', 'junior', 'intern', 'years', 'developer', 'engineer'];
    keywords.forEach((kw) => {
      if (resLower.includes(kw) && jdLower.includes(kw)) matchesCount++;
    });

    if (matchesCount > 0) {
      experienceMatchScore = Math.min(matchesCount * 25, 100);
    }
  }

  // Calculate Education Match % strictly from degree keyword overlap
  let educationMatchScore = 0;
  if (resumeText.trim()) {
    const resLower = resumeText.toLowerCase();
    if (resLower.includes('computer science') || resLower.includes('mca') || resLower.includes('b.tech') || resLower.includes('b.e.') || resLower.includes('bachelor') || resLower.includes('master') || resLower.includes('phd')) {
      educationMatchScore = 100;
    }
  }

  // Calculate Overall Match %
  const overallMatchScore = (requiredSkills.length === 0 && candidateSkills.length === 0 && !resumeText.trim())
    ? 0
    : Math.round(skillMatchScore * 0.5 + experienceMatchScore * 0.3 + educationMatchScore * 0.2);

  // Recommended Questions based on missing and matching skills
  const recommendedQuestions: string[] = [];

  if (matchingSkills.length > 0) {
    recommendedQuestions.push(
      `Can you explain a complex problem you solved using ${matchingSkills[0]} in your past project?`
    );
  }
  if (missingSkills.length > 0) {
    recommendedQuestions.push(
      `The role requires ${missingSkills[0]}. What experience do you have with related tools, and how quickly can you get up to speed?`
    );
  }
  recommendedQuestions.push(
    `Walk us through your software development workflow from architecture to production deployment.`
  );

  return {
    overallMatchScore: Math.min(Math.max(overallMatchScore, 0), 100),
    skillMatchScore: Math.min(Math.max(skillMatchScore, 0), 100),
    experienceMatchScore: Math.min(Math.max(experienceMatchScore, 0), 100),
    educationMatchScore: Math.min(Math.max(educationMatchScore, 0), 100),
    matchingSkills,
    missingSkills,
    recommendedQuestions,
  };
}
