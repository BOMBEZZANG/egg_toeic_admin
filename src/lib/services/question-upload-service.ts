import { Question } from '../../types/question';
import { BatchOperation } from '../../types/metadata';
import { metadataService } from './metadata-service';
import { gptService } from './gpt-service';
import { Timestamp } from 'firebase/firestore';

export interface UploadProgress {
  phase: 'generation' | 'validation' | 'metadata' | 'storage' | 'completed' | 'error';
  progress: number;
  message: string;
  currentItem?: number;
  totalItems?: number;
  errors?: string[];
  batchId?: string;
}

export interface PracticeSetRequest {
  date: string;
  questionCount: number;
  level1Count: number;
  level2Count: number;
  grammarCount: number;
  vocabularyCount: number;
  categories?: string[];
  customPrompt?: string;
  source: 'gpt' | 'manual' | 'csv';
  userId: string;
}

export interface ExamRoundRequest {
  roundId: string;
  roundNumber: number;
  questionCount: number;
  level1Count: number;
  level2Count: number;
  grammarCount: number;
  vocabularyCount: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  timeLimit: number;
  passingScore: number;
  customPrompt?: string;
  source: 'gpt' | 'manual' | 'csv';
  userId: string;
}

export interface UploadResult {
  success: boolean;
  batchId: string;
  questionsUploaded: number;
  errors: string[];
  metadata: {
    processingTime: number;
    validationTime: number;
    storageTime: number;
  };
}

export class QuestionUploadService {
  private progressCallbacks: Map<string, (progress: UploadProgress) => void> = new Map();

  // Register progress callback for batch tracking
  onProgress(batchId: string, callback: (progress: UploadProgress) => void): void {
    this.progressCallbacks.set(batchId, callback);
  }

  private reportProgress(batchId: string, progress: UploadProgress): void {
    const callback = this.progressCallbacks.get(batchId);
    if (callback) {
      callback(progress);
    }
  }

  private generateQuestionId(mode: 'practice' | 'exam', identifier: string, index: number): string {
    const timestamp = Date.now();
    const prefix = mode === 'practice' ? 'PRAC' : 'EXAM';
    return `${prefix}_${identifier}_Q${index + 1}_${timestamp}`;
  }

  private validateQuestionData(questions: Partial<Question>[]): { valid: Question[], errors: string[] } {
    const valid: Question[] = [];
    const errors: string[] = [];

    questions.forEach((q, index) => {
      const itemErrors: string[] = [];

      if (!q.questionText?.trim()) {
        itemErrors.push(`Question ${index + 1}: Question text is required`);
      }

      if (!q.options || q.options.length !== 4) {
        itemErrors.push(`Question ${index + 1}: Must have exactly 4 options`);
      } else if (q.options.some(opt => !opt?.trim())) {
        itemErrors.push(`Question ${index + 1}: All options must be non-empty`);
      }

      if (typeof q.correctAnswerIndex !== 'number' ||
          q.correctAnswerIndex < 0 ||
          q.correctAnswerIndex > 3) {
        itemErrors.push(`Question ${index + 1}: Correct answer index must be 0-3`);
      }

      if (!q.difficultyLevel || ![1, 2, 3].includes(q.difficultyLevel)) {
        itemErrors.push(`Question ${index + 1}: Difficulty level must be 1, 2, or 3`);
      }

      if (!q.questionType || !['grammar', 'vocabulary'].includes(q.questionType)) {
        itemErrors.push(`Question ${index + 1}: Question type must be 'grammar' or 'vocabulary'`);
      }

      if (!q.explanation?.trim()) {
        itemErrors.push(`Question ${index + 1}: Explanation is required`);
      }

      if (!q.tags || !Array.isArray(q.tags) || q.tags.length === 0) {
        itemErrors.push(`Question ${index + 1}: At least one tag is required`);
      }

      if (itemErrors.length === 0) {
        valid.push({
          ...q,
          id: q.id || '', // Will be set later
          status: 'draft',
          createdAt: new Date(),
          createdBy: '',
          updatedAt: new Date(),
          updatedBy: '',
          version: 1,
        } as Question);
      } else {
        errors.push(...itemErrors);
      }
    });

    return { valid, errors };
  }

  private async generateQuestionsViaGPT(
    count: number,
    requirements: {
      mode: 'practice' | 'exam';
      grammarCount: number;
      vocabularyCount: number;
      level1Count: number;
      level2Count: number;
      categories?: string[];
      difficulty?: string;
      customPrompt?: string;
    }
  ): Promise<Partial<Question>[]> {
    try {
      // This would integrate with your existing GPT service
      // For now, returning a mock structure
      const questions: Partial<Question>[] = [];

      for (let i = 0; i < count; i++) {
        const isGrammar = i < requirements.grammarCount;
        const isLevel1 = i < requirements.level1Count;

        questions.push({
          mode: requirements.mode,
          questionText: `Sample ${isGrammar ? 'grammar' : 'vocabulary'} question ${i + 1}`,
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctAnswerIndex: 0,
          difficultyLevel: isLevel1 ? 1 : 2,
          questionType: isGrammar ? 'grammar' : 'vocabulary',
          grammarPoint: isGrammar ? 'Sample Grammar Point' : undefined,
          explanation: 'Sample explanation for this question',
          tags: requirements.categories || ['general'],
        });
      }

      return questions;
    } catch (error) {
      console.error('Error generating questions via GPT:', error);
      throw new Error(`Failed to generate questions: ${error.message}`);
    }
  }

