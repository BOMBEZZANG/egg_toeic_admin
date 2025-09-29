export interface BulkUploadResult {
  success: boolean;
  totalProcessed: number;
  successCount: number;
  errorCount: number;
  errors: BulkUploadError[];
  duplicates: number;
  skipped: number;
}

export interface BulkUploadError {
  row: number;
  field?: string;
  message: string;
  data?: any;
}

export interface BulkUploadPreview {
  headers: string[];
  sampleData: any[];
  totalRows: number;
  mappingSuggestions: FieldMapping[];
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  required: boolean;
  confidence: number;
}

export interface BulkUploadRequest {
  file: File;
  mappings: { [sourceField: string]: string };
  options: BulkUploadOptions;
}

export interface BulkUploadOptions {
  mode: 'preview' | 'import';
  skipDuplicates: boolean;
  skipErrors: boolean;
  defaultStatus: 'draft' | 'in_review' | 'approved' | 'published';
  defaultMode: 'exam' | 'practice';
  defaultDifficulty: number;
  testNumber?: number;
  tags?: string[];
}

export type FileType = 'excel' | 'csv' | 'json';

export const SUPPORTED_FILE_TYPES = {
  excel: ['.xlsx', '.xls'],
  csv: ['.csv'],
  json: ['.json'],
} as const;

export const REQUIRED_FIELDS = [
  'questionText',
  'options',
  'correctAnswerIndex',
  'questionType',
] as const;

export const OPTIONAL_FIELDS = [
  'mode',
  'difficultyLevel',
  'grammarPoint',
  'explanation',
  'tags',
  'testNumber',
  'status',
] as const;

export const FIELD_MAPPINGS = {
  // Common variations for required fields
  questionText: ['question', 'questionText', 'question_text', 'text', 'prompt'],
  options: ['options', 'choices', 'answers'],
  correctAnswerIndex: ['correctAnswer', 'correct_answer', 'answer', 'correctIndex', 'correct_index'],
  questionType: ['type', 'questionType', 'question_type', 'category'],

  // Individual option fields
  option1: ['option1', 'choice1', 'answer1', 'a'],
  option2: ['option2', 'choice2', 'answer2', 'b'],
  option3: ['option3', 'choice3', 'answer3', 'c'],
  option4: ['option4', 'choice4', 'answer4', 'd'],

  // Common variations for optional fields
  mode: ['mode', 'exam_mode', 'type'],
  difficultyLevel: ['difficulty', 'difficultyLevel', 'difficulty_level', 'level'],
  grammarPoint: ['grammar', 'grammarPoint', 'grammar_point', 'topic'],
  explanation: ['explanation', 'explain', 'reason', 'solution'],
  tags: ['tags', 'keywords', 'categories'],
  testNumber: ['test', 'testNumber', 'test_number', 'exam_number'],
  status: ['status', 'state', 'published'],
} as const;