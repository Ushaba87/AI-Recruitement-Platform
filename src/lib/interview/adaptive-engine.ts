/**
 * Adaptive Interview Engine
 * Adjusts question difficulty dynamically based on candidate performance score on previous answers.
 * Levels: EASY -> MEDIUM -> HARD -> EXPERT
 */

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';

export function getNextDifficulty(
  currentDifficulty: DifficultyLevel,
  lastAnswerOverallScore?: number | null
): DifficultyLevel {
  if (lastAnswerOverallScore === undefined || lastAnswerOverallScore === null) {
    return currentDifficulty;
  }

  const levels: DifficultyLevel[] = ['EASY', 'MEDIUM', 'HARD', 'EXPERT'];
  const currentIndex = levels.indexOf(currentDifficulty);

  // If score >= 80, increase difficulty level
  if (lastAnswerOverallScore >= 80) {
    if (currentIndex < levels.length - 1) {
      return levels[currentIndex + 1];
    }
    return 'EXPERT';
  }

  // If score < 55, decrease difficulty level
  if (lastAnswerOverallScore < 55) {
    if (currentIndex > 0) {
      return levels[currentIndex - 1];
    }
    return 'EASY';
  }

  // Maintain current level if score is between 55 and 79
  return currentDifficulty;
}
