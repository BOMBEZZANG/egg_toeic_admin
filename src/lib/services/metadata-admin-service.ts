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
      const questionType = q.questionType as 'vocabulary' | 'grammar' | 'sentence-insertion';

      if (stats[levelKey]) {
        stats[levelKey].total++;
        // Count sentence-insertion as grammar for metadata purposes
        if (questionType === 'sentence-insertion' || questionType === 'grammar') {
          stats[levelKey].grammar++;
        } else if (questionType === 'vocabulary') {
          stats[levelKey].vocabulary++;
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
        const questionType = q.questionType as 'vocabulary' | 'grammar' | 'sentence-insertion';

        // Count sentence-insertion as grammar for metadata purposes
        const typeKey = (questionType === 'sentence-insertion' ? 'grammar' : questionType) as 'vocabulary' | 'grammar';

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

  /**
   * Upload Part6 practice set with metadata
   * @param date Date in YYYY-MM-DD format
   * @param questions Array of Part6 practice questions
   */
  async uploadPart6PracticeSetWithMetadata(date: string, questions: any[]): Promise<void> {
    console.log(`🔍 MetadataAdminService: uploadPart6PracticeSetWithMetadata called`);
    console.log(`- Date: ${date}`);
    console.log(`- Questions count: ${questions.length}`);
    console.log(`- DB available: ${!!this.db}`);

    if (!this.db) {
      console.error('❌ Admin DB not available for metadata generation');
      throw new Error('Firebase Admin DB not configured');
    }

    try {
      const batch = this.db.batch();

      // Create daily metadata for Part6 practice
      const dailyMetadata = {
        date,
        totalQuestions: questions.length,
        questionIds: questions.map(q => q.id),
        version: '1.0.0',
        lastUpdated: new Date(),
        createdAt: new Date(),
        checksum: this.generateChecksum({ date, questions: questions.length }),
      };

      // Store daily metadata at metadata/part6_practice/daily/{date}
      const dailyRef = this.db.collection('metadata').doc('part6_practice').collection('daily').doc(date);

      console.log(`🔧 Creating Part6 practice daily metadata for ${date} with ${questions.length} questionIds:`, questions.map(q => q.id));

      batch.set(dailyRef, dailyMetadata);

      // Update Part6 practice summary at metadata/part6_practice
      const summaryRef = this.db.collection('metadata').doc('part6_practice');
      const summaryDoc = await summaryRef.get();

      if (summaryDoc.exists) {
        const currentSummary = summaryDoc.data() as any;

        batch.update(summaryRef, {
          totalQuestions: (currentSummary.totalQuestions || 0) + questions.length,
          totalSets: (currentSummary.totalSets || 0) + 1,
          availableDates: [...new Set([...(currentSummary.availableDates || []), date])].sort(),
          lastUpdatedDate: date,
          lastUpdated: new Date(),
        });
      } else {
        const summaryMetadata = {
          totalQuestions: questions.length,
          totalSets: 1,
          availableDates: [date],
          lastUpdatedDate: date,
          version: '1.0.0',
          lastUpdated: new Date(),
          createdAt: new Date(),
        };

        batch.set(summaryRef, summaryMetadata);
      }

      await batch.commit();
      console.log(`✅ Generated Part6 practice metadata for date: ${date}`);
      console.log(`🔢 Question IDs stored:`, questions.map(q => q.id));
    } catch (error) {
      console.error('Error generating Part6 practice metadata:', error);
      throw error;
    }
  }

  /**
   * Scan part6practiceQuestions collection and generate metadata for all dates
   */
  async generatePart6PracticeMetadataFromExisting(): Promise<void> {
    console.log('🔍 Scanning part6practiceQuestions collection to generate metadata...');

    if (!this.db) {
      throw new Error('Firebase Admin DB not configured');
    }

    try {
      // Fetch all Part6 practice questions
      const snapshot = await this.db.collection('part6practiceQuestions')
        .where('status', '==', 'published')
        .get();

      console.log(`📚 Found ${snapshot.docs.length} Part6 practice questions`);

      // Group questions by date extracted from ID (e.g., Part6_PRAC_2025_10_13_Q131)
      const questionsByDate = new Map<string, any[]>();

      snapshot.docs.forEach(doc => {
        const question = { id: doc.id, ...doc.data() };

        // Extract date from ID format: Part6_PRAC_2025_10_13_Q131
        const match = question.id.match(/Part6_PRAC_(\d{4})_(\d{2})_(\d{2})_/);
        if (match) {
          const [_, year, month, day] = match;
          const date = `${year}-${month}-${day}`;

          if (!questionsByDate.has(date)) {
            questionsByDate.set(date, []);
          }
          questionsByDate.get(date)!.push(question);
        } else {
          console.warn(`⚠️ Could not extract date from question ID: ${question.id}`);
        }
      });

      console.log(`📅 Found questions for ${questionsByDate.size} dates`);

      // Generate metadata for each date
      for (const [date, questions] of questionsByDate.entries()) {
        console.log(`\n📝 Processing ${date}: ${questions.length} questions`);
        await this.uploadPart6PracticeSetWithMetadata(date, questions);
      }

      console.log('\n✅ Part6 practice metadata generation complete!');
      console.log(`📊 Summary:`);
      console.log(`  - Total dates: ${questionsByDate.size}`);
      console.log(`  - Total questions: ${snapshot.docs.length}`);

      // Show dates processed
      const dates = Array.from(questionsByDate.keys()).sort();
      console.log(`  - Date range: ${dates[0]} to ${dates[dates.length - 1]}`);
      console.log(`  - Dates processed:`, dates);

    } catch (error) {
      console.error('❌ Error generating Part6 practice metadata:', error);
      throw error;
    }
  }
}

// Create singleton instance
export const metadataAdminService = new MetadataAdminService();
export default metadataAdminService;