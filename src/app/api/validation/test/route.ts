import { NextRequest, NextResponse } from 'next/server';
import { ValidationService } from '@/lib/services/validation-service';

const validationService = new ValidationService();

export async function POST(request: NextRequest) {
  try {
    const { questions } = await request.json();

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Questions array is required' },
        { status: 400 }
      );
    }

    if (questions.length > 50) {
      return NextResponse.json(
        { success: false, error: 'Cannot validate more than 50 questions at once' },
        { status: 400 }
      );
    }

    console.log(`Starting validation test for ${questions.length} questions...`);

    // Validate questions batch
    const validationResult = await validationService.validateQuestionBatch(
      questions,
      (progress) => {
        console.log(`Validation progress: ${progress.completed}/${progress.total} - ${progress.currentQuestion}`);
      }
    );

    console.log('Validation test completed:', {
      totalQuestions: validationResult.batchSummary.totalQuestions,
      passedQuestions: validationResult.batchSummary.passedQuestions,
      averageScore: validationResult.batchSummary.averageScore,
      overallPassed: validationResult.overallPassed
    });

    return NextResponse.json({
      success: true,
      data: validationResult,
    });

  } catch (error) {
    console.error('Validation test API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Validation test failed',
      },
      { status: 500 }
    );
  }
}