  // PRACTICE SET UPLOAD
  async uploadPracticeSet(request: PracticeSetRequest): Promise<UploadResult> {
    const startTime = Date.now();
    let batchId = '';
    let questions: Question[] = [];

    try {
      // Create batch operation
      batchId = await metadataService.createBatchOperation(
        'practice',
        request.questionCount,
        request.source,
        request.userId
      );

      this.reportProgress(batchId, {
        phase: 'generation',
        progress: 10,
        message: 'Starting question generation...',
        batchId,
      });

      // Update batch status
      await metadataService.updateBatchOperation(batchId, {
        status: 'processing',
      });

      let rawQuestions: Partial<Question>[];

      if (request.source === 'gpt') {
        // Generate questions via GPT
        this.reportProgress(batchId, {
          phase: 'generation',
          progress: 30,
          message: 'Generating questions via GPT...',
          batchId,
        });

        rawQuestions = await this.generateQuestionsViaGPT(request.questionCount, {
          mode: 'practice',
          grammarCount: request.grammarCount,
          vocabularyCount: request.vocabularyCount,
          level1Count: request.level1Count,
          level2Count: request.level2Count,
          categories: request.categories,
          customPrompt: request.customPrompt,
        });
      } else {
        throw new Error('Manual and CSV sources not yet implemented');
      }

      this.reportProgress(batchId, {
        phase: 'validation',
        progress: 50,
        message: 'Validating question data...',
        batchId,
      });

      // Validate questions
      const validationStartTime = Date.now();
      const { valid: validQuestions, errors: validationErrors } = this.validateQuestionData(rawQuestions);
      const validationTime = Date.now() - validationStartTime;

      if (validationErrors.length > 0) {
        await metadataService.updateBatchOperation(batchId, {
          status: 'failed',
          failedItems: validationErrors.length,
          errors: validationErrors.map((error, index) => ({
            itemIndex: index,
            error,
          })),
          completedAt: Timestamp.now(),
        });

        return {
          success: false,
          batchId,
          questionsUploaded: 0,
          errors: validationErrors,
          metadata: {
            processingTime: Date.now() - startTime,
            validationTime,
            storageTime: 0,
          },
        };
      }

      // Add question IDs and metadata
      questions = validQuestions.map((q, index) => ({
        ...q,
        id: this.generateQuestionId('practice', request.date, index),
        date: request.date,
        createdBy: request.userId,
        updatedBy: request.userId,
      }));

      this.reportProgress(batchId, {
        phase: 'metadata',
        progress: 70,
        message: 'Generating metadata...',
        batchId,
      });

      // Upload with metadata
      this.reportProgress(batchId, {
        phase: 'storage',
        progress: 80,
        message: 'Uploading questions to Firestore...',
        batchId,
      });

      const storageStartTime = Date.now();
      await metadataService.uploadPracticeSetWithMetadata(request.date, questions, batchId);
      const storageTime = Date.now() - storageStartTime;

      // Update batch operation
      await metadataService.updateBatchOperation(batchId, {
        status: 'completed',
        processedItems: questions.length,
        completedAt: Timestamp.now(),
      });

      this.reportProgress(batchId, {
        phase: 'completed',
        progress: 100,
        message: `Successfully uploaded ${questions.length} questions`,
        batchId,
      });

      // Cleanup
      this.progressCallbacks.delete(batchId);

      return {
        success: true,
        batchId,
        questionsUploaded: questions.length,
        errors: [],
        metadata: {
          processingTime: Date.now() - startTime,
          validationTime,
          storageTime,
        },
      };

    } catch (error) {
      console.error('Error uploading practice set:', error);

      // Update batch operation with error
      if (batchId) {
        await metadataService.updateBatchOperation(batchId, {
          status: 'failed',
          failedItems: questions.length || request.questionCount,
          errors: [{
            itemIndex: -1,
            error: error.message,
          }],
          completedAt: Timestamp.now(),
        });

        this.reportProgress(batchId, {
          phase: 'error',
          progress: 0,
          message: `Upload failed: ${error.message}`,
          errors: [error.message],
          batchId,
        });
      }

      return {
        success: false,
        batchId: batchId || '',
        questionsUploaded: 0,
        errors: [error.message],
        metadata: {
          processingTime: Date.now() - startTime,
          validationTime: 0,
          storageTime: 0,
        },
      };
    }
  }

