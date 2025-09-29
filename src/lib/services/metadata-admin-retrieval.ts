import { adminDb } from '../firebase/admin';
import {
  PracticeSummaryMetadata,
  PracticeDailyMetadata,
  ExamSummaryMetadata,
  ExamRoundMetadata,
  MetadataAnalytics,
} from '../../types/metadata';

export class MetadataAdminRetrievalService {
  private db = adminDb();

  async getPracticeSummary(): Promise<PracticeSummaryMetadata | null> {
    if (!this.db) {
      console.warn('Admin DB not available for metadata retrieval');
      return null;
    }

    try {
      console.log('🔍 Fetching practice summary metadata...');
      const docRef = this.db.collection('metadata').doc('practice');
      const docSnap = await docRef.get();

      if (!docSnap.exists) {
        console.log('ℹ️ Practice summary metadata not found');
        return null;
      }

      const data = docSnap.data() as PracticeSummaryMetadata;
      console.log('✅ Practice summary metadata retrieved:', data);
      return data;
    } catch (error) {
      console.error('❌ Error fetching practice summary:', error);
      return null;
    }
  }

  async getAvailablePracticeDates(): Promise<string[]> {
    const summary = await this.getPracticeSummary();
    return summary?.availableDates || [];
  }

  async getPracticeQuestionIds(date: string): Promise<string[]> {
    console.log(`🔍 Fetching question IDs for date: ${date}`);
    const dailyMetadata = await this.getPracticeDailyMetadata(date);
    const questionIds = dailyMetadata?.questionIds || [];
    console.log(`📋 Found ${questionIds.length} question IDs for ${date}`);
    return questionIds;
  }

  async getPracticeDailyMetadata(date: string): Promise<PracticeDailyMetadata | null> {
    if (!this.db) {
      console.warn('Admin DB not available for metadata retrieval');
      return null;
    }

    try {
      console.log(`🔍 Fetching practice daily metadata for ${date}...`);
      // Correct path: metadata/practice/daily/{date} (not metadata/practice/daily/dates/{date})
      const docRef = this.db.collection('metadata').doc('practice').collection('daily').doc(date);
      const docSnap = await docRef.get();

      if (!docSnap.exists) {
        console.log(`ℹ️ Practice daily metadata for ${date} not found`);
        return null;
      }

      const data = docSnap.data() as PracticeDailyMetadata;
      console.log(`✅ Practice daily metadata for ${date} retrieved:`, data);
      console.log(`📋 Question IDs count: ${data.questionIds?.length || 0}`);
      return data;
    } catch (error) {
      console.error(`❌ Error fetching practice daily metadata for ${date}:`, error);
      return null;
    }
  }

  async getExamSummary(): Promise<ExamSummaryMetadata | null> {
    if (!this.db) {
      console.warn('Admin DB not available for metadata retrieval');
      return null;
    }

    try {
      console.log('🔍 Fetching exam summary metadata...');
      const docRef = this.db.collection('metadata').doc('exam');
      const docSnap = await docRef.get();

      if (!docSnap.exists) {
        console.log('ℹ️ Exam summary metadata not found');
        return null;
      }

      const data = docSnap.data() as ExamSummaryMetadata;
      console.log('✅ Exam summary metadata retrieved:', data);
      return data;
    } catch (error) {
      console.error('❌ Error fetching exam summary:', error);
      return null;
    }
  }

  async getAvailableExamRounds(): Promise<string[]> {
    const summary = await this.getExamSummary();
    return summary?.availableRounds || [];
  }

  async getExamQuestionIds(roundId: string): Promise<string[]> {
    console.log(`🔍 Fetching question IDs for round: ${roundId}`);
    const roundMetadata = await this.getExamRoundMetadata(roundId);
    const questionIds = roundMetadata?.questionIds || [];
    console.log(`📋 Found ${questionIds.length} question IDs for round ${roundId}`);
    return questionIds;
  }

  async getExamRoundMetadata(roundId: string): Promise<ExamRoundMetadata | null> {
    if (!this.db) {
      console.warn('Admin DB not available for metadata retrieval');
      return null;
    }

    try {
      console.log(`🔍 Fetching exam round metadata for ${roundId}...`);
      const docRef = this.db.collection('metadata').doc('exam').collection('rounds').doc(roundId);
      const docSnap = await docRef.get();

      if (!docSnap.exists) {
        console.log(`ℹ️ Exam round metadata for ${roundId} not found`);
        return null;
      }

      const data = docSnap.data() as ExamRoundMetadata;
      console.log(`✅ Exam round metadata for ${roundId} retrieved:`, data);
      return data;
    } catch (error) {
      console.error(`❌ Error fetching exam round metadata for ${roundId}:`, error);
      return null;
    }
  }

  async getMetadataAnalytics(): Promise<MetadataAnalytics> {
    console.log('🔍 Generating metadata analytics...');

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

    console.log('✅ Metadata analytics generated:', analytics);
    return analytics;
  }
}

// Create singleton instance
export const metadataAdminRetrievalService = new MetadataAdminRetrievalService();
export default metadataAdminRetrievalService;