export const COLLECTIONS = {
  EXAM_QUESTIONS: 'examQuestions',
  PRACTICE_QUESTIONS: 'practiceQuestions',
  EXAM_SETS: 'examSets',
  DAILY_SETS: 'dailySets',
  ADMIN_LOGS: 'adminLogs',
} as const;

export const QUESTION_MODES = {
  EXAM: 'exam',
  PRACTICE: 'practice',
} as const;

export const DIFFICULTY_LEVELS = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
} as const;