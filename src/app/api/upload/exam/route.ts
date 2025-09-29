import { NextRequest, NextResponse } from 'next/server';
import { questionUploadService, ExamRoundRequest } from '../../../../lib/services/question-upload-service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate required fields
    const requiredFields = [
      'roundId',
      'roundNumber',
      'questionCount',
      'level1Count',
      'level2Count',
      'grammarCount',
      'vocabularyCount',
      'difficulty',
      'timeLimit',
      'passingScore',
      'source',
      'userId'
    ];

    const missingFields = requiredFields.filter(field => !body[field]);
    if (missingFields.length > 0) {
      return NextResponse.json(
        {
          error: 'Missing required fields',
          missingFields,
          required: requiredFields
        },
        { status: 400 }
      );
    }

    // Validate counts
    if (body.level1Count + body.level2Count !== body.questionCount) {
      return NextResponse.json(
        { error: 'Level counts must sum to total question count' },
        { status: 400 }
      );
    }

    if (body.grammarCount + body.vocabularyCount !== body.questionCount) {
      return NextResponse.json(
        { error: 'Grammar and vocabulary counts must sum to total question count' },
        { status: 400 }
      );
    }

    // Validate difficulty
    if (!['beginner', 'intermediate', 'advanced'].includes(body.difficulty)) {
      return NextResponse.json(
        { error: 'Difficulty must be one of: beginner, intermediate, advanced' },
        { status: 400 }
      );
    }

    // Validate source
    if (!['gpt', 'manual', 'csv'].includes(body.source)) {
      return NextResponse.json(
        { error: 'Source must be one of: gpt, manual, csv' },
        { status: 400 }
      );
    }

    // Validate numeric values
    if (typeof body.roundNumber !== 'number' || body.roundNumber < 1) {
      return NextResponse.json(
        { error: 'Round number must be a positive integer' },
        { status: 400 }
      );
    }

    if (typeof body.timeLimit !== 'number' || body.timeLimit < 1) {
      return NextResponse.json(
        { error: 'Time limit must be a positive number in minutes' },
        { status: 400 }
      );
    }

    if (typeof body.passingScore !== 'number' || body.passingScore < 0 || body.passingScore > 100) {
      return NextResponse.json(
        { error: 'Passing score must be a number between 0 and 100' },
        { status: 400 }
      );
    }

    // Validate round ID format
    const roundIdRegex = /^[A-Za-z0-9_-]+$/;
    if (!roundIdRegex.test(body.roundId)) {
      return NextResponse.json(
        { error: 'Round ID can only contain letters, numbers, hyphens, and underscores' },
        { status: 400 }
      );
    }

    const examRequest: ExamRoundRequest = {
      roundId: body.roundId,
      roundNumber: body.roundNumber,
      questionCount: body.questionCount,
      level1Count: body.level1Count,
      level2Count: body.level2Count,
      grammarCount: body.grammarCount,
      vocabularyCount: body.vocabularyCount,
      difficulty: body.difficulty,
      timeLimit: body.timeLimit,
      passingScore: body.passingScore,
      customPrompt: body.customPrompt,
      source: body.source,
      userId: body.userId,
    };

    // Start upload process
    const result = await questionUploadService.uploadExamRound(examRequest);

    if (result.success) {
      return NextResponse.json({
        success: true,
        data: {
          batchId: result.batchId,
          questionsUploaded: result.questionsUploaded,
          metadata: result.metadata,
          roundId: body.roundId,
          roundNumber: body.roundNumber,
        },
      }, { status: 201 });
    } else {
      return NextResponse.json({
        success: false,
        error: 'Upload failed',
        errors: result.errors,
        batchId: result.batchId,
      }, { status: 400 });
    }

  } catch (error) {
    console.error('Error in exam upload API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}