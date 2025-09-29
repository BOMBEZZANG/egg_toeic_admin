import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
  Timestamp,
  DocumentSnapshot,
  QueryDocumentSnapshot,
  FirestoreError,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import {
  PracticeSummaryMetadata,
  PracticeDailyMetadata,
  ExamSummaryMetadata,
  ExamRoundMetadata,
  BatchOperation,
  MetadataUpdateOperation,
  MetadataValidationResult,
  MetadataQuery,
  MetadataResponse,
  MetadataAnalytics,
  QuestionPreview,
  LevelDistribution,
  METADATA_COLLECTIONS,
  METADATA_CACHE_TTL,
} from '../../types/metadata';
import { Question } from '../../types/question';

export class MetadataService {
  private cache: Map<string, { data: any; timestamp: number; ttl: number }> = new Map();

  private generateChecksum(data: any): string {
    const str = JSON.stringify(data, Object.keys(data).sort());
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  private getCacheKey(collection: string, document?: string, query?: any): string {
    const base = `${collection}${document ? `/${document}` : ''}`;
    return query ? `${base}?${JSON.stringify(query)}` : base;
  }

  private getFromCache<T>(key: string): T | null {
    const cached = this.cache.get(key);
    if (!cached) return null;

    if (Date.now() - cached.timestamp > cached.ttl * 1000) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  private setCache<T>(key: string, data: T, ttl: number = METADATA_CACHE_TTL.SUMMARY): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    });
  }

  private createQuestionPreview(question: Question): QuestionPreview {
    return {
      id: question.id,
      text: question.questionText.substring(0, 100) + (question.questionText.length > 100 ? '...' : ''),
      type: question.questionType,
      level: question.difficultyLevel as 1 | 2,
      difficulty: this.mapLevelToDifficulty(question.difficultyLevel),
    };
  }

  private mapLevelToDifficulty(level: number): 'easy' | 'medium' | 'hard' {
    switch (level) {
      case 1: return 'easy';
      case 2: return 'medium';
      case 3: return 'hard';
      default: return 'medium';
    }
  }

  private calculateLevelDistribution(questions: Question[]): LevelDistribution {
    const stats: LevelDistribution = {
      level1: { total: 0, vocabulary: 0, grammar: 0 },
      level2: { total: 0, vocabulary: 0, grammar: 0 },
    };

    questions.forEach(q => {
      if (q.difficultyLevel === 1) {
        stats.level1.total++;
        stats.level1[q.questionType]++;
      } else if (q.difficultyLevel === 2) {
        stats.level2.total++;
        stats.level2[q.questionType]++;
      }
    });

    return stats;
  }

  private validateMetadata(metadata: any, type: string): MetadataValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!metadata) {
      errors.push('Metadata is required');
      return { isValid: false, errors, warnings, checksum: '' };
    }

    // Common validation
    if (!metadata.lastUpdated) errors.push('lastUpdated is required');
    if (!metadata.createdAt) errors.push('createdAt is required');
    if (!metadata.version) errors.push('version is required');

    // Type-specific validation
    switch (type) {
      case 'practice-summary':
        if (typeof metadata.totalQuestions !== 'number') errors.push('totalQuestions must be a number');
        if (typeof metadata.totalSets !== 'number') errors.push('totalSets must be a number');
        if (!Array.isArray(metadata.availableDates)) errors.push('availableDates must be an array');
        break;

      case 'practice-daily':
        if (!metadata.date || typeof metadata.date !== 'string') errors.push('date must be a valid string');
        if (typeof metadata.totalQuestions !== 'number') errors.push('totalQuestions must be a number');
        if (!Array.isArray(metadata.questionIds)) errors.push('questionIds must be an array');
        break;

      case 'exam-summary':
        if (typeof metadata.totalQuestions !== 'number') errors.push('totalQuestions must be a number');
        if (typeof metadata.totalRounds !== 'number') errors.push('totalRounds must be a number');
        if (!Array.isArray(metadata.availableRounds)) errors.push('availableRounds must be an array');
        break;

      case 'exam-round':
        if (!metadata.roundId || typeof metadata.roundId !== 'string') errors.push('roundId must be a valid string');
        if (typeof metadata.roundNumber !== 'number') errors.push('roundNumber must be a number');
        if (!metadata.sections) errors.push('sections are required');
        break;
    }

    const checksum = this.generateChecksum(metadata);
    const isValid = errors.length === 0;

    return { isValid, errors, warnings, checksum };
  }

  // PRACTICE METADATA OPERATIONS
  async createPracticeDailyMetadata(
    date: string,
    questions: Question[],
    batchId?: string
  ): Promise<PracticeDailyMetadata> {
    const startTime = Date.now();

    const levelDistribution = this.calculateLevelDistribution(questions);
    const categories = [...new Set(questions.flatMap(q => q.tags))];

    const metadata: PracticeDailyMetadata = {
      date,
      setNumber: 1, // This should be calculated based on existing sets for the date
      totalQuestions: questions.length,
      levelDistribution,
      questionIds: questions.map(q => q.id),
      preview: {
        firstQuestion: this.createQuestionPreview(questions[0]),
        categories,
        difficultyRange: this.calculateDifficultyRange(questions),
        estimatedTime: Math.ceil(questions.length * 1.5), // 1.5 minutes per question
      },
      uploadMetrics: {
        processingTime: 0, // Will be updated after processing
        validationTime: 0,
        storageTime: 0,
      },
      lastUpdated: serverTimestamp() as Timestamp,
      createdAt: serverTimestamp() as Timestamp,
      version: '1.0.0',
      batchId,
    };

    const validationTime = Date.now();
    const validation = this.validateMetadata(metadata, 'practice-daily');
    metadata.uploadMetrics.validationTime = Date.now() - validationTime;

    if (!validation.isValid) {
      throw new Error(`Invalid practice daily metadata: ${validation.errors.join(', ')}`);
    }

    metadata.checksum = validation.checksum;
    metadata.uploadMetrics.processingTime = Date.now() - startTime;

    return metadata;
  }

  async uploadPracticeSetWithMetadata(
    date: string,
    questions: Question[],
    batchId?: string
  ): Promise<void> {
    const startTime = Date.now();
    const batch = writeBatch(db);

    try {
      // Create daily metadata
      const dailyMetadata = await this.createPracticeDailyMetadata(date, questions, batchId);

      // Store questions
      const questionPromises = questions.map(question => {
        const questionRef = doc(db, 'practiceQuestions', question.id);
        batch.set(questionRef, {
          ...question,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // Store daily metadata
      const dailyRef = doc(db, `${METADATA_COLLECTIONS.PRACTICE_DAILY}/${date}`);
      batch.set(dailyRef, dailyMetadata);

      // Update or create practice summary metadata
      const summaryRef = doc(db, METADATA_COLLECTIONS.PRACTICE_SUMMARY);
      const summaryDoc = await getDoc(summaryRef);

      if (summaryDoc.exists()) {
        const currentSummary = summaryDoc.data() as PracticeSummaryMetadata;

        batch.update(summaryRef, {
          totalQuestions: increment(questions.length),
          totalSets: increment(1),
          availableDates: arrayUnion(date),
          [`levelStats.level1.total`]: increment(dailyMetadata.levelDistribution.level1.total),
          [`levelStats.level1.vocabulary`]: increment(dailyMetadata.levelDistribution.level1.vocabulary),
          [`levelStats.level1.grammar`]: increment(dailyMetadata.levelDistribution.level1.grammar),
          [`levelStats.level2.total`]: increment(dailyMetadata.levelDistribution.level2.total),
          [`levelStats.level2.vocabulary`]: increment(dailyMetadata.levelDistribution.level2.vocabulary),
          [`levelStats.level2.grammar`]: increment(dailyMetadata.levelDistribution.level2.grammar),
          lastUpdatedDate: date,
          lastUpdated: serverTimestamp(),
        });

        // Update category stats
        const categoryUpdates: Record<string, any> = {};
        questions.forEach(q => {
          q.tags.forEach(tag => {
            categoryUpdates[`categoryStats.${tag}`] = increment(1);
          });
        });
        if (Object.keys(categoryUpdates).length > 0) {
          batch.update(summaryRef, categoryUpdates);
        }
      } else {
        // Create initial summary metadata
        const levelStats = this.calculateLevelDistribution(questions);
        const categoryStats: Record<string, number> = {};
        questions.forEach(q => {
          q.tags.forEach(tag => {
            categoryStats[tag] = (categoryStats[tag] || 0) + 1;
          });
        });

        const summaryMetadata: PracticeSummaryMetadata = {
          totalQuestions: questions.length,
          totalSets: 1,
          availableDates: [date],
          levelStats,
          categoryStats,
          difficultyStats: {},
          lastUpdatedDate: date,
          performanceMetrics: {
            averageLoadTime: 0,
            cacheHitRate: 0,
            errorRate: 0,
          },
          lastUpdated: serverTimestamp() as Timestamp,
          createdAt: serverTimestamp() as Timestamp,
          version: '1.0.0',
          batchId,
        };

        batch.set(summaryRef, summaryMetadata);
      }

      // Execute batch
      const storageStartTime = Date.now();
      await batch.commit();

      // Update storage time in metadata (separate transaction)
      const storageTime = Date.now() - storageStartTime;
      await updateDoc(dailyRef, {
        'uploadMetrics.storageTime': storageTime,
      });

      // Clear relevant caches
      this.clearCache([
        this.getCacheKey('practice', 'summary'),
        this.getCacheKey('practice', 'daily', date),
      ]);

    } catch (error) {
      console.error('Error uploading practice set with metadata:', error);
      throw error;
    }
  }

  // EXAM METADATA OPERATIONS
  async createExamRoundMetadata(
    roundId: string,
    roundNumber: number,
    questions: Question[],
    batchId?: string
  ): Promise<ExamRoundMetadata> {
    const startTime = Date.now();

    const sections = {
      vocabulary: {
        level1: { count: 0, questionIds: [] as string[] },
        level2: { count: 0, questionIds: [] as string[] },
      },
      grammar: {
        level1: { count: 0, questionIds: [] as string[] },
        level2: { count: 0, questionIds: [] as string[] },
      },
    };

    questions.forEach(q => {
      const levelKey = q.difficultyLevel === 1 ? 'level1' : 'level2';
      const typeKey = q.questionType;

      sections[typeKey][levelKey].count++;
      sections[typeKey][levelKey].questionIds.push(q.id);
    });

    const metadata: ExamRoundMetadata = {
      roundId,
      roundNumber,
      totalQuestions: questions.length,
      sections,
      questionIds: questions.map(q => q.id),
      examInfo: {
        timeLimit: 60, // Default 60 minutes
        passingScore: 70, // Default 70%
        difficulty: this.calculateRoundDifficulty(questions),
      },
      publishedAt: serverTimestamp() as Timestamp,
      uploadMetrics: {
        processingTime: 0,
        validationTime: 0,
        storageTime: 0,
      },
      lastUpdated: serverTimestamp() as Timestamp,
      createdAt: serverTimestamp() as Timestamp,
      version: '1.0.0',
      batchId,
    };

    const validationTime = Date.now();
    const validation = this.validateMetadata(metadata, 'exam-round');
    metadata.uploadMetrics.validationTime = Date.now() - validationTime;

    if (!validation.isValid) {
      throw new Error(`Invalid exam round metadata: ${validation.errors.join(', ')}`);
    }

    metadata.checksum = validation.checksum;
    metadata.uploadMetrics.processingTime = Date.now() - startTime;

    return metadata;
  }

  async uploadExamRoundWithMetadata(
    roundId: string,
    roundNumber: number,
    questions: Question[],
    batchId?: string
  ): Promise<void> {
    const startTime = Date.now();
    const batch = writeBatch(db);

    try {
      // Create round metadata
      const roundMetadata = await this.createExamRoundMetadata(roundId, roundNumber, questions, batchId);

      // Store questions
      questions.forEach(question => {
        const questionRef = doc(db, 'examQuestions', question.id);
        batch.set(questionRef, {
          ...question,
          roundId,
          roundNumber,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // Store round metadata
      const roundRef = doc(db, `${METADATA_COLLECTIONS.EXAM_ROUNDS}/${roundId}`);
      batch.set(roundRef, roundMetadata);

      // Update or create exam summary metadata
      const summaryRef = doc(db, METADATA_COLLECTIONS.EXAM_SUMMARY);
      const summaryDoc = await getDoc(summaryRef);

      if (summaryDoc.exists()) {
        batch.update(summaryRef, {
          totalQuestions: increment(questions.length),
          totalRounds: increment(1),
          availableRounds: arrayUnion(roundId),
          lastUpdatedRound: roundId,
          lastUpdated: serverTimestamp(),
        });
      } else {
        const levelStats = this.calculateLevelDistribution(questions);
        const summaryMetadata: ExamSummaryMetadata = {
          totalQuestions: questions.length,
          totalRounds: 1,
          availableRounds: [roundId],
          levelStats,
          completionStats: {},
          lastUpdatedRound: roundId,
          performanceMetrics: {
            averageLoadTime: 0,
            cacheHitRate: 0,
            errorRate: 0,
          },
          lastUpdated: serverTimestamp() as Timestamp,
          createdAt: serverTimestamp() as Timestamp,
          version: '1.0.0',
          batchId,
        };

        batch.set(summaryRef, summaryMetadata);
      }

      // Execute batch
      const storageStartTime = Date.now();
      await batch.commit();

      // Update storage time
      const storageTime = Date.now() - storageStartTime;
      await updateDoc(roundRef, {
        'uploadMetrics.storageTime': storageTime,
      });

      // Clear relevant caches
      this.clearCache([
        this.getCacheKey('exam', 'summary'),
        this.getCacheKey('exam', 'round', roundId),
      ]);

    } catch (error) {
      console.error('Error uploading exam round with metadata:', error);
      throw error;
    }
  }

  // RETRIEVAL FUNCTIONS
  async getPracticeSummary(useCache: boolean = true): Promise<PracticeSummaryMetadata | null> {
    const cacheKey = this.getCacheKey('practice', 'summary');

    if (useCache) {
      const cached = this.getFromCache<PracticeSummaryMetadata>(cacheKey);
      if (cached) return cached;
    }

    try {
      const doc = await getDoc(doc(db, METADATA_COLLECTIONS.PRACTICE_SUMMARY));
      if (!doc.exists()) return null;

      const data = doc.data() as PracticeSummaryMetadata;
      if (useCache) {
        this.setCache(cacheKey, data, METADATA_CACHE_TTL.SUMMARY);
      }

      return data;
    } catch (error) {
      console.error('Error fetching practice summary:', error);
      return null;
    }
  }

  async getAvailablePracticeDates(): Promise<string[]> {
    const summary = await this.getPracticeSummary();
    return summary?.availableDates || [];
  }

  async getPracticeDailyMetadata(date: string, useCache: boolean = true): Promise<PracticeDailyMetadata | null> {
    const cacheKey = this.getCacheKey('practice', 'daily', date);

    if (useCache) {
      const cached = this.getFromCache<PracticeDailyMetadata>(cacheKey);
      if (cached) return cached;
    }

    try {
      const docRef = doc(db, `${METADATA_COLLECTIONS.PRACTICE_DAILY}/${date}`);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) return null;

      const data = docSnap.data() as PracticeDailyMetadata;
      if (useCache) {
        this.setCache(cacheKey, data, METADATA_CACHE_TTL.DAILY);
      }

      return data;
    } catch (error) {
      console.error(`Error fetching practice daily metadata for ${date}:`, error);
      return null;
    }
  }

  async getExamSummary(useCache: boolean = true): Promise<ExamSummaryMetadata | null> {
    const cacheKey = this.getCacheKey('exam', 'summary');

    if (useCache) {
      const cached = this.getFromCache<ExamSummaryMetadata>(cacheKey);
      if (cached) return cached;
    }

    try {
      const docRef = doc(db, METADATA_COLLECTIONS.EXAM_SUMMARY);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) return null;

      const data = docSnap.data() as ExamSummaryMetadata;
      if (useCache) {
        this.setCache(cacheKey, data, METADATA_CACHE_TTL.SUMMARY);
      }

      return data;
    } catch (error) {
      console.error('Error fetching exam summary:', error);
      return null;
    }
  }

  async getAvailableExamRounds(): Promise<string[]> {
    const summary = await this.getExamSummary();
    return summary?.availableRounds || [];
  }

  async getExamRoundMetadata(roundId: string, useCache: boolean = true): Promise<ExamRoundMetadata | null> {
    const cacheKey = this.getCacheKey('exam', 'round', roundId);

    if (useCache) {
      const cached = this.getFromCache<ExamRoundMetadata>(cacheKey);
      if (cached) return cached;
    }

    try {
      const docRef = doc(db, `${METADATA_COLLECTIONS.EXAM_ROUNDS}/${roundId}`);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) return null;

      const data = docSnap.data() as ExamRoundMetadata;
      if (useCache) {
        this.setCache(cacheKey, data, METADATA_CACHE_TTL.ROUNDS);
      }

      return data;
    } catch (error) {
      console.error(`Error fetching exam round metadata for ${roundId}:`, error);
      return null;
    }
  }

  // UTILITY FUNCTIONS
  private calculateDifficultyRange(questions: Question[]): string {
    const levels = questions.map(q => q.difficultyLevel).sort();
    const min = levels[0];
    const max = levels[levels.length - 1];
    return min === max ? `Level ${min}` : `Level ${min}-${max}`;
  }

  private calculateRoundDifficulty(questions: Question[]): 'beginner' | 'intermediate' | 'advanced' {
    const avgLevel = questions.reduce((sum, q) => sum + q.difficultyLevel, 0) / questions.length;
    if (avgLevel <= 1.3) return 'beginner';
    if (avgLevel <= 2.3) return 'intermediate';
    return 'advanced';
  }

  private clearCache(keys?: string[]): void {
    if (keys) {
      keys.forEach(key => this.cache.delete(key));
    } else {
      this.cache.clear();
    }
  }

  // ANALYTICS AND REPORTING
  async getMetadataAnalytics(): Promise<MetadataAnalytics> {
    const cacheKey = this.getCacheKey('analytics');
    const cached = this.getFromCache<MetadataAnalytics>(cacheKey);
    if (cached) return cached;

    const [practiceSummary, examSummary] = await Promise.all([
      this.getPracticeSummary(),
      this.getExamSummary(),
    ]);

    const analytics: MetadataAnalytics = {
      practice: {
        totalDays: practiceSummary?.totalSets || 0,
        averageQuestionsPerDay: practiceSummary
          ? Math.round(practiceSummary.totalQuestions / practiceSummary.totalSets)
          : 0,
        levelDistribution: practiceSummary?.levelStats || {
          level1: { total: 0, vocabulary: 0, grammar: 0 },
          level2: { total: 0, vocabulary: 0, grammar: 0 },
        },
        popularCategories: Object.entries(practiceSummary?.categoryStats || {})
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
        growthTrend: [], // Would need historical data
      },
      exam: {
        totalRounds: examSummary?.totalRounds || 0,
        averageQuestionsPerRound: examSummary
          ? Math.round(examSummary.totalQuestions / examSummary.totalRounds)
          : 0,
        levelDistribution: examSummary?.levelStats || {
          level1: { total: 0, vocabulary: 0, grammar: 0 },
          level2: { total: 0, vocabulary: 0, grammar: 0 },
        },
        difficultyDistribution: {
          beginner: 0,
          intermediate: 0,
          advanced: 0,
        },
        completionTrends: [],
      },
      performance: {
        averageUploadTime: 0,
        errorRates: {},
        cachePerformance: {
          hitRate: 0,
          missRate: 0,
          averageResponseTime: 0,
        },
      },
    };

    this.setCache(cacheKey, analytics, METADATA_CACHE_TTL.ANALYTICS);
    return analytics;
  }

  // BATCH OPERATIONS
  async createBatchOperation(
    type: 'practice' | 'exam',
    totalItems: number,
    source: string,
    userId: string
  ): Promise<string> {
    const batchId = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const batchOp: BatchOperation = {
      id: batchId,
      type,
      status: 'pending',
      totalItems,
      processedItems: 0,
      failedItems: 0,
      errors: [],
      startedAt: serverTimestamp() as Timestamp,
      metadata: {
        source,
        userId,
        checksum: '',
      },
    };

    const batchRef = doc(db, `${METADATA_COLLECTIONS.BATCH_OPERATIONS}/${batchId}`);
    await setDoc(batchRef, batchOp);

    return batchId;
  }

  async updateBatchOperation(
    batchId: string,
    updates: Partial<BatchOperation>
  ): Promise<void> {
    const batchRef = doc(db, `${METADATA_COLLECTIONS.BATCH_OPERATIONS}/${batchId}`);
    await updateDoc(batchRef, {
      ...updates,
      lastUpdated: serverTimestamp(),
    });
  }

  async getBatchOperation(batchId: string): Promise<BatchOperation | null> {
    try {
      const batchRef = doc(db, `${METADATA_COLLECTIONS.BATCH_OPERATIONS}/${batchId}`);
      const batchSnap = await getDoc(batchRef);

      return batchSnap.exists() ? batchSnap.data() as BatchOperation : null;
    } catch (error) {
      console.error(`Error fetching batch operation ${batchId}:`, error);
      return null;
    }
  }

  // ERROR HANDLING
  handleError(error: FirestoreError, operation: string): never {
    console.error(`Metadata service error in ${operation}:`, error);

    const errorMessages: Record<string, string> = {
      'permission-denied': 'Permission denied. Check Firebase security rules.',
      'unavailable': 'Firestore is temporarily unavailable. Please try again.',
      'deadline-exceeded': 'Operation timed out. Please try again.',
      'resource-exhausted': 'Too many requests. Please try again later.',
    };

    const message = errorMessages[error.code] || `An error occurred: ${error.message}`;
    throw new Error(message);
  }
}

// Create singleton instance
export const metadataService = new MetadataService();
export default metadataService;