import { NextRequest, NextResponse } from 'next/server';
import { Part6GPTService } from '@/lib/services/part6-gpt-service-refactored';
import { Part6ValidationService } from '@/lib/services/part6-validation-service';
import { Part6PostProcessingService } from '@/lib/services/part6-post-processing-service';
import type { Part6GenerationRequest } from '@/types/part6-types';
import { QuestionService } from '@/lib/services/question-service';
import { HistoryService } from '@/lib/services/history-service';

const part6Service = new Part6GPTService();
const part6ValidationService = new Part6ValidationService();
const part6PostProcessingService = new Part6PostProcessingService();
const questionService = new QuestionService();
const historyService = new HistoryService();

export async function POST(request: NextRequest) {
  try {
    const body: Part6GenerationRequest = await request.json();

    // Validate request
    if (!body.mode || !['exam', 'practice'].includes(body.mode)) {
      return NextResponse.json(
        { success: false, error: 'Mode must be either "exam" or "practice"' },
        { status: 400 }
      );
    }

    // Rate limiting check (TODO: implement in refactored service if needed)
    // const canProceed = await part6Service.checkRateLimit();
    // if (!canProceed) {
    //   return NextResponse.json(
    //     { success: false, error: 'Rate limit exceeded. Please try again later.' },
    //     { status: 429 }
    //   );
    // }

    console.log('Generating Part 6 questions:', body);

    // Generate Part 6 passages
    const response = await part6Service.generateFullPart6(body);

    console.log(`Successfully generated ${response.passages.length} passages with ${response.passages.reduce((sum, p) => sum + p.questions.length, 0)} questions`);

    // Validate generated passages
    console.log('Starting Part 6 validation...');
    const validationResult = await part6ValidationService.validatePassageBatch(
      response.passages,
      (progress) => {
        console.log(`Validation progress: Passage ${progress.passageCompleted}/${progress.totalPassages}, Question ${progress.questionCompleted}/${progress.totalQuestions} - ${progress.currentQuestion}`);
      }
    );

    console.log('Validation complete:', {
      totalQuestions: validationResult.batchSummary.totalQuestions,
      passed: validationResult.batchSummary.passedQuestions,
      failed: validationResult.batchSummary.failedQuestions,
      averageScore: validationResult.batchSummary.averageScore,
      overallPassed: validationResult.overallPassed
    });

    // Post-processing: Translate passages and generate explanations
    console.log('Starting Part 6 post-processing (translation + explanation generation)...');
    const postProcessingResult = await part6PostProcessingService.processPassageBatch(
      response.passages,
      (progress) => {
        console.log(`Post-processing progress: Passage ${progress.passageCompleted + 1}/${progress.totalPassages}, Step: ${progress.currentStep}, ${progress.currentPassage}${progress.questionProgress ? ` - ${progress.questionProgress}` : ''}`);
      }
    );

    console.log('Post-processing complete:', {
      totalPassages: postProcessingResult.summary.totalPassages,
      totalQuestions: postProcessingResult.summary.totalQuestions,
      translatedPassages: postProcessingResult.summary.translatedPassages,
      explanationsGenerated: postProcessingResult.summary.explanationsGenerated
    });

    // Apply post-processing results to passages
    const processedPassages = part6PostProcessingService.applyProcessingResults(
      response.passages,
      postProcessingResult
    );

    return NextResponse.json({
      success: true,
      data: {
        ...response,
        passages: processedPassages, // Use processed passages with translations and explanations
        validationResult,
        postProcessingResult
      },
    });

  } catch (error) {
    console.error('Part 6 Generation API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}

// Save Part 6 passages to Firebase
export async function PUT(request: NextRequest) {
  try {
    const { passages, mode, testNumber, date, metadata } = await request.json();

    console.log('PUT Part 6 request data:', {
      passagesCount: passages?.length,
      mode,
      testNumber,
      date,
      firstPassage: passages?.[0]
    });

    if (!passages || !Array.isArray(passages) || passages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Passages array is required' },
        { status: 400 }
      );
    }

    // Convert Part 6 passages into individual questions for storage
    const allQuestions: any[] = [];

    console.log('🔍 Processing passages for save:');
    passages.forEach((passage: any, passageIdx: number) => {
      console.log(`  Passage ${passageIdx + 1}:`, {
        passageId: passage.passageId,
        passageNumber: passage.passageNumber,
        title: passage.title,
        questionCount: passage.questions?.length,
        hasPassageText: !!passage.passageText,
        passageTextLength: passage.passageText?.length
      });

      passage.questions.forEach((q: any) => {
        const question = {
          id: q.id, // Use the ID generated by GPT service (already has Part6_ prefix)
          mode,
          part: 'part6' as const,
          passageId: passage.passageId, // Use the passageId from the passage
          passageNumber: passage.passageNumber,
          passageText: passage.passageText,
          passageTextKorean: passage.passageTextKorean, // Include Korean translation
          passageTitle: passage.title,
          documentType: passage.documentType,
          questionNumber: q.questionNumber,
          questionText: q.questionText,
          options: q.options,
          correctAnswerIndex: q.correctAnswerIndex,
          correctAnswer: q.correctAnswer,
          difficultyLevel: 2, // Default difficulty for Part 6
          questionType: q.questionType,
          explanation: q.explanation,
          tags: [`part6`, q.questionType, passage.documentType.toLowerCase()],
          status: 'published' as const,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'GPT-4-Part6',
          updatedBy: 'GPT-4-Part6',
          version: 1,
        };

        if (mode === 'exam') {
          allQuestions.push({
            ...question,
            testNumber: testNumber || 1,
          });
        } else {
          allQuestions.push({
            ...question,
            date: date || new Date().toISOString().split('T')[0],
          });
        }
      });
    });

    console.log(`Saving ${allQuestions.length} Part 6 questions from ${passages.length} passages`);

    // Log first question to verify data structure before saving
    console.log('📋 Sample question before save:', {
      id: allQuestions[0]?.id,
      passageId: allQuestions[0]?.passageId,
      passageNumber: allQuestions[0]?.passageNumber,
      questionNumber: allQuestions[0]?.questionNumber,
      hasPassageText: !!allQuestions[0]?.passageText,
      passageTextLength: allQuestions[0]?.passageText?.length
    });

    // Bulk save to Firebase
    const results = await questionService.bulkImport(allQuestions);

    console.log('✅ Bulk import completed:', results);

    // Record history entries for created questions
    for (const question of allQuestions) {
      const cleanMetadata: any = {
        part: 'part6',
        passageNumber: question.passageNumber,
        passageTitle: question.passageTitle
      };
      if (metadata?.generatedAt) cleanMetadata.generatedAt = metadata.generatedAt;
      if (metadata?.model) cleanMetadata.model = metadata.model;
      if (metadata?.totalTokens !== undefined) cleanMetadata.totalTokens = metadata.totalTokens;

      await historyService.recordHistory({
        questionId: question.id,
        action: 'created',
        userId: 'gpt-system',
        userName: 'GPT-4 Part 6 Generator',
        comment: `Generated Part 6 question from passage ${question.passageNumber}`,
        metadata: cleanMetadata,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        saved: results.success,
        failed: results.failed,
        errors: results.errors,
        total: allQuestions.length,
        passages: passages.length,
      },
    });

  } catch (error) {
    console.error('Save Part 6 questions API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}
