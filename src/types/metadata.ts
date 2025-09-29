import { Timestamp } from 'firebase/firestore';

// Core metadata types
export interface BaseMetadata {
  lastUpdated: Timestamp;
  createdAt: Timestamp;
  version: string;
  checksum?: string;
  batchId?: string;
}

// Question preview for faster UI loading
export interface QuestionPreview {
  id: string;
  text: string; // First 100 chars of question
  type: 'grammar' | 'vocabulary';
  level: 1 | 2;
  difficulty: 'easy' | 'medium' | 'hard';
}

// Level and type distribution
export interface LevelTypeStats {
  total: number;
  vocabulary: number;
  grammar: number;
}

export interface LevelDistribution {
  level1: LevelTypeStats;
  level2: LevelTypeStats;
}

// Practice Metadata Types
export interface PracticeSummaryMetadata extends BaseMetadata {
  totalQuestions: number;
  totalSets: number;
  availableDates: string[];
  levelStats: LevelDistribution;
  categoryStats: Record<string, number>;
  difficultyStats: Record<string, number>;
  lastUpdatedDate: string;
  performanceMetrics: {
    averageLoadTime: number;
    cacheHitRate: number;
    errorRate: number;
  };
}

export interface PracticeDailyMetadata extends BaseMetadata {
  date: string;
  setNumber: number;
  totalQuestions: number;
  levelDistribution: LevelDistribution;
  questionIds: string[];
  preview: {
    firstQuestion: QuestionPreview;
    categories: string[];
    difficultyRange: string;
    estimatedTime: number; // in minutes
  };
  uploadMetrics: {
    processingTime: number;
    validationTime: number;
    storageTime: number;
  };
}

// Exam Metadata Types
export interface ExamSummaryMetadata extends BaseMetadata {
  totalQuestions: number;
  totalRounds: number;
  availableRounds: string[];
  levelStats: LevelDistribution;
  completionStats: Record<string, ExamCompletionStats>;
  lastUpdatedRound: string;
  performanceMetrics: {
    averageLoadTime: number;
    cacheHitRate: number;
    errorRate: number;
  };
}

export interface ExamCompletionStats {
  totalAttempts: number;
  averageScore: number;
  passRate: number;
  averageTime: number;
}

export interface ExamRoundMetadata extends BaseMetadata {
  roundId: string;
  roundNumber: number;
  totalQuestions: number;
  sections: {
    vocabulary: {
      level1: { count: number; questionIds: string[] };
      level2: { count: number; questionIds: string[] };
    };
    grammar: {
      level1: { count: number; questionIds: string[] };
      level2: { count: number; questionIds: string[] };
    };
  };
  questionIds: string[];
  examInfo: {
    timeLimit: number; // in minutes
    passingScore: number; // percentage
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    instructions?: string;
  };
  publishedAt: Timestamp;
  uploadMetrics: {
    processingTime: number;
    validationTime: number;
    storageTime: number;
  };
}

// Batch operation tracking
export interface BatchOperation {
  id: string;
  type: 'practice' | 'exam';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  totalItems: number;
  processedItems: number;
  failedItems: number;
  errors: BatchError[];
  startedAt: Timestamp;
  completedAt?: Timestamp;
  metadata: {
    source: string; // 'gpt' | 'csv' | 'manual'
    userId: string;
    checksum: string;
  };
}

export interface BatchError {
  itemIndex: number;
  error: string;
  data?: any;
}

// Metadata service interfaces
export interface MetadataUpdateOperation {
  collection: string;
  document: string;
  updates: Record<string, any>;
  incrementFields?: Record<string, number>;
  arrayUnionFields?: Record<string, any[]>;
  arrayRemoveFields?: Record<string, any[]>;
}

export interface MetadataValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  checksum: string;
}

// Query interfaces for metadata retrieval
export interface MetadataQuery {
  collection: 'practice' | 'exam';
  type: 'summary' | 'daily' | 'round';
  filters?: {
    dateRange?: [string, string];
    rounds?: string[];
    levels?: number[];
    types?: string[];
  };
  pagination?: {
    limit: number;
    offset: number;
  };
  cacheOptions?: {
    useCache: boolean;
    ttl?: number; // seconds
  };
}

export interface MetadataResponse<T> {
  data: T;
  metadata: {
    totalCount: number;
    hasMore: boolean;
    cacheHit: boolean;
    queryTime: number;
  };
}

// Analytics and reporting interfaces
export interface MetadataAnalytics {
  practice: {
    totalDays: number;
    averageQuestionsPerDay: number;
    levelDistribution: LevelDistribution;
    popularCategories: Array<{ name: string; count: number }>;
    growthTrend: Array<{ date: string; count: number }>;
  };
  exam: {
    totalRounds: number;
    averageQuestionsPerRound: number;
    levelDistribution: LevelDistribution;
    difficultyDistribution: Record<string, number>;
    completionTrends: Array<{ round: string; stats: ExamCompletionStats }>;
  };
  performance: {
    averageUploadTime: number;
    errorRates: Record<string, number>;
    cachePerformance: {
      hitRate: number;
      missRate: number;
      averageResponseTime: number;
    };
  };
}

// Export collection constants with metadata paths
export const METADATA_COLLECTIONS = {
  PRACTICE_SUMMARY: 'metadata/practice/summary',
  PRACTICE_DAILY: 'metadata/practice/daily/dates',
  EXAM_SUMMARY: 'metadata/exam/summary',
  EXAM_ROUNDS: 'metadata/exam/rounds',
  BATCH_OPERATIONS: 'metadata/batchOperations',
  ANALYTICS_CACHE: 'metadata/analytics',
} as const;

export const METADATA_CACHE_TTL = {
  SUMMARY: 300, // 5 minutes
  DAILY: 600, // 10 minutes
  ROUNDS: 600, // 10 minutes
  ANALYTICS: 1800, // 30 minutes
} as const;