  // EXAM ROUND UPLOAD
  async uploadExamRound(request: ExamRoundRequest): Promise<UploadResult> {
    const startTime = Date.now();
    let batchId = '';
    let questions: Question[] = [];

    try {
      // Create batch operation
      batchId = await metadataService.createBatchOperation(
        'exam',
        request.questionCount,
        request.source,
        request.userId
      );

      this.reportProgress(batchId, {
        phase: 'generation',
        progress: 10,
        message: 'Starting exam round generation...',
        batchId,
      });

      await metadataService.updateBatchOperation(batchId, {
        status: 'processing',
      });

      let rawQuestions: Partial<Question>[];

      if (request.source === 'gpt') {
        this.reportProgress(batchId, {
          phase: 'generation',
          progress: 30,
          message: 'Generating exam questions via GPT...',
          batchId,
        });

        rawQuestions = await this.generateQuestionsViaGPT(request.questionCount, {
          mode: 'exam',
          grammarCount: request.grammarCount,
          vocabularyCount: request.vocabularyCount,
          level1Count: request.level1Count,
          level2Count: request.level2Count,
          difficulty: request.difficulty,
          customPrompt: request.customPrompt,
        });
      } else {
        throw new Error('Manual and CSV sources not yet implemented');
      }

      this.reportProgress(batchId, {
        phase: 'validation',
        progress: 50,
        message: 'Validating exam questions...',
        batchId,
      });

      // Validate questions
      const validationStartTime = Date.now();
      const { valid: validQuestions, errors: validationErrors } = this.validateQuestionData(rawQuestions);
      const validationTime = Date.now() - validationStartTime;

      if (validationErrors.length > 0) {
        await metadataService.updateBatchOperation(batchId, {
          status: 'failed',
          failedItems: validationErrors.length,
          errors: validationErrors.map((error, index) => ({
            itemIndex: index,
            error,
          })),
          completedAt: Timestamp.now(),
        });

        return {
          success: false,
          batchId,
          questionsUploaded: 0,
          errors: validationErrors,
          metadata: {
            processingTime: Date.now() - startTime,
            validationTime,
            storageTime: 0,
          },
        };
      }

      // Add question IDs and metadata
      questions = validQuestions.map((q, index) => ({
        ...q,
        id: this.generateQuestionId('exam', request.roundId, index),
        testNumber: request.roundNumber,
        questionNumber: index + 1,
        createdBy: request.userId,
        updatedBy: request.userId,
      }));

      this.reportProgress(batchId, {
        phase: 'metadata',
        progress: 70,
        message: 'Generating round metadata...',
        batchId,
      });

      this.reportProgress(batchId, {
        phase: 'storage',
        progress: 80,
        message: 'Uploading exam round to Firestore...',
        batchId,
      });

      const storageStartTime = Date.now();
      await metadataService.uploadExamRoundWithMetadata(
        request.roundId,
        request.roundNumber,
        questions,
        batchId
      );
      const storageTime = Date.now() - storageStartTime;

      // Update batch operation
      await metadataService.updateBatchOperation(batchId, {
        status: 'completed',
        processedItems: questions.length,
        completedAt: Timestamp.now(),
      });

      this.reportProgress(batchId, {
        phase: 'completed',
        progress: 100,
        message: `Successfully uploaded exam round with ${questions.length} questions`,
        batchId,
      });

      // Cleanup
      this.progressCallbacks.delete(batchId);

      return {
        success: true,
        batchId,
        questionsUploaded: questions.length,
        errors: [],
        metadata: {
          processingTime: Date.now() - startTime,
          validationTime,
          storageTime,
        },
      };

    } catch (error) {
      console.error('Error uploading exam round:', error);

      if (batchId) {
        await metadataService.updateBatchOperation(batchId, {
          status: 'failed',
          failedItems: questions.length || request.questionCount,
          errors: [{
            itemIndex: -1,
            error: error.message,
          }],
          completedAt: Timestamp.now(),
        });

        this.reportProgress(batchId, {
          phase: 'error',
          progress: 0,
          message: `Exam round upload failed: ${error.message}`,
          errors: [error.message],
          batchId,
        });
      }

      return {
        success: false,
        batchId: batchId || '',
        questionsUploaded: 0,
        errors: [error.message],
        metadata: {
          processingTime: Date.now() - startTime,
          validationTime: 0,
          storageTime: 0,
        },
      };
    }
  }

  // UTILITY METHODS
  async getBatchProgress(batchId: string): Promise<BatchOperation | null> {
    return await metadataService.getBatchOperation(batchId);
  }

  async cancelBatch(batchId: string): Promise<void> {
    await metadataService.updateBatchOperation(batchId, {
      status: 'failed',
      completedAt: Timestamp.now(),
    });

    this.progressCallbacks.delete(batchId);
  }

  // Cleanup old progress callbacks
  cleanupProgressCallbacks(): void {
    this.progressCallbacks.clear();
  }
}

// Create singleton instance
export const questionUploadService = new QuestionUploadService();
export default questionUploadService;