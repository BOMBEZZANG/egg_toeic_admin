import { z } from 'zod';

export const questionSchema = z.object({
  mode: z.enum(['exam', 'practice']),
  questionText: z.string().min(10, 'Question must be at least 10 characters'),
  options: z.array(z.string().min(1, 'Option cannot be empty')).length(4, 'Must have exactly 4 options'),
  correctAnswerIndex: z.number().min(0).max(3, 'Correct answer must be between 0-3'),
  difficultyLevel: z.number().min(1).max(3), // Changed from enum to number
  questionType: z.enum(['grammar', 'vocabulary', 'sentence-insertion']), // Include Part 6 sentence-insertion type
  explanation: z.string().min(10, 'Explanation must be at least 10 characters'), // Reduced min length
  grammarPoint: z.string().optional(),
  tags: z.array(z.string()).default([]), // Made optional with default empty array

  // GPT-specific fields that might be present
  questionNumber: z.number().optional(),
  questionCategory: z.string().optional(),

  // Part 6 specific fields (optional - only present for Part 6 questions)
  passageId: z.string().optional(),
  passageNumber: z.number().optional(),
  passageText: z.string().optional(),
  passageTextKorean: z.string().optional(),
  passageTitle: z.string().optional(),
  documentType: z.string().optional(),
  correctAnswer: z.string().optional(),

  // Conditional fields
  testNumber: z.number().positive().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
}).refine((data) => {
  if (data.mode === 'exam') {
    return data.testNumber !== undefined;
  }
  if (data.mode === 'practice') {
    return data.date !== undefined;
  }
  return true;
}, {
  message: 'Test number required for exam mode, date required for practice mode',
  path: ['mode'],
});

export const bulkImportSchema = z.array(questionSchema);

export const filterSchema = z.object({
  mode: z.enum(['exam', 'practice']).optional(),
  status: z.enum(['draft', 'in_review', 'approved', 'published']).optional(),
  difficultyLevel: z.array(z.number()).optional(),
  questionType: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  search: z.string().optional(),
  dateRange: z.tuple([z.date(), z.date()]).optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

export type QuestionFormData = z.infer<typeof questionSchema>;
export type FilterFormData = z.infer<typeof filterSchema>;