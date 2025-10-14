import { NextRequest, NextResponse } from 'next/server';
import { GPTService } from '@/lib/services/gpt-service';
import { QuestionService } from '@/lib/services/question-service';
import { HistoryService } from '@/lib/services/history-service';
import { GenerationRequest, GeneratedQuestion } from '@/types/generation';

const gptService = new GPTService();
const questionService = new QuestionService();
const historyService = new HistoryService();

export async function POST(request: NextRequest) {
  try {
    const body: GenerationRequest = await request.json();

    // Validate request
    if (!body.quantity || body.quantity < 1 || body.quantity > 50) {
      return NextResponse.json(
        { success: false, error: 'Quantity must be between 1 and 50' },
        { status: 400 }
      );
    }

    if (!body.mode || !['exam', 'practice'].includes(body.mode)) {
      return NextResponse.json(
        { success: false, error: 'Mode must be either "exam" or "practice"' },
        { status: 400 }
      );
    }

    // Rate limiting check
    const canProceed = await gptService.checkRateLimit();
    if (!canProceed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please try again later.' },
        { status: 429 }
      );
    }

    // Generate questions
    const response = await gptService.generateQuestions(body);

    // Save generation history
    await saveGenerationHistory(body, response);

    // Update cost tracking
    await updateCostTracking(response.metadata);

    return NextResponse.json({
      success: true,
      data: response,
    });

  } catch (error) {
    console.error('Generation API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}

// Save generated questions to Firebase
export async function PUT(request: NextRequest) {
  try {
    const { questions, mode, testNumber, date, metadata, difficultyLevel } = await request.json();

    console.log('PUT request data:', {
      questionsCount: questions?.length,
      mode,
      testNumber,
      date,
      difficultyLevel,
      firstQuestionDifficultyLevel: questions?.[0]?.difficultyLevel
    });

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Questions array is required' },
        { status: 400 }
      );
    }

    // Process each question for Firebase storage
    const processedQuestions = questions.map((q: GeneratedQuestion) => {
      const baseQuestion = {
        mode,
        part: 'part5' as const, // Part 5 questions
        questionText: q.questionText,
        options: q.options,
        correctAnswerIndex: q.correctAnswerIndex,
        difficultyLevel: q.difficultyLevel || difficultyLevel || 2, // Use from question, request, or default to 2
        questionType: q.questionType,
        explanation: q.explanation,
        grammarPoint: q.grammarPoint,
        tags: q.tags || [],
        // Additional fields for storage
        status: 'published' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'GPT-4',
        updatedBy: 'GPT-4',
        version: 1,
        // Include all original fields for storage
        id: q.id,
        questionNumber: q.questionNumber,
        questionCategory: q.questionCategory,
      };

      if (mode === 'exam') {
        return {
          ...baseQuestion,
          testNumber: testNumber || 1, // Default to test 1 if not provided
        };
      } else {
        return {
          ...baseQuestion,
          date: date || new Date().toISOString().split('T')[0],
        };
      }
    });

    // Bulk save to Firebase
    const results = await questionService.bulkImport(processedQuestions);

    // Record history entries for created questions
    for (const question of processedQuestions) {
      // Clean metadata to remove undefined values
      const cleanMetadata: any = {};
      if (metadata?.generationId) cleanMetadata.generationId = metadata.generationId;
      if (metadata?.model) cleanMetadata.model = metadata.model;
      if (metadata?.tokensUsed !== undefined) cleanMetadata.tokensUsed = metadata.tokensUsed;
      if (metadata?.estimatedCost !== undefined) cleanMetadata.estimatedCost = metadata.estimatedCost;

      await historyService.recordHistory({
        questionId: question.id,
        action: 'created',
        userId: 'gpt-system',
        userName: 'GPT-4 Generator',
        comment: `Generated with GPT-4 (${metadata?.generationId || 'unknown'})`,
        metadata: cleanMetadata,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        saved: results.success,
        failed: results.failed,
        errors: results.errors,
        total: processedQuestions.length,
      },
    });

  } catch (error) {
    console.error('Save questions API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to save questions',
      },
      { status: 500 }
    );
  }
}

