import { adminDb } from '../firebase/admin';
import {
  PracticeSummaryMetadata,
  PracticeDailyMetadata,
  ExamSummaryMetadata,
  ExamRoundMetadata,
  LevelDistribution,
  QuestionPreview,
  METADATA_COLLECTIONS,
} from '../../types/metadata';

export class MetadataAdminService {
  private db = adminDb();

  constructor() {
    console.log('🔍 MetadataAdminService: Initializing...');
    console.log(`- Admin DB available: ${!!this.db}`);
    if (this.db) {
      console.log('✅ Firebase Admin DB connected successfully');
    } else {
      console.error('❌ Firebase Admin DB not available');
    }
  }

  private createQuestionPreview(question: any): QuestionPreview {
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

  private calculateLevelDistribution(questions: any[]): LevelDistribution {
    const stats: LevelDistribution = {
      level1: { total: 0, vocabulary: 0, grammar: 0 },
      level2: { total: 0, vocabulary: 0, grammar: 0 },
    };

    questions.forEach(q => {
      const levelKey = `level${q.difficultyLevel}` as 'level1' | 'level2';
      const questionType = q.questionType as 'vocabulary' | 'grammar';

      if (stats[levelKey]) {
        stats[levelKey].total++;
        if (stats[levelKey][questionType] !== undefined) {
          stats[levelKey][questionType]++;
        }
      }
    });

    return stats;
  }

  private calculateDifficultyRange(questions: any[]): string {
    const levels = questions.map(q => q.difficultyLevel).sort();
    const min = levels[0];
    const max = levels[levels.length - 1];
    return min === max ? `Level ${min}` : `Level ${min}-${max}`;
  }

  private calculateRoundDifficulty(questions: any[]): 'beginner' | 'intermediate' | 'advanced' {
    const avgLevel = questions.reduce((sum, q) => sum + q.difficultyLevel, 0) / questions.length;
    if (avgLevel <= 1.3) return 'beginner';
    if (avgLevel <= 2.3) return 'intermediate';
    return 'advanced';
  }

  async uploadPracticeSetWithMetadata(date: string, questions: any[]): Promise<void> {
    console.log(`🔍 MetadataAdminService: uploadPracticeSetWithMetadata called`);
    console.log(`- Date: ${date}`);
    console.log(`- Questions count: ${questions.length}`);
    console.log(`- DB available: ${!!this.db}`);

    if (!this.db) {
      console.error('❌ Admin DB not available for metadata generation');
      throw new Error('Firebase Admin DB not configured');
    }

    try {
      const batch = this.db.batch();
      const levelDistribution = this.calculateLevelDistribution(questions);

      // Extract categories from questionCategory and grammarPoint
      const categories = [...new Set([
        ...questions.map(q => q.questionCategory).filter(Boolean),
        ...questions.map(q => q.grammarPoint).filter(Boolean)
      ])];

      // Create daily metadata
      const dailyMetadata: Omit<PracticeDailyMetadata, 'lastUpdated' | 'createdAt'> = {
        date,
        setNumber: 1, // Could be calculated based on existing sets
        totalQuestions: questions.length,
        levelDistribution,
        questionIds: questions.map(q => q.id),
        preview: {
          firstQuestion: this.createQuestionPreview(questions[0]),
          categories,
          difficultyRange: this.calculateDifficultyRange(questions),
          estimatedTime: Math.ceil(questions.length * 1.5),
        },
        uploadMetrics: {
          processingTime: 0,
          validationTime: 0,
          storageTime: Date.now(),
        },
        version: '1.0.0',
        checksum: this.generateChecksum({ date, questions: questions.length }),
      };

      // Store daily metadata - CRITICAL: Create daily metadata document with questionIds array
      const dailyRef = this.db.collection('metadata').doc('practice').collection('daily').doc(date);

      console.log(`🔧 Creating daily metadata for ${date} with ${questions.length} questionIds:`, questions.map(q => q.id));

      batch.set(dailyRef, {
        ...dailyMetadata,
        lastUpdated: new Date(),
        createdAt: new Date(),
      });

      // Update practice summary
      const summaryRef = this.db.collection('metadata').doc('practice');
      const summaryDoc = await summaryRef.get();

      if (summaryDoc.exists) {
        const currentSummary = summaryDoc.data() as PracticeSummaryMetadata;
        const newLevelStats = this.mergeLevelDistribution(currentSummary.levelStats, levelDistribution);
        const newCategoryStats = this.mergeCategoryStats(currentSummary.categoryStats, this.calculateCategoryStats(questions));

        batch.update(summaryRef, {
          totalQuestions: (currentSummary.totalQuestions || 0) + questions.length,
          totalSets: (currentSummary.totalSets || 0) + 1,
          availableDates: [...new Set([...(currentSummary.availableDates || []), date])],
          levelStats: newLevelStats,
          categoryStats: newCategoryStats,
          lastUpdatedDate: date,
          lastUpdated: new Date(),
        });
      } else {
        const summaryMetadata: Omit<PracticeSummaryMetadata, 'lastUpdated' | 'createdAt'> = {
          totalQuestions: questions.length,
          totalSets: 1,
          availableDates: [date],
          levelStats: levelDistribution,
          categoryStats: this.calculateCategoryStats(questions),
          difficultyStats: {},
          lastUpdatedDate: date,
          performanceMetrics: {
            averageLoadTime: 0,
            cacheHitRate: 0,
            errorRate: 0,
          },
          version: '1.0.0',
        };

        batch.set(summaryRef, {
          ...summaryMetadata,
          lastUpdated: new Date(),
          createdAt: new Date(),
        });
      }

      await batch.commit();
      console.log(`✅ Generated metadata for practice date: ${date}`);
      console.log(`📊 Level distribution:`, levelDistribution);
      console.log(`📋 Categories:`, categories);
      console.log(`🔢 Question IDs stored:`, questions.map(q => q.id));
    } catch (error) {
      console.error('Error generating practice metadata:', error);
      throw error;
    }
  }

  async uploadExamRoundWithMetadata(roundId: string, roundNumber: number, questions: any[]): Promise<void> {
    if (!this.db) {
      console.warn('Admin DB not available for metadata generation');
      return;
    }

    try {
      const batch = this.db.batch();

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
        const levelKey = `level${q.difficultyLevel}` as 'level1' | 'level2';
        const typeKey = q.questionType as 'vocabulary' | 'grammar';

        if (sections[typeKey] && sections[typeKey][levelKey]) {
          sections[typeKey][levelKey].count++;
          sections[typeKey][levelKey].questionIds.push(q.id);
        }
      });

      // Create round metadata
      const roundMetadata: Omit<ExamRoundMetadata, 'lastUpdated' | 'createdAt' | 'publishedAt'> = {
        roundId,
        roundNumber,
        totalQuestions: questions.length,
        sections,
        questionIds: questions.map(q => q.id),
        examInfo: {
          timeLimit: 60,
          passingScore: 70,
          difficulty: this.calculateRoundDifficulty(questions),
        },
        uploadMetrics: {
          processingTime: 0,
          validationTime: 0,
          storageTime: Date.now(),
        },
        version: '1.0.0',
        checksum: this.generateChecksum({ roundId, questions: questions.length }),
      };

      // Store round metadata
      const roundRef = this.db.collection('metadata').doc('exam').collection('rounds').doc(roundId);

      batch.set(roundRef, {
        ...roundMetadata,
        publishedAt: new Date(),
        lastUpdated: new Date(),
        createdAt: new Date(),
      });

      // Update exam summary
      const summaryRef = this.db.collection('metadata').doc('exam');
      const summaryDoc = await summaryRef.get();

      if (summaryDoc.exists) {
        const currentSummary = summaryDoc.data() as ExamSummaryMetadata;
        const newLevelStats = this.mergeLevelDistribution(currentSummary.levelStats, this.calculateLevelDistribution(questions));

        batch.update(summaryRef, {
          totalQuestions: (currentSummary.totalQuestions || 0) + questions.length,
          totalRounds: (currentSummary.totalRounds || 0) + 1,
          availableRounds: [...new Set([...(currentSummary.availableRounds || []), roundId])],
          levelStats: newLevelStats,
          lastUpdatedRound: roundId,
          lastUpdated: new Date(),
        });
      } else {
        const levelStats = this.calculateLevelDistribution(questions);
        const summaryMetadata: Omit<ExamSummaryMetadata, 'lastUpdated' | 'createdAt'> = {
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
          version: '1.0.0',
        };

        batch.set(summaryRef, {
          ...summaryMetadata,
          lastUpdated: new Date(),
          createdAt: new Date(),
        });
      }

      await batch.commit();
      console.log(`✅ Generated metadata for exam round: ${roundId}`);
      console.log(`📊 Round sections:`, sections);
      console.log(`🔢 Question IDs stored:`, questions.map(q => q.id));
    } catch (error) {
      console.error('Error generating exam metadata:', error);
      throw error;
    }
  }

  private calculateCategoryStats(questions: any[]): Record<string, number> {
    const stats: Record<string, number> = {};
    questions.forEach(q => {
      // Primary category from questionCategory field
      if (q.questionCategory) {
        stats[q.questionCategory] = (stats[q.questionCategory] || 0) + 1;
      }

      // Secondary category from grammarPoint field
      if (q.grammarPoint) {
        stats[q.grammarPoint] = (stats[q.grammarPoint] || 0) + 1;
      }
    });
    return stats;
  }

  private mergeLevelDistribution(existing: LevelDistribution, newStats: LevelDistribution): LevelDistribution {
    return {
      level1: {
        total: (existing.level1?.total || 0) + newStats.level1.total,
        vocabulary: (existing.level1?.vocabulary || 0) + newStats.level1.vocabulary,
        grammar: (existing.level1?.grammar || 0) + newStats.level1.grammar,
      },
      level2: {
        total: (existing.level2?.total || 0) + newStats.level2.total,
        vocabulary: (existing.level2?.vocabulary || 0) + newStats.level2.vocabulary,
        grammar: (existing.level2?.grammar || 0) + newStats.level2.grammar,
      },
    };
  }

  private mergeCategoryStats(existing: Record<string, number>, newStats: Record<string, number>): Record<string, number> {
    const merged = { ...existing };
    Object.entries(newStats).forEach(([category, count]) => {
      merged[category] = (merged[category] || 0) + count;
    });
    return merged;
  }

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
}

// Create singleton instance
export const metadataAdminService = new MetadataAdminService();
export default metadataAdminService;