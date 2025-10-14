export interface Question {
  id: string;
  mode: 'exam' | 'practice';
  part: 'part5' | 'part6'; // TOEIC Part type (auto-detected from ID)
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion'; // Added sentence-insertion for Part 6
  grammarPoint?: string;
  explanation: string;
  tags: string[];

  // Exam specific
  testNumber?: number;
  questionNumber?: number;

  // Practice specific
  date?: string;

  // Part 6 specific fields
  passageId?: string;
  passageNumber?: number;
  passageText?: string;
  passageTextKorean?: string;
  passageTitle?: string;
  documentType?: string;

  // Metadata
  status: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
  updatedBy: string;
  publishedAt?: Date;
  version: number;
}

export interface QuestionHistory {
  id: string;
  questionId: string;
  changes: ChangeRecord[];
  timestamp: Date;
  changedBy: string;
  changeType: 'create' | 'update' | 'status_change' | 'delete';
  previousVersion?: Partial<Question>;
  newVersion: Partial<Question>;
}

export interface ChangeRecord {
  field: string;
  oldValue: any;
  newValue: any;
}

export interface Tag {
  id: string;
  name: string;
  category: 'grammar' | 'topic' | 'difficulty' | 'custom';
  usageCount: number;
  createdAt: Date;
  color?: string;
}

export interface FilterOptions {
  mode?: 'exam' | 'practice';
  status?: Question['status'];
  difficultyLevel?: number;
  questionType?: string;
  tags?: string[];
  search?: string;
  dateRange?: [Date, Date];
  limit?: number;
  offset?: number;
}

export interface BulkImportResult {
  success: number;
  failed: number;
  errors: string[];
  duplicates?: number;
}

export interface QuestionFormData {
  mode: 'exam' | 'practice';
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
  grammarPoint?: string;
  explanation: string;
  tags: string[];
  testNumber?: number;
  date?: string;
}