// Batched generation endpoint for templates
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    // Handle both old bulk format and new template format
    if (body.config) {
      // Legacy bulk generation
      const { config } = body;
      if (!config || !config.totalQuestions || !config.batchSize) {
        return NextResponse.json(
          { success: false, error: 'Configuration is required' },
          { status: 400 }
        );
      }

      const totalBatches = Math.ceil(config.totalQuestions / config.batchSize);
      const results = [];

      for (let i = 0; i < totalBatches; i++) {
        try {
          const batchQuantity = Math.min(
            config.batchSize,
            config.totalQuestions - (i * config.batchSize)
          );

          const batchRequest: GenerationRequest = {
            mode: config.mode,
            quantity: batchQuantity,
            difficultyLevel: config.difficultyLevel,
            questionType: config.questionType,
            testNumber: config.testNumber,
            date: config.date,
          };

          const batchResponse = await gptService.generateQuestions(batchRequest);

          results.push({
            batchNumber: i + 1,
            success: true,
            questions: batchResponse.questions,
            metadata: batchResponse.metadata,
            validation: batchResponse.validation,
          });

          // Delay between batches to respect rate limits
          if (i < totalBatches - 1 && config.delay) {
            await delay(config.delay);
          }

        } catch (error) {
          results.push({
            batchNumber: i + 1,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            questions: [],
          });
        }
      }

      const successfulBatches = results.filter(r => r.success);
      const allQuestions = successfulBatches.flatMap(r => r.questions);

      return NextResponse.json({
        success: true,
        data: {
          results,
          summary: {
            totalBatches,
            successfulBatches: successfulBatches.length,
            failedBatches: results.length - successfulBatches.length,
            totalQuestions: allQuestions.length,
            totalCost: successfulBatches.reduce((sum, r) => sum + (r.metadata?.estimatedCost || 0), 0),
          },
          questions: allQuestions,
        },
      });
    } else {
      // New template batched generation
      const { requests, templateId, randomizeOrder } = body;

      if (!requests || !Array.isArray(requests) || requests.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Requests array is required' },
          { status: 400 }
        );
      }

      // Validate all requests
      for (const req of requests) {
        if (!req.quantity || req.quantity < 1 || req.quantity > 50) {
          return NextResponse.json(
            { success: false, error: 'Each request quantity must be between 1 and 50' },
            { status: 400 }
          );
        }

        if (!req.mode || !['exam', 'practice'].includes(req.mode)) {
          return NextResponse.json(
            { success: false, error: 'Each request mode must be either "exam" or "practice"' },
            { status: 400 }
          );
        }
      }

      // Rate limiting check
      const canProceed = await gptService.checkRateLimit();
      if (!canProceed) {
        return NextResponse.json(
          { success: false, error: 'Rate limit exceeded. Please try again later.' },
          { status: 429 }
        );
      }

      // Generate questions using batched method with validation
      const response = await gptService.generateBatchedQuestionsWithValidation(
        requests.map((req: any) => ({ ...req, templateId })),
        undefined, // onProgress callback
        randomizeOrder // randomize order flag for templates
      );

      // Save generation history
      await saveGenerationHistory(requests[0], response);

      // Update cost tracking
      await updateCostTracking(response.metadata);

      return NextResponse.json({
        success: true,
        data: response,
      });
    }

  } catch (error) {
    console.error('Batched generation API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}

// Helper functions
async function saveGenerationHistory(request: GenerationRequest, response: any) {
  try {
    // In production, save to database
    console.log('Generation history saved:', {
      timestamp: new Date(),
      request,
      response: {
        questionsGenerated: response.questions.length,
        cost: response.metadata.estimatedCost,
        success: response.validation.passed,
      },
    });
  } catch (error) {
    console.error('Failed to save generation history:', error);
  }
}

async function updateCostTracking(metadata: any) {
  try {
    // In production, update cost tracking database
    console.log('Cost tracking updated:', {
      timestamp: new Date(),
      tokensUsed: metadata.tokensUsed,
      cost: metadata.estimatedCost,
    });
  } catch (error) {
    console.error('Failed to update cost tracking:', error);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}