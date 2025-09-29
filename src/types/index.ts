export interface Question {
  id: string;
  mode: 'exam' | 'practice';
  type: 'listening' | 'reading' | 'grammar' | 'vocabulary';
  level: 1 | 2 | 3;
  content: {
    question: string;
    options: string[];
    correctAnswer: number;
    explanation?: string;
    audioUrl?: string;
    imageUrl?: string;
  };
  tags: string[];
  status: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  reviewedBy?: string;
  metadata: {
    testNumber?: number;
    dailyDate?: string;
    position?: number;
  };
}

export interface ExamSet {
  id: string;
  testNumber: number;
  title: string;
  description?: string;
  questions: string[]; // question IDs
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  publishedAt?: string;
  metadata: {
    totalQuestions: number;
    listeningCount: number;
    readingCount: number;
    grammarCount: number;
    vocabularyCount: number;
  };
}

export interface DailySet {
  id: string;
  date: string; // YYYY-MM-DD format
  questions: string[]; // question IDs
  status: 'scheduled' | 'published' | 'completed';
  createdAt: string;
  publishedAt?: string;
  metadata: {
    totalQuestions: number;
    difficulty: {
      beginner: number;
      intermediate: number;
      advanced: number;
    };
  };
}

export interface AdminLog {
  id: string;
  action: string;
  userId: string;
  timestamp: string;
  details: Record<string, any>